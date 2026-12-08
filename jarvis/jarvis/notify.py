"""Notification bus: persisted, pushed to open UIs (SSE), and to the OS when no UI is open."""
import json, logging, platform, queue, shutil, subprocess, threading, time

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
