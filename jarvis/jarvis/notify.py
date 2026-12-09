"""Notification bus: persisted, pushed to open UIs (SSE), and to the OS when no UI is open."""
import json, logging, platform, queue, shutil, subprocess, threading, time, urllib.request

from . import config

log = logging.getLogger("jarvis.notify")


class Bus:
    def __init__(self, db):
        self.db = db
        self.subs = set()
        self.lock = threading.Lock()

    def subscribe(self):
        q = queue.Queue(maxsize=200)
        with self.lock:
            self.subs.add(q)
        return q

    def unsubscribe(self, q):
        with self.lock:
            self.subs.discard(q)

    def broadcast(self, event):
        with self.lock:
            subs = list(self.subs)
        for q in subs:
            try:
                q.put_nowait(event)
            except queue.Full:
                pass
        return len(subs)

    def push(self, kind, title, body="", speak=True):
        nid = self.db.x("insert into notifications(ts,kind,title,body) values(?,?,?,?)",
                        (time.time(), kind, title, body))
        ev = {"type": "notification", "id": nid, "kind": kind, "title": title, "body": body, "speak": speak,
              "ts": time.time()}
        if self.broadcast(ev) == 0:
            desktop(title, body)
        if config.get(self.db, "ntfy_topic"):
            threading.Thread(target=phone, args=(self.db, kind, title, body), daemon=True).start()
        log.info("notify [%s] %s: %s", kind, title, body)
        return nid


def desktop(title, body):
    """Best-effort native notification so alerts arrive even with the browser closed."""
    try:
        sysname = platform.system()
        if sysname == "Darwin":
            subprocess.Popen(["osascript", "-e", f"display notification {json.dumps(body)} with title {json.dumps(title)}"])
        elif sysname == "Windows":
            ps = ("[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime] > $null;"
                  "$t=[Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02);"
                  "$x=$t.GetElementsByTagName('text');$x.Item(0).AppendChild($t.CreateTextNode($env:JT))>$null;"
                  "$x.Item(1).AppendChild($t.CreateTextNode($env:JB))>$null;"
                  "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe').Show([Windows.UI.Notifications.ToastNotification]::new($t))")
            import os
            subprocess.Popen(["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps],
                             env={**os.environ, "JT": title, "JB": body}, creationflags=0x08000000)
        elif shutil.which("notify-send"):
            subprocess.Popen(["notify-send", "-a", "JARVIS", title, body])
    except Exception as e:
        log.info("desktop notification failed: %s", e)


PRIORITY = {"reminder": 5, "event": 5, "system": 4}  # ntfy: 5 = urgent (loud, long vibration), 3 = normal


def phone(db, kind, title, body, retries=3):
    """Push to the user's phone through ntfy (free app). Returns None on success, else the error text."""
    topic = config.get(db, "ntfy_topic").strip()
    if not topic:
        return "no phone topic set"
    msg = {"topic": topic, "title": title, "message": body or title, "priority": PRIORITY.get(kind, 3),
           "tags": [{"reminder": "alarm_clock", "event": "calendar", "system": "warning"}.get(kind, "robot")]}
    err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(config.get(db, "ntfy_server").rstrip("/"), data=json.dumps(msg).encode(),
                                         headers={"Content-Type": "application/json"}, method="POST")
            urllib.request.urlopen(req, timeout=10).close()
            return None
        except Exception as e:  # offline: retry a little later so the alert isn't lost to a blip
            err = str(e)
            log.warning("phone push failed (attempt %d): %s", attempt + 1, e)
            time.sleep(5 * (attempt + 1) if attempt + 1 < retries else 0)
    return err
