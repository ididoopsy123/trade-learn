"""Functions the assistant can call. Each has a JSON schema and a default permission (allow | ask | deny)."""
import os, platform, shutil, subprocess, urllib.parse, webbrowser
from pathlib import Path

from . import config, info, memory, schedule

TOOLS = {}


def tool(description, params=None, required=(), permission="allow"):
    def wrap(fn):
        TOOLS[fn.__name__] = {"fn": fn, "permission": permission, "schema": {
            "name": fn.__name__, "description": description,
            "parameters": {"type": "object", "properties": params or {}, "required": list(required)}}}
        return fn
    return wrap


S = {"type": "string"}
I = {"type": "integer"}


def schemas():
    return [t["schema"] for t in TOOLS.values()]


def permission(db, name, args):
    if name not in TOOLS:
        return "deny"
    if name == "run_command" and args.get("command", "").strip() in config.get(db, "allowed_commands"):
        return "allow"
    return config.get(db, "permissions").get(name, TOOLS[name]["permission"])


def run(ctx, name, args):
    if name not in TOOLS:
        return {"error": f"unknown tool {name}"}
    try:
        return TOOLS[name]["fn"](ctx, **(args or {}))
    except TypeError as e:
        return {"error": f"bad arguments: {e}"}
    except (ValueError, OSError, info.Offline) as e:
        return {"error": str(e)}


# ---------------------------------------------------------------- memory
@tool("Save a durable fact about the user to long-term memory.", {"fact": S}, ["fact"])
def remember(ctx, fact):
    mid, new = memory.remember(ctx.db, fact, source="user")
    return {"saved": fact, "id": mid, "updated_existing": not new}


@tool("Search long-term memory about the user and past conversations.", {"query": S}, ["query"])
def recall(ctx, query):
    mems = [{"id": m["id"], "fact": m["text"]} for m in memory.search(ctx.db, query, k=8)]
    past = [{"said": m["content"][:300], "on": schedule.fmt(m["ts"])} for m in memory.search_messages(ctx.db, query, k=4)]
    return {"memories": mems, "past_conversations": past}


@tool("Delete a memory by id (find ids with recall).", {"memory_id": I}, ["memory_id"])
def forget(ctx, memory_id):
    return {"deleted": memory.forget(ctx.db, int(memory_id))}


@tool("Update a profile setting the user asked to change.",
      {"setting": {"type": "string", "enum": ["user_name", "address", "location", "briefing_time"]}, "value": S},
      ["setting", "value"])
def set_preference(ctx, setting, value):
    if setting not in ("user_name", "address", "location", "briefing_time"):
        raise ValueError("that setting can't be changed by voice")
    config.update(ctx.db, {setting: value})
    return {"ok": True, setting: value}


# ---------------------------------------------------------------- calendar & reminders
WHEN = {"type": "string", "description": "ISO 8601 local time like 2026-03-01T15:00, or 'in 20 minutes'"}


@tool("Add an event to the user's calendar.",
      {"title": S, "start": WHEN, "end": WHEN, "location": S,
       "remind_minutes_before": {"type": "integer", "description": "default 10"}}, ["title", "start"])
def add_event(ctx, title, start, end=None, location="", remind_minutes_before=10):
    return schedule.add_event(ctx.db, title, start, end, location, "", int(remind_minutes_before))


@tool("List calendar events. Defaults to today.",
      {"date": {"type": "string", "description": "YYYY-MM-DD, default today"}, "days": I})
def list_events(ctx, date="", days=1):
    import datetime as dt
    d = dt.date.fromisoformat(date) if date else None
    s, e = schedule.day_bounds(d, max(1, min(int(days), 31)))
    return {"events": [{k: r[k] for k in ("id", "title", "when", "location")} for r in schedule.events_between(ctx.db, s, e)]}


@tool("Delete a calendar event by id.", {"event_id": I}, ["event_id"])
def delete_event(ctx, event_id):
    return {"deleted": schedule.delete_event(ctx.db, int(event_id))}


@tool("Set a reminder that will alert the user at the given time.",
      {"text": S, "when": WHEN,
       "repeat": {"type": "string", "enum": list(schedule.REPEATS), "description": "optional"}}, ["text", "when"])
def set_reminder(ctx, text, when, repeat=""):
    return schedule.add_reminder(ctx.db, text, when, repeat)


@tool("List the user's pending reminders.")
def list_reminders(ctx):
    return {"reminders": [{k: r[k] for k in ("id", "text", "when", "repeat")} for r in schedule.list_reminders(ctx.db)]}


@tool("Cancel a reminder by id.", {"reminder_id": I}, ["reminder_id"])
def cancel_reminder(ctx, reminder_id):
    return {"cancelled": schedule.cancel_reminder(ctx.db, int(reminder_id))}


# ---------------------------------------------------------------- information
@tool("Current weather and 3-day forecast.", {"location": {"type": "string", "description": "city; default the user's"}})
def get_weather(ctx, location=""):
    return info.weather(location or config.get(ctx.db, "location"))


@tool("Latest news headlines, optionally filtered by topic.", {"topic": S})
def get_news(ctx, topic=""):
    return {"headlines": info.news(config.get(ctx.db, "news_feeds"), topic)}


@tool("Look up facts about a person, place, thing or concept.", {"query": S}, ["query"])
def lookup(ctx, query):
    return info.lookup(query)


# ---------------------------------------------------------------- computer
@tool("CPU, memory, disk and battery status of this computer.")
def system_status(ctx):
    return info.system_status()


@tool("Open a web page in the browser.", {"url": S}, ["url"])
def open_url(ctx, url):
    if not urllib.parse.urlparse(url).scheme:
        url = "https://" + url
    if urllib.parse.urlparse(url).scheme not in ("http", "https"):
        raise ValueError("only http(s) links can be opened")
    webbrowser.open(url)
    return {"opened": url}


@tool("Search the web in the user's browser.", {"query": S}, ["query"])
def web_search(ctx, query):
    url = "https://duckduckgo.com/?q=" + urllib.parse.quote(query)
    webbrowser.open(url)
    return {"opened": url}


@tool("Open an application on this computer by name, e.g. 'notepad', 'Spotify', 'calculator'.", {"name": S}, ["name"])
def open_app(ctx, name):
    name = name.strip()
    if not name or any(c in name for c in "|&;<>`$\n"):
        raise ValueError("invalid application name")
    sysname = platform.system()
    if sysname == "Windows":
        os.startfile(name)
    elif sysname == "Darwin":
        r = subprocess.run(["open", "-a", name], capture_output=True, text=True, timeout=15)
        if r.returncode:
            raise ValueError(r.stderr.strip() or f"couldn't open {name}")
    else:
        exe = shutil.which(name) or shutil.which(name.lower())
        if exe:
            subprocess.Popen([exe], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        elif shutil.which("gtk-launch"):
            if subprocess.run(["gtk-launch", name.lower()], capture_output=True, timeout=15).returncode:
                raise ValueError(f"couldn't find an app called {name}")
        else:
            raise ValueError(f"couldn't find an app called {name}")
    return {"opened": name}


@tool("Run a shell command on this computer and return its output. The user is asked to approve first.",
      {"command": S}, ["command"], permission="ask")
def run_command(ctx, command):
    r = subprocess.run(command, shell=True, capture_output=True, text=True, timeout=60, cwd=str(Path.home()))
    out = (r.stdout + ("\n" + r.stderr if r.stderr else "")).strip()
    return {"exit_code": r.returncode, "output": out[-4000:] or "(no output)"}


def _safe_path(path):
    p = Path(os.path.expanduser(path or "~")).resolve()
    home = Path.home().resolve()
    if p != home and home not in p.parents:
        raise ValueError("I can only access files inside your home folder")
    return p


@tool("List files in a folder inside the user's home folder.", {"path": {"type": "string", "description": "e.g. ~/Documents"}})
def list_directory(ctx, path="~"):
    p = _safe_path(path)
    items = sorted(p.iterdir(), key=lambda x: (not x.is_dir(), x.name.lower()))
    return {"path": str(p), "items": [x.name + ("/" if x.is_dir() else "") for x in items if not x.name.startswith(".")][:200]}


@tool("Read a text file inside the user's home folder.", {"path": S}, ["path"])
def read_file(ctx, path):
    p = _safe_path(path)
    data = p.read_bytes()[:20000]
    if b"\0" in data:
        raise ValueError("that isn't a text file")
    return {"path": str(p), "content": data.decode("utf-8", "replace")}


@tool("Write or overwrite a text file inside the user's home folder. The user is asked to approve first.",
      {"path": S, "content": S}, ["path", "content"], permission="ask")
def write_file(ctx, path, content):
    p = _safe_path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    return {"written": str(p), "bytes": len(content.encode())}
