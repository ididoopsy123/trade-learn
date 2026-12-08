"""Free, key-less information sources with caching so short internet outages degrade gracefully."""
import json, os, platform, shutil, subprocess, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

UA = {"User-Agent": "JARVIS-personal-assistant/1.0"}
_cache = {}
online = {"ok": True, "checked": 0}


class Offline(Exception):
    pass


def fetch(url, max_age=1800, timeout=10, raw=False):
    """GET with cache. Fresh cache is returned directly; on network failure a stale copy is used if we have one."""
    hit = _cache.get(url)
    if hit and time.time() - hit[0] < max_age:
        return hit[1]
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
            body = r.read()
        val = body if raw else json.loads(body)
        _cache[url] = (time.time(), val)
        online.update(ok=True, checked=time.time())
        return val
    except Exception as e:
        online.update(ok=False, checked=time.time())
        if hit:
            return hit[1]
        raise Offline(f"couldn't reach {urllib.parse.urlparse(url).netloc}: {e}")


WMO = {0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "freezing fog",
       51: "light drizzle", 53: "drizzle", 55: "heavy drizzle", 56: "freezing drizzle", 57: "freezing drizzle",
       61: "light rain", 63: "rain", 65: "heavy rain", 66: "freezing rain", 67: "freezing rain",
       71: "light snow", 73: "snow", 75: "heavy snow", 77: "snow grains", 80: "rain showers",
       81: "rain showers", 82: "violent rain showers", 85: "snow showers", 86: "heavy snow showers",
       95: "thunderstorm", 96: "thunderstorm with hail", 99: "thunderstorm with hail"}


def weather(location):
    if not location:
        raise ValueError("no location set. Tell me your city or set it in Settings.")
    g = fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + urllib.parse.quote(location),
              max_age=30 * 86400)
    if not g.get("results"):
        raise ValueError(f"couldn't find a place called {location}")
    p = g["results"][0]
    w = fetch("https://api.open-meteo.com/v1/forecast?latitude=%s&longitude=%s&timezone=auto&forecast_days=3"
              "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m"
              "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
              % (p["latitude"], p["longitude"]))
    c, d = w["current"], w["daily"]
    return {"place": f"{p['name']}, {p.get('admin1') or p.get('country', '')}".strip(", "),
            "now": f"{round(c['temperature_2m'])}°C (feels {round(c['apparent_temperature'])}°C), "
                   f"{WMO.get(c['weather_code'], 'unknown')}, wind {round(c['wind_speed_10m'])} km/h",
            "days": [{"date": d["time"][i], "summary": WMO.get(d["weather_code"][i], "?"),
                      "high": round(d["temperature_2m_max"][i]), "low": round(d["temperature_2m_min"][i]),
                      "rain_chance": d["precipitation_probability_max"][i]} for i in range(len(d["time"]))]}


def news(feeds, topic="", limit=6):
    items, errors = [], []
    for url in feeds:
        try:
            root = ET.fromstring(fetch(url, raw=True))
        except Exception as e:
            errors.append(str(e))
            continue
        for it in root.iter("item"):
            title = (it.findtext("title") or "").strip()
            if title and (not topic or topic.lower() in (title + (it.findtext("description") or "")).lower()):
                items.append({"title": title, "link": (it.findtext("link") or "").strip(),
                              "source": urllib.parse.urlparse(url).netloc})
    if not items and errors:
        raise Offline("; ".join(errors))
    seen, out = set(), []
    for i in items:
        if i["title"] not in seen:
            seen.add(i["title"])
            out.append(i)
    return out[:limit]


def lookup(query):
    """Encyclopedic lookup: DuckDuckGo instant answers, then Wikipedia."""
    out = {}
    try:
        d = fetch("https://api.duckduckgo.com/?format=json&no_html=1&skip_disambig=1&q=" + urllib.parse.quote(query),
                  max_age=86400)
        if d.get("Answer"):
            out["answer"] = d["Answer"]
        if d.get("AbstractText"):
            out["summary"], out["source"] = d["AbstractText"], d.get("AbstractURL")
    except Offline:
        pass
    if "summary" not in out:
        s = fetch("https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=1&srsearch="
                  + urllib.parse.quote(query), max_age=86400)
        hits = s.get("query", {}).get("search", [])
        if hits:
            t = urllib.parse.quote(hits[0]["title"].replace(" ", "_"))
            p = fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + t, max_age=86400)
            out["summary"], out["source"] = p.get("extract", ""), p.get("content_urls", {}).get("desktop", {}).get("page")
    if not out:
        out["note"] = "Nothing found. Offer to open a web search instead."
    return out


# ---------------------------------------------------------------- system status
def system_status():
    s = {"os": f"{platform.system()} {platform.release()}"}
    du = shutil.disk_usage(os.path.expanduser("~"))
    s["disk_free_gb"], s["disk_free_pct"] = round(du.free / 1e9, 1), round(100 * du.free / du.total)
    try:
        import psutil
        s["cpu_pct"] = psutil.cpu_percent(interval=0.3)
        vm = psutil.virtual_memory()
        s["memory_used_pct"] = vm.percent
        b = psutil.sensors_battery()
        if b:
            s["battery_pct"], s["charging"] = round(b.percent), bool(b.power_plugged)
        return s
    except ImportError:
        pass
    if hasattr(os, "getloadavg"):
        s["cpu_load_1m"] = round(os.getloadavg()[0], 2)
    sysname = platform.system()
    if sysname == "Linux":
        try:
            mi = dict(l.split(":", 1) for l in Path("/proc/meminfo").read_text().splitlines() if ":" in l)
            tot, avail = int(mi["MemTotal"].split()[0]), int(mi["MemAvailable"].split()[0])
            s["memory_used_pct"] = round(100 * (1 - avail / tot))
        except Exception:
            pass
        for b in ("BAT0", "BAT1"):
            p = f"/sys/class/power_supply/{b}/"
            if os.path.exists(p + "capacity"):
                s["battery_pct"] = int(Path(p + "capacity").read_text())
                s["charging"] = Path(p + "status").read_text().strip() != "Discharging"
    elif sysname == "Windows":
        import ctypes

        class MEM(ctypes.Structure):
            _fields_ = [("len", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(n, ctypes.c_ulonglong) for n in "abcdefg"]

        class PWR(ctypes.Structure):
            _fields_ = [("ac", ctypes.c_byte), ("flag", ctypes.c_byte), ("pct", ctypes.c_byte), ("r", ctypes.c_byte),
                        ("t1", ctypes.c_ulong), ("t2", ctypes.c_ulong)]
        m = MEM(); m.len = ctypes.sizeof(MEM)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)):
            s["memory_used_pct"] = m.load
        p = PWR()
        if ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(p)) and p.flag != -128 and 0 <= p.pct <= 100:
            s["battery_pct"], s["charging"] = p.pct, p.ac == 1
    elif sysname == "Darwin":
        try:
            out = subprocess.run(["pmset", "-g", "batt"], capture_output=True, text=True, timeout=5).stdout
            import re
            m = re.search(r"(\d+)%;\s*(\w+)", out)
            if m:
                s["battery_pct"], s["charging"] = int(m.group(1)), m.group(2) != "discharging"
        except Exception:
            pass
    return s
