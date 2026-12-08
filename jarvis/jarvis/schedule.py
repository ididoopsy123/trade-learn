"""Calendar events, reminders, time parsing and read-only ICS calendar sync."""
import datetime as dt, hashlib, re, time, urllib.request
from zoneinfo import ZoneInfo

UNITS = {"s": 1, "sec": 1, "second": 1, "m": 60, "min": 60, "minute": 60, "h": 3600, "hr": 3600,
         "hour": 3600, "d": 86400, "day": 86400, "week": 604800}
REPEATS = ("", "daily", "weekdays", "weekly", "monthly")


def parse_when(s, now=None):
    """Epoch seconds from ISO 8601, 'in 10 minutes', 'HH:MM' / '9am', or 'tomorrow 9:00'. Naive = local time."""
    now = now or time.time()
    s = (s or "").strip().lower()
    if not s:
        raise ValueError("no time given")
    m = re.fullmatch(r"in\s+(\d+(?:\.\d+)?)\s*([a-z]+?)s?", s)
    if m and m.group(2) in UNITS:
        return now + float(m.group(1)) * UNITS[m.group(2)]
    try:
        d = dt.datetime.fromisoformat(s.upper().replace(" ", "T") if re.match(r"\d{4}-\d\d-\d\d", s) else s)
        return d.timestamp()  # naive -> local; aware -> exact
    except ValueError:
        pass
    base = dt.datetime.fromtimestamp(now)
    day = 0
    if s.startswith("tomorrow"):
        day, s = 1, s[8:].strip() or "9:00"
    elif s.startswith("today"):
        s = s[5:].strip()
    m = re.fullmatch(r"(?:at\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)?", s)
    if not m:
        raise ValueError(f"couldn't understand the time '{s}'. Use ISO format like 2026-03-01T15:00")
    h, mi = int(m.group(1)), int(m.group(2) or 0)
    if m.group(3) == "pm" and h < 12:
        h += 12
    if m.group(3) == "am" and h == 12:
        h = 0
    if h > 23 or mi > 59:
        raise ValueError("invalid time")
    t = base.replace(hour=h, minute=mi, second=0, microsecond=0) + dt.timedelta(days=day)
    if day == 0 and t.timestamp() <= now:
        t += dt.timedelta(days=1)
    return t.timestamp()


def fmt(ts, with_date=True):
    d = dt.datetime.fromtimestamp(ts)
    today = dt.date.today()
    t = d.strftime("%-I:%M %p") if hasattr(time, "tzset") else d.strftime("%I:%M %p").lstrip("0")
    if not with_date:
        return t
    if d.date() == today:
        return "today " + t
    if d.date() == today + dt.timedelta(days=1):
        return "tomorrow " + t
    return d.strftime("%a %b %d ") + t


def next_repeat(due, repeat):
    d = dt.datetime.fromtimestamp(due)
    if repeat == "daily":
        d += dt.timedelta(days=1)
    elif repeat == "weekly":
        d += dt.timedelta(days=7)
    elif repeat == "weekdays":
        d += dt.timedelta(days=1)
        while d.weekday() >= 5:
            d += dt.timedelta(days=1)
    elif repeat == "monthly":
        y, mo = (d.year + 1, 1) if d.month == 12 else (d.year, d.month + 1)
        for day in (d.day, 30, 29, 28):
            try:
                d = d.replace(year=y, month=mo, day=day)
                break
            except ValueError:
                continue
    else:
        return None
    return d.timestamp()


# ---------------------------------------------------------------- reminders
def add_reminder(db, text, when, repeat=""):
    repeat = (repeat or "").lower()
    if repeat not in REPEATS:
        raise ValueError(f"repeat must be one of {REPEATS}")
    due = parse_when(when) if isinstance(when, str) else float(when)
    rid = db.x("insert into reminders(text,due,repeat,created) values(?,?,?,?)", (text, due, repeat, time.time()))
    return {"id": rid, "text": text, "due": due, "when": fmt(due), "repeat": repeat}


def list_reminders(db):
    rows = db.q("select id,text,due,repeat from reminders where done=0 order by due")
    for r in rows:
        r["when"] = fmt(r["due"])
    return rows


def cancel_reminder(db, rid):
    if not db.one("select id from reminders where id=? and done=0", (rid,)):
        return False
    db.x("update reminders set done=1 where id=?", (rid,))
    return True


# ---------------------------------------------------------------- events
def add_event(db, title, start, end=None, location="", notes="", remind_before=10):
    s = parse_when(start) if isinstance(start, str) else float(start)
    e = (parse_when(end) if isinstance(end, str) else float(end)) if end else s + 3600
    if e < s:
        raise ValueError("event ends before it starts")
    eid = db.x("insert into events(title,start,end,location,notes,remind_before) values(?,?,?,?,?,?)",
               (title, s, e, location or "", notes or "", remind_before))
    return {"id": eid, "title": title, "start": s, "when": fmt(s)}


def events_between(db, start, end):
    rows = db.q("select id,title,start,end,location,notes,source from events where end>=? and start<? order by start",
                (start, end))
    for r in rows:
        r["when"] = fmt(r["start"])
    return rows


def day_bounds(date=None, days=1):
    d = dt.datetime.combine(date or dt.date.today(), dt.time())
    return d.timestamp(), (d + dt.timedelta(days=days)).timestamp()


def delete_event(db, eid):
    if not db.one("select id from events where id=?", (eid,)):
        return False
    db.x("delete from events where id=?", (eid,))
    return True


# ---------------------------------------------------------------- ICS sync
def _ics_time(value, params):
    v = value.strip()
    if re.fullmatch(r"\d{8}", v):  # all-day
        return dt.datetime.strptime(v, "%Y%m%d").timestamp(), True
    if v.endswith("Z"):
        return dt.datetime.strptime(v, "%Y%m%dT%H%M%SZ").replace(tzinfo=dt.timezone.utc).timestamp(), False
    d = dt.datetime.strptime(v[:15], "%Y%m%dT%H%M%S")
    tz = params.get("TZID")
    if tz:
        try:
            d = d.replace(tzinfo=ZoneInfo(tz))
        except Exception:
            pass
    return d.timestamp(), False


def parse_ics(text):
    """List of VEVENT dicts: uid, title, start, end, location, rrule, exdates."""
    lines = []
    for raw in text.replace("\r\n", "\n").split("\n"):
        if raw[:1] in (" ", "\t") and lines:
            lines[-1] += raw[1:]
        else:
            lines.append(raw)
    events, cur = [], None
    for line in lines:
        if line == "BEGIN:VEVENT":
            cur = {"exdates": []}
        elif line == "END:VEVENT" and cur is not None:
            if "start" in cur:
                events.append(cur)
            cur = None
        elif cur is not None and ":" in line:
            head, value = line.split(":", 1)
            name, *ps = head.split(";")
            params = dict(p.split("=", 1) for p in ps if "=" in p)
            val = value.replace("\\n", "\n").replace("\\,", ",").replace("\\;", ";")
            if name == "DTSTART":
                cur["start"], cur["allday"] = _ics_time(value, params)
            elif name == "DTEND":
                cur["end"], _ = _ics_time(value, params)
            elif name == "SUMMARY":
                cur["title"] = val
            elif name == "LOCATION":
                cur["location"] = val
            elif name == "UID":
                cur["uid"] = value
            elif name == "RRULE":
                cur["rrule"] = dict(p.split("=", 1) for p in value.split(";") if "=" in p)
            elif name == "EXDATE":
                cur["exdates"] += [_ics_time(x, params)[0] for x in value.split(",")]
    for e in events:
        e.setdefault("end", e["start"] + (86400 if e.get("allday") else 3600))
        e.setdefault("title", "(no title)")
        e.setdefault("uid", hashlib.sha1(f"{e['title']}{e['start']}".encode()).hexdigest())
    return events


WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]


def expand(ev, window_start, window_end):
    """Occurrence start times of an event inside the window (supports common RRULEs)."""
    r = ev.get("rrule")
    if not r:
        return [ev["start"]] if ev["start"] < window_end and ev["end"] >= window_start else []
    freq, interval = r.get("FREQ"), int(r.get("INTERVAL", 1))
    count = int(r["COUNT"]) if "COUNT" in r else None
    until = _ics_time(r["UNTIL"], {})[0] if "UNTIL" in r else None
    first = dt.datetime.fromtimestamp(ev["start"])
    byday = [WEEKDAYS.index(d[-2:]) for d in r.get("BYDAY", "").split(",") if d[-2:] in WEEKDAYS]
    out, n, step = [], 0, 0
    while step < 2000:
        if freq == "DAILY":
            cands = [first + dt.timedelta(days=step * interval)]
        elif freq == "WEEKLY":
            wk = first + dt.timedelta(weeks=step * interval)
            monday = wk - dt.timedelta(days=wk.weekday())
            cands = sorted(monday + dt.timedelta(days=d) for d in (byday or [first.weekday()]))
        elif freq == "MONTHLY":
            y, m = divmod(first.month - 1 + step * interval, 12)
            try:
                cands = [first.replace(year=first.year + y, month=m + 1)]
            except ValueError:
                cands = []
        elif freq == "YEARLY":
            try:
                cands = [first.replace(year=first.year + step * interval)]
            except ValueError:
                cands = []
        else:
            return [ev["start"]]
        step += 1
        for c in cands:
            ts = c.timestamp()
            if ts < ev["start"]:
                continue
            if (until and ts > until) or (count and n >= count) or ts >= window_end:
                return out
            n += 1
            if ts + (ev["end"] - ev["start"]) >= window_start and not any(abs(ts - x) < 60 for x in ev["exdates"]):
                out.append(ts)
    return out


def sync_ics(db, url, days=60, fetch=None):
    """Replace this feed's events in the next `days` days. Keeps 'already notified' flags. Returns count."""
    text = fetch(url) if fetch else urllib.request.urlopen(url, timeout=20).read().decode("utf-8", "replace")
    if "BEGIN:VCALENDAR" not in text:
        raise ValueError("not an iCalendar feed")
    src = "ics:" + hashlib.sha1(url.encode()).hexdigest()[:10]
    ws, we = time.time() - 86400, time.time() + days * 86400
    notified = {r["uid"] for r in db.q("select uid from events where source=? and notified=1", (src,))}
    rows = []
    for ev in parse_ics(text):
        for st in expand(ev, ws, we):
            uid = f"{src}:{ev['uid']}:{int(st)}"
            rows.append((ev["title"], st, st + ev["end"] - ev["start"], ev.get("location", ""), "",
                         None if ev.get("allday") else 10, 1 if uid in notified else 0, src, uid))
    with db.lock:
        db.conn.execute("delete from events where source=?", (src,))
        db.conn.executemany("""insert or replace into events(title,start,end,location,notes,remind_before,notified,source,uid)
                               values(?,?,?,?,?,?,?,?,?)""", rows)
        db.conn.commit()
    return len(rows)
