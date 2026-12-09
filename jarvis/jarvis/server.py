"""Local HTTP API + UI. Bound to 127.0.0.1; every API call needs the per-install token and a localhost Host header."""
import json, logging, mimetypes, queue, re, secrets, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from . import __version__, config, info, llm, memory, schedule, tools
from .agent import respond

log = logging.getLogger("jarvis.server")
WEB = Path(__file__).parent / "web"
MAX_BODY = 1_000_000
mimetypes.add_type("application/manifest+json", ".webmanifest")


class HTTPError(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def token(db):
    t = db.get("api_token")
    if not t:
        t = secrets.token_urlsafe(24)
        db.set("api_token", t)
    return t


def status(app):
    db = app.ctx.db
    models = llm.ollama_models(db)
    ok, why = llm.cloud_ready(db)
    return {"version": __version__,
            "local": {"running": models is not None, "model": llm.pick_model(db), "models": models or [],
                      "embeddings": llm.embed_model(db)},
            "cloud": {"enabled": config.get(db, "cloud_enabled"), "ready": ok, "reason": why,
                      "spent_cad": round(llm.month_spend(db), 4), "budget_cad": config.get(db, "monthly_budget_cad"),
                      "requests_today": llm.cloud_requests_today(db)},
            "internet": info.online["ok"],
            "system": info.system_status(),
            "calendars": app.monitor.sync_status if app.monitor else {}}


def agenda(db, days=7):
    s, e = schedule.day_bounds(days=days)
    return {"events": schedule.events_between(db, max(s, time.time() - 3600), e),
            "reminders": schedule.list_reminders(db)}


class Handler(BaseHTTPRequestHandler):
    server_version = "JARVIS/" + __version__
    app = None  # set by make_server

    def log_message(self, fmt, *args):
        log.debug(fmt, *args)

    # ------------------------------------------------------------ plumbing
    def _send(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body, default=str).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            raise HTTPError(413, "request too large")
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            raise HTTPError(400, "invalid JSON")

    def _check(self, query):
        host = (self.headers.get("Host") or "").split(":")[0]
        # .ts.net = Tailscale HTTPS (phone access); those names can't be pointed at us by other sites
        if host not in ("127.0.0.1", "localhost") and not host.endswith(".ts.net"):
            raise HTTPError(403, "bad host")
        given = self.headers.get("X-Jarvis-Token") or query.get("token", [""])[0]
        if not secrets.compare_digest(given, self.app.token):
            raise HTTPError(403, "bad token")

    def _sse_start(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def _sse(self, event):
        self.wfile.write(b"data: " + json.dumps(event, default=str).encode() + b"\n\n")
        self.wfile.flush()

    def do_GET(self):
        self._dispatch("GET")

    def do_POST(self):
        self._dispatch("POST")

    def do_DELETE(self):
        self._dispatch("DELETE")

    def _dispatch(self, method):
        url = urlparse(self.path)
        q = parse_qs(url.query)
        try:
            if method == "GET" and url.path in ("/", "/index.html"):
                html = (WEB / "index.html").read_text(encoding="utf-8").replace("{{TOKEN}}", self.app.token)
                return self._send(200, html.encode(), "text/html; charset=utf-8")
            if method == "GET" and url.path.startswith("/static/"):
                f = (WEB / url.path[8:]).resolve()
                if WEB.resolve() not in f.parents or not f.is_file():
                    raise HTTPError(404, "not found")
                return self._send(200, f.read_bytes(), mimetypes.guess_type(f.name)[0] or "application/octet-stream")
            if url.path == "/api/ping":
                return self._send(200, {"jarvis": True})
            if not url.path.startswith("/api/"):
                raise HTTPError(404, "not found")
            self._check(q)
            for m, pattern, fn in ROUTES:
                match = re.fullmatch(pattern, url.path)
                if m == method and match:
                    out = fn(self, q, *match.groups())
                    if out is not None:
                        self._send(200, out)
                    return
            raise HTTPError(404, "not found")
        except HTTPError as e:
            self._send(e.code, {"error": str(e)})
        except (ValueError, KeyError) as e:
            self._send(400, {"error": str(e)})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:
            log.exception("request failed")
            try:
                self._send(500, {"error": str(e)})
            except OSError:
                pass

    # ------------------------------------------------------------ routes
    def r_state(self, q):
        db = self.app.ctx.db
        unread = db.q("select * from notifications where read=0 order by id desc limit 20")
        return {"status": status(self.app), "settings": config.all_settings(db), "agenda": agenda(db),
                "notifications": unread, "conversation": memory.latest_conversation(db)}

    def r_status(self, q):
        return status(self.app)

    def r_conversations(self, q):
        return self.app.ctx.db.q("select * from conversations order by updated desc limit 50")

    def r_new_conversation(self, q):
        return {"id": memory.new_conversation(self.app.ctx.db)}

    def r_conversation(self, q, cid):
        return {"id": int(cid), "messages": self.app.ctx.db.q(
            "select id,role,content,ts from messages where conv_id=? order by id", (int(cid),))}

    def r_chat(self, q):
        b = self._body()
        text = (b.get("message") or "").strip()[:4000]
        if not text:
            raise HTTPError(400, "empty message")
        db = self.app.ctx.db
        cid = int(b.get("conversation_id") or memory.latest_conversation(db))
        if not db.one("select id from conversations where id=?", (cid,)):
            raise HTTPError(404, "no such conversation")
        self._sse_start()
        alive = [True]

        def emit(ev):
            if alive[0]:
                try:
                    self._sse(ev)
                except OSError:
                    alive[0] = False  # browser went away; finish the turn anyway so it is saved
        self._sse({"type": "start", "conversation_id": cid})
        respond(self.app.ctx, cid, text, emit)
        self.close_connection = True

    def r_approve(self, q):
        b = self._body()
        return {"ok": self.app.ctx.approvals.resolve(str(b.get("id")), bool(b.get("approved")))}

    def r_stream(self, q):
        bus = self.app.ctx.bus
        sub = bus.subscribe()
        self._sse_start()
        try:
            self._sse({"type": "hello"})
            while not self.app.stopping:
                try:
                    self._sse(sub.get(timeout=15))
                except queue.Empty:
                    self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
        except OSError:
            pass
        finally:
            bus.unsubscribe(sub)
        self.close_connection = True

    def r_settings(self, q):
        return config.all_settings(self.app.ctx.db)

    def r_save_settings(self, q):
        config.update(self.app.ctx.db, self._body())
        llm._tags_cache["t"] = 0
        return config.all_settings(self.app.ctx.db)

    def r_tools(self, q):
        db = self.app.ctx.db
        return [{"name": n, "description": t["schema"]["description"], "default": t["permission"],
                 "permission": tools.permission(db, n, {})} for n, t in tools.TOOLS.items()]

    def r_memories(self, q):
        return memory.list_memories(self.app.ctx.db, q.get("q", [""])[0])

    def r_add_memory(self, q):
        mid, new = memory.remember(self.app.ctx.db, self._body().get("text", ""), source="user")
        return {"id": mid, "new": new}

    def r_del_memory(self, q, mid):
        return {"deleted": memory.forget(self.app.ctx.db, int(mid))}

    def r_agenda(self, q):
        return agenda(self.app.ctx.db, int(q.get("days", ["7"])[0]))

    def r_add_event(self, q):
        b = self._body()
        return schedule.add_event(self.app.ctx.db, b["title"], b["start"], b.get("end") or None,
                                  b.get("location", ""), b.get("notes", ""), int(b.get("remind_before", 10)))

    def r_del_event(self, q, eid):
        return {"deleted": schedule.delete_event(self.app.ctx.db, int(eid))}

    def r_add_reminder(self, q):
        b = self._body()
        return schedule.add_reminder(self.app.ctx.db, b["text"], b["when"], b.get("repeat", ""))

    def r_del_reminder(self, q, rid):
        return {"cancelled": schedule.cancel_reminder(self.app.ctx.db, int(rid))}

    def r_notifications(self, q):
        return self.app.ctx.db.q("select * from notifications order by id desc limit 100")

    def r_read_notifications(self, q):
        self.app.ctx.db.x("update notifications set read=1 where read=0")
        return {"ok": True}

    def r_sync(self, q):
        self.app.monitor.calendars(time.time(), force=True)
        return self.app.monitor.sync_status

    def r_briefing(self, q):
        from .monitor import build_briefing
        self.app.ctx.bus.push("briefing", "Briefing", build_briefing(self.app.ctx.db))
        return {"ok": True}

    def r_phone_test(self, q):
        from .notify import phone
        err = phone(self.app.ctx.db, "reminder", "JARVIS test", "Phone alerts are working.", retries=1)
        return {"ok": err is None, "error": err}

    def r_usage(self, q):
        import datetime as dt
        start = dt.datetime.now().replace(day=1, hour=0, minute=0, second=0, microsecond=0).timestamp()
        return self.app.ctx.db.q("""select provider, model, count(*) requests, sum(tokens_in) tokens_in,
            sum(tokens_out) tokens_out, round(sum(cost),4) cost_cad from usage
            where ts >= ? group by provider, model""", (start,))


ROUTES = [
    ("GET", r"/api/state", Handler.r_state),
    ("GET", r"/api/status", Handler.r_status),
    ("GET", r"/api/conversations", Handler.r_conversations),
    ("POST", r"/api/conversations", Handler.r_new_conversation),
    ("GET", r"/api/conversations/(\d+)", Handler.r_conversation),
    ("POST", r"/api/chat", Handler.r_chat),
    ("POST", r"/api/approve", Handler.r_approve),
    ("GET", r"/api/stream", Handler.r_stream),
    ("GET", r"/api/settings", Handler.r_settings),
    ("POST", r"/api/settings", Handler.r_save_settings),
    ("GET", r"/api/tools", Handler.r_tools),
    ("GET", r"/api/memories", Handler.r_memories),
    ("POST", r"/api/memories", Handler.r_add_memory),
    ("DELETE", r"/api/memories/(\d+)", Handler.r_del_memory),
    ("GET", r"/api/agenda", Handler.r_agenda),
    ("POST", r"/api/events", Handler.r_add_event),
    ("DELETE", r"/api/events/(\d+)", Handler.r_del_event),
    ("POST", r"/api/reminders", Handler.r_add_reminder),
    ("DELETE", r"/api/reminders/(\d+)", Handler.r_del_reminder),
    ("GET", r"/api/notifications", Handler.r_notifications),
    ("POST", r"/api/notifications/read", Handler.r_read_notifications),
    ("POST", r"/api/calendar/sync", Handler.r_sync),
    ("POST", r"/api/briefing", Handler.r_briefing),
    ("GET", r"/api/usage", Handler.r_usage),
    ("POST", r"/api/phone/test", Handler.r_phone_test),
]


class App:
    def __init__(self, ctx, monitor=None):
        self.ctx, self.monitor, self.stopping = ctx, monitor, False
        self.token = token(ctx.db)


def make_server(app, port=8765):
    handler = type("BoundHandler", (Handler,), {"app": app})
    srv = ThreadingHTTPServer(("127.0.0.1", port), handler)
    srv.daemon_threads = True
    return srv
