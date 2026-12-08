"""Background loop: reminders, event alerts, daily briefing, system health and calendar sync."""
import datetime as dt, logging, threading, time

from . import config, info, schedule

log = logging.getLogger("jarvis.monitor")


class Monitor(threading.Thread):
    def __init__(self, ctx, interval=15):
        super().__init__(daemon=True, name="monitor")
        self.ctx, self.interval, self.stop = ctx, interval, threading.Event()
        self.last_health = self.last_sync = 0
        self.alerted = {}
        self.sync_status = {}

    def run(self):
        while not self.stop.is_set():
            self.tick()
            self.stop.wait(self.interval)

    def tick(self, now=None):
        now = now or time.time()
        for step in (self.reminders, self.events, self.briefing, self.health, self.calendars):
            try:
                step(now)
            except Exception:
                log.exception("monitor step %s failed", step.__name__)

    # ------------------------------------------------------------ steps
    def reminders(self, now):
        db, bus = self.ctx.db, self.ctx.bus
        for r in db.q("select * from reminders where done=0 and due<=? order by due", (now,)):
            late = now - r["due"]
            title = "Reminder" if late < 600 else f"Missed reminder from {schedule.fmt(r['due'])}"
            bus.push("reminder", title, r["text"])
            nxt = schedule.next_repeat(r["due"], r["repeat"])
            while nxt is not None and nxt <= now:
                nxt = schedule.next_repeat(nxt, r["repeat"])
            if nxt:
                db.x("update reminders set due=? where id=?", (nxt, r["id"]))
            else:
                db.x("update reminders set done=1 where id=?", (r["id"],))

    def events(self, now):
        db = self.ctx.db
        for e in db.q("""select * from events where notified=0 and remind_before is not null
                         and start - remind_before*60 <= ? and start > ?""", (now, now - 300)):
            mins = round((e["start"] - now) / 60)
            when = "now" if mins <= 0 else f"in {mins} minute{'s' if mins != 1 else ''}"
            self.ctx.bus.push("event", f"{e['title']} {when}",
                              f"{schedule.fmt(e['start'], False)}" + (f" at {e['location']}" if e["location"] else ""))
            db.x("update events set notified=1 where id=?", (e["id"],))

    def briefing(self, now):
        db = self.ctx.db
        if not config.get(db, "briefing_enabled"):
            return
        d = dt.datetime.fromtimestamp(now)
        today = d.date().isoformat()
        if db.get("last_briefing") == today:
            return
        try:
            h, m = map(int, config.get(db, "briefing_time").split(":"))
        except ValueError:
            h, m = 8, 0
        start = d.replace(hour=h, minute=m, second=0, microsecond=0).timestamp()
        if now < start:
            return
        db.set("last_briefing", today)
        if now - start > 4 * 3600:  # launched long after the briefing time: skip today's
            return
        self.ctx.bus.push("briefing", "Daily briefing", build_briefing(db, now))

    def health(self, now):
        if now - self.last_health < 600 or not config.get(self.ctx.db, "health_alerts"):
            return
        self.last_health = now
        s = info.system_status()
        if s.get("disk_free_pct", 100) < 10:
            self._alert("disk", now, "Disk space low", f"Only {s['disk_free_gb']} GB ({s['disk_free_pct']}%) free.")
        if s.get("battery_pct", 100) < 20 and not s.get("charging", True):
            self._alert("battery", now, "Battery low", f"{s['battery_pct']}% and not charging.")
        if s.get("memory_used_pct", 0) > 92:
            self._alert("memory", now, "Memory nearly full", f"{s['memory_used_pct']}% of RAM in use.")

    def _alert(self, kind, now, title, body, every=6 * 3600):
        if now - self.alerted.get(kind, 0) > every:
            self.alerted[kind] = now
            self.ctx.bus.push("system", title, body)

    def calendars(self, now, force=False):
        if not force and now - self.last_sync < 900:
            return
        self.last_sync = now
        for url in config.get(self.ctx.db, "ics_urls"):
            try:
                n = schedule.sync_ics(self.ctx.db, url)
                self.sync_status[url] = {"ok": True, "events": n, "at": now}
            except Exception as e:
                self.sync_status[url] = {"ok": False, "error": str(e)[:200], "at": now}
                log.warning("calendar sync failed for feed: %s", e)


def build_briefing(db, now=None):
    now = now or time.time()
    d = dt.datetime.fromtimestamp(now)
    part = "morning" if d.hour < 12 else "afternoon" if d.hour < 18 else "evening"
    name = config.get(db, "address") or config.get(db, "user_name")
    lines = [f"Good {part}{', ' + name if name else ''}. It's {d.strftime('%A, %B')} {d.day}."]
    try:
        w = info.weather(config.get(db, "location"))
        t = w["days"][0]
        lines.append(f"In {w['place'].split(',')[0]} it's {w['now'].split(',')[0]} and {w['now'].split(', ')[1]}, "
                     f"high of {t['high']}, low of {t['low']}" + (f", {t['rain_chance']}% chance of rain." if t["rain_chance"] else "."))
    except Exception:
        pass
    s, e = schedule.day_bounds(d.date())
    evs = schedule.events_between(db, max(s, now), e)
    if evs:
        lines.append(f"You have {len(evs)} event{'s' if len(evs) > 1 else ''} today: " +
                     "; ".join(f"{x['title']} at {schedule.fmt(x['start'], False)}" for x in evs[:5]) + ".")
    else:
        lines.append("Your calendar is clear today.")
    rems = [r for r in schedule.list_reminders(db) if r["due"] < e]
    if rems:
        lines.append("Reminders: " + "; ".join(f"{r['text']} at {schedule.fmt(r['due'], False)}" for r in rems[:5]) + ".")
    return " ".join(lines)
