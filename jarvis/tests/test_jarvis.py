import datetime as dt, json, os, queue, socket, sys, tempfile, threading, time, unittest, urllib.request
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from fake_ollama import Fake  # noqa: E402
from jarvis import agent, config, db as dbmod, info, llm, memory, monitor, schedule, server, tools  # noqa: E402
from jarvis.notify import Bus  # noqa: E402


def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.fake = Fake()
        self.db = dbmod.DB(Path(self.tmp.name) / "j.db")
        config.update(self.db, {"ollama_url": self.fake.url})
        llm._tags_cache["t"] = 0
        self.ctx = agent.Context(self.db, Bus(self.db))
        self.conv = memory.new_conversation(self.db)
        self.events = []

    def tearDown(self):
        if self.ctx.background:
            self.ctx.background.join(10)
        self.fake.close()
        self.db.close()
        self.tmp.cleanup()

    def say(self, text):
        self.events = []
        return agent.respond(self.ctx, self.conv, text, self.events.append)


class Conversation(Base):
    def test_reply_streams_and_persists(self):
        self.assertEqual(self.say("hello"), "At your service.")
        self.assertGreater(len([e for e in self.events if e["type"] == "token"]), 1)
        self.assertEqual(self.events[-1]["type"], "done")
        rows = memory.recent_messages(self.db, self.conv)
        self.assertEqual([r["role"] for r in rows], ["user", "assistant"])
        self.assertEqual(llm.month_spend(self.db), 0)  # local is free

    def test_personality_and_context_in_prompt(self):
        config.update(self.db, {"user_name": "Hassan", "address": "boss"})
        schedule.add_event(self.db, "Dentist", time.time() + 7200)
        self.say("hello")
        system = self.fake.requests[-1][1]["messages"][0]["content"]
        self.assertIn("JARVIS", system)
        self.assertIn("Hassan", system)
        self.assertIn('"boss"', system)
        self.assertIn("Dentist", system)

    def test_voice_to_reminder_to_notification(self):
        reply = self.say("remind me in 5 minutes to call mom")
        self.assertIn("Done", reply)
        rem = self.db.one("select * from reminders")
        self.assertEqual(rem["text"], "call mom")
        self.assertAlmostEqual(rem["due"], time.time() + 300, delta=5)
        sub = self.ctx.bus.subscribe()
        mon = monitor.Monitor(self.ctx)
        mon.tick(time.time() + 60)
        self.assertTrue(sub.empty())
        mon.tick(rem["due"] + 1)
        ev = sub.get_nowait()
        self.assertEqual((ev["kind"], ev["body"]), ("reminder", "call mom"))
        self.assertEqual(self.db.one("select done from reminders")["done"], 1)
        mon.tick(rem["due"] + 100)
        self.assertTrue(sub.empty())  # fires once

    def test_inline_json_tool_call_is_executed(self):
        schedule.add_reminder(self.db, "water plants", "in 2 hours")
        self.say("inline please")
        self.assertTrue(any(e["type"] == "retract" for e in self.events))
        self.assertTrue(any(e["type"] == "tool" and e["name"] == "list_reminders" and e["status"] == "ok" for e in self.events))

    def test_approval_flow(self):
        def approve_when_asked(ok):
            for _ in range(200):
                ev = next((e for e in self.events if e["type"] == "approval"), None)
                if ev:
                    return self.ctx.approvals.resolve(ev["id"], ok)
                time.sleep(0.01)
        self.events = []
        th = threading.Thread(target=approve_when_asked, args=(True,)); th.start()
        reply = self.say("run echo jarvis-ok")
        th.join()
        self.assertIn("jarvis-ok", reply)
        self.events = []
        th = threading.Thread(target=approve_when_asked, args=(False,)); th.start()
        reply = self.say("run echo nope")
        th.join()
        self.assertIn("declined", reply)

    def test_permission_deny_and_allowlist(self):
        config.update(self.db, {"permissions": {"run_command": "deny"}})
        self.assertIn("blocked", self.say("run echo x"))
        config.update(self.db, {"permissions": {}, "allowed_commands": ["echo allowed"]})
        self.assertIn("allowed", self.say("run echo allowed"))
        self.assertFalse(any(e["type"] == "approval" for e in self.events))

    def test_model_down_then_recovers(self):
        self.fake.fail = True
        llm._tags_cache["t"] = 0
        self.assertIsNone(self.say("hello"))
        err = next(e for e in self.events if e["type"] == "error")["text"]
        self.assertIn("Ollama", err)
        self.fake.fail = False
        llm._tags_cache["t"] = 0
        self.assertEqual(self.say("hello"), "At your service.")


class Memory(Base):
    def test_learns_and_recalls_across_restart(self):
        self.say("my sister is Maya and she lives in Ottawa")
        for _ in range(100):
            if self.db.one("select count(*) n from memories")["n"]:
                break
            time.sleep(0.05)
        self.assertIn("Maya", self.db.one("select text from memories")["text"])
        self.ctx.background.join(10)
        self.db.close()
        self.db = dbmod.DB(Path(self.tmp.name) / "j.db")  # simulated app restart
        self.ctx = agent.Context(self.db, Bus(self.db))
        self.conv = memory.new_conversation(self.db)
        self.assertIn("Maya", self.say("who is my sister?"))

    def test_dedupe_and_forget(self):
        a, new_a = memory.remember(self.db, "The user's favourite colour is green.")
        b, new_b = memory.remember(self.db, "the users favourite colour is green")
        self.assertEqual(a, b)
        self.assertTrue(new_a)
        self.assertFalse(new_b)
        self.assertTrue(memory.forget(self.db, a))
        self.assertFalse(memory.forget(self.db, a))

    def test_hybrid_retrieval_ranks_relevant_first(self):
        for f in ["The user works as a nurse at General Hospital.", "The user's dog is called Rex.",
                  "The user prefers tea over coffee.", "The user is learning to play guitar."]:
            memory.remember(self.db, f)
        top = memory.search(self.db, "what is my dog's name", k=2)
        self.assertIn("Rex", top[0]["text"])
        config.update(self.db, {"embed_model": "none"})  # keyword-only path
        llm._tags_cache["t"] = 0
        self.assertIn("tea", memory.search(self.db, "coffee", k=1)[0]["text"])

    def test_past_conversation_search(self):
        memory.add_message(self.db, self.conv, "user", "I booked flights to Lisbon for April")
        other = memory.new_conversation(self.db)
        hits = memory.search_messages(self.db, "when is my Lisbon trip", exclude_conv=other)
        self.assertIn("Lisbon", hits[0]["content"])


class Budget(Base):
    def setUp(self):
        super().setUp()
        config.update(self.db, {"ollama_url": "http://127.0.0.1:%d" % free_port(), "cloud_enabled": True,
                                "cloud_base_url": self.fake.url + "/v1", "cloud_api_key": "test-key",
                                "cloud_price_in": 1000.0, "cloud_price_out": 0.0, "monthly_budget_cad": 2.5})
        llm._tags_cache["t"] = 0

    def test_cloud_fallback_respects_monthly_budget(self):
        for _ in range(3):  # $1 each: 0 -> 1 -> 2 -> 3, the call that starts at $2 is still allowed
            self.assertEqual(self.say("hello"), "At your service.")
        self.assertAlmostEqual(llm.month_spend(self.db), 3.0)
        self.assertIsNone(self.say("hello"))
        self.assertIn("budget", next(e for e in self.events if e["type"] == "error")["text"])
        self.assertEqual(sum(1 for p, _ in self.fake.requests if p.startswith("/v1")), 3)

    def test_cloud_tool_calls_and_daily_cap(self):
        config.update(self.db, {"cloud_price_in": 0.0, "cloud_daily_requests": 2})
        self.say("remind me in 10 minutes to stretch")
        self.assertEqual(self.db.one("select text from reminders")["text"], "stretch")
        self.assertIsNone(self.say("hello"))
        self.assertIn("daily", next(e for e in self.events if e["type"] == "error")["text"])

    def test_disabled_cloud_never_called(self):
        config.update(self.db, {"cloud_enabled": False})
        self.assertIsNone(self.say("hello"))
        self.assertFalse(any(p.startswith("/v1") for p, _ in self.fake.requests))


class Schedule(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = dbmod.DB(Path(self.tmp.name) / "j.db")
        self.ctx = agent.Context(self.db, Bus(self.db))

    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()

    def test_parse_when(self):
        now = dt.datetime(2026, 3, 1, 10, 0).timestamp()
        self.assertEqual(schedule.parse_when("in 10 minutes", now), now + 600)
        self.assertEqual(schedule.parse_when("in 2 hours", now), now + 7200)
        self.assertEqual(schedule.parse_when("2026-03-01T15:30", now), dt.datetime(2026, 3, 1, 15, 30).timestamp())
        self.assertEqual(schedule.parse_when("3pm", now), dt.datetime(2026, 3, 1, 15).timestamp())
        self.assertEqual(schedule.parse_when("9:00", now), dt.datetime(2026, 3, 2, 9).timestamp())  # past -> tomorrow
        self.assertEqual(schedule.parse_when("tomorrow 8am", now), dt.datetime(2026, 3, 2, 8).timestamp())
        self.assertEqual(schedule.parse_when("2026-03-01T15:00:00Z", now),
                         dt.datetime(2026, 3, 1, 15, tzinfo=dt.timezone.utc).timestamp())
        with self.assertRaises(ValueError):
            schedule.parse_when("someday", now)

    def test_repeating_reminders(self):
        base = dt.datetime(2026, 3, 6, 9).timestamp()  # Friday
        self.assertEqual(schedule.next_repeat(base, "weekdays"), dt.datetime(2026, 3, 9, 9).timestamp())
        self.assertEqual(schedule.next_repeat(dt.datetime(2026, 1, 31, 9).timestamp(), "monthly"),
                         dt.datetime(2026, 2, 28, 9).timestamp())
        r = schedule.add_reminder(self.db, "standup", time.time() - 5, "daily")
        sub = self.ctx.bus.subscribe()
        monitor.Monitor(self.ctx).tick()
        self.assertEqual(sub.get_nowait()["body"], "standup")
        due = self.db.one("select due, done from reminders where id=?", (r["id"],))
        self.assertEqual(due["done"], 0)
        self.assertAlmostEqual(due["due"], r["due"] + 86400, delta=3700)  # DST-safe

    def test_missed_reminder_after_downtime(self):
        schedule.add_reminder(self.db, "take pills", time.time() - 3 * 3600)
        sub = self.ctx.bus.subscribe()
        monitor.Monitor(self.ctx).tick()
        self.assertIn("Missed", sub.get_nowait()["title"])

    def test_event_alert_once(self):
        schedule.add_event(self.db, "Team sync", time.time() + 300, remind_before=10)
        sub = self.ctx.bus.subscribe()
        m = monitor.Monitor(self.ctx)
        m.tick(); m.tick()
        ev = sub.get_nowait()
        self.assertIn("Team sync in 5 minutes", ev["title"])
        self.assertTrue(sub.empty())

    def test_briefing_once_per_day_and_skipped_when_late(self):
        config.update(self.db, {"briefing_time": "08:00", "user_name": "Sam"})
        day = dt.datetime.now().replace(hour=8, minute=30, second=0, microsecond=0)
        sub = self.ctx.bus.subscribe()
        m = monitor.Monitor(self.ctx)
        with mock.patch.object(info, "weather", side_effect=info.Offline("no net")):
            m.briefing(day.timestamp()); m.briefing(day.timestamp() + 60)
        ev = sub.get_nowait()
        self.assertIn("Good morning, Sam", ev["body"])
        self.assertTrue(sub.empty())
        self.db.set("last_briefing", "")
        m.briefing(day.replace(hour=18).timestamp())
        self.assertTrue(sub.empty())

    def test_ics_import_with_recurrence(self):
        start = (dt.datetime.now() + dt.timedelta(days=1)).replace(hour=10, minute=0, second=0, microsecond=0)
        ics = "\r\n".join([
            "BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:weekly-1", "SUMMARY:Gym\\, legs",
            "DTSTART:" + start.strftime("%Y%m%dT%H%M%S"), "DTEND:" + (start + dt.timedelta(hours=1)).strftime("%Y%m%dT%H%M%S"),
            "RRULE:FREQ=WEEKLY;COUNT=3", "END:VEVENT",
            "BEGIN:VEVENT", "UID:once", "SUMMARY:Dinner", "LOCATION:Mom's place",
            "DTSTART:" + (start + dt.timedelta(days=2)).astimezone(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ"),
            " ", "END:VEVENT", "END:VCALENDAR"])
        n = schedule.sync_ics(self.db, "https://example/cal.ics", fetch=lambda u: ics)
        self.assertEqual(n, 4)
        gyms = self.db.q("select * from events where title='Gym, legs' order by start")
        self.assertEqual([round((g["start"] - start.timestamp()) / 86400) for g in gyms], [0, 7, 14])
        self.db.x("update events set notified=1 where title='Dinner'")
        schedule.sync_ics(self.db, "https://example/cal.ics", fetch=lambda u: ics)  # resync keeps flags
        self.assertEqual(self.db.one("select notified from events where title='Dinner'")["notified"], 1)
        self.assertEqual(self.db.one("select count(*) n from events")["n"], 4)


class Misc(unittest.TestCase):
    def test_think_filter_split_tags(self):
        f = llm.ThinkFilter()
        out = "".join(f.feed(p) for p in ["Hi <thi", "nk>secret plan</th", "ink> there", "<"]) + f.feed("b>")
        self.assertEqual(out, "Hi  there<b>")

    def test_offline_cache_fallback(self):
        url = "https://api.example/weather"
        info._cache[url] = (time.time() - 99999, {"temp": 3})
        with mock.patch("urllib.request.urlopen", side_effect=OSError("network down")):
            self.assertEqual(info.fetch(url), {"temp": 3})
            self.assertFalse(info.online["ok"])
            with self.assertRaises(info.Offline):
                info.fetch("https://api.example/other")

    def test_file_tools_confined_to_home(self):
        r = tools.run(None, "read_file", {"path": "/etc/passwd"})
        self.assertIn("home folder", r["error"])
        r = tools.run(None, "open_url", {"url": "file:///etc/passwd"})
        self.assertIn("http", r["error"])

    def test_system_status(self):
        s = info.system_status()
        self.assertIn("disk_free_gb", s)


class Phone(Base):
    def test_alerts_reach_phone_with_priority(self):
        config.update(self.db, {"ntfy_topic": "jarvis-test-topic", "ntfy_server": self.fake.url})
        self.ctx.bus.push("reminder", "Reminder", "call mom")
        for _ in range(100):
            sent = [r for p, r in self.fake.requests if p == "/"]
            if sent:
                break
            time.sleep(0.02)
        self.assertEqual(sent[0]["topic"], "jarvis-test-topic")
        self.assertEqual((sent[0]["message"], sent[0]["priority"]), ("call mom", 5))

    def test_no_topic_no_push_and_offline_reports_error(self):
        self.ctx.bus.push("reminder", "Reminder", "x")
        time.sleep(0.1)
        self.assertFalse([p for p, _ in self.fake.requests if p == "/"])
        config.update(self.db, {"ntfy_topic": "t", "ntfy_server": "http://127.0.0.1:%d" % free_port()})
        from jarvis.notify import phone
        self.assertIsNotNone(phone(self.db, "event", "a", "b", retries=1))


class Server(Base):
    def setUp(self):
        super().setUp()
        self.port = free_port()
        self.mon = monitor.Monitor(self.ctx)
        self.start()

    def start(self):
        self.app = server.App(self.ctx, self.mon)
        self.srv = server.make_server(self.app, self.port)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def stop(self):
        self.app.stopping = True
        self.srv.shutdown(); self.srv.server_close()

    def tearDown(self):
        self.stop()
        super().tearDown()

    def req(self, path, body=None, method=None, token=True, host=None):
        h = {"Content-Type": "application/json"}
        if token:
            h["X-Jarvis-Token"] = self.app.token
        if host:
            h["Host"] = host
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", headers=h, method=method,
                                   data=json.dumps(body).encode() if body is not None else None)
        try:
            with urllib.request.urlopen(r, timeout=10) as resp:
                return resp.status, resp.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()

    def test_security(self):
        code, html = self.req("/", token=False)
        self.assertEqual(code, 200)
        self.assertIn(self.app.token, html)
        self.assertEqual(self.req("/api/state", token=False)[0], 403)
        self.assertEqual(self.req("/api/state", host="evil.example:8765")[0], 403)
        self.assertEqual(self.req("/api/state", host="my-pc.tail1234.ts.net")[0], 200)  # Tailscale phone access
        self.assertEqual(self.req("/api/state", host="my-pc.tail1234.ts.net", token=False)[0], 403)
        self.assertIn("manifest+json", urllib.request.urlopen(
            f"http://127.0.0.1:{self.port}/static/manifest.webmanifest").headers["Content-Type"])
        self.assertEqual(self.req("/static/../server.py", token=False)[0], 404)
        self.assertEqual(self.req("/api/state")[0], 200)

    def test_chat_stream_and_state(self):
        code, body = self.req("/api/chat", {"message": "remind me in 30 minutes to stretch"})
        events = [json.loads(l[6:]) for l in body.split("\n\n") if l.startswith("data: ")]
        types = [e["type"] for e in events]
        self.assertEqual(types[0], "start")
        self.assertIn("tool", types)
        self.assertEqual(types[-1], "done")
        st = json.loads(self.req("/api/state")[1])
        self.assertEqual(st["agenda"]["reminders"][0]["text"], "stretch")
        self.assertTrue(st["status"]["local"]["running"])
        self.assertEqual(st["status"]["local"]["model"], "qwen2.5:7b")
        self.assertEqual(st["status"]["local"]["embeddings"], "nomic-embed-text:latest")

    def test_settings_masking_and_validation(self):
        self.req("/api/settings", {"cloud_api_key": "sk-secret", "location": "Toronto"})
        s = json.loads(self.req("/api/settings")[1])
        self.assertNotIn("sk-secret", json.dumps(s))
        self.req("/api/settings", s)  # sending the masked value back keeps the key
        self.assertEqual(config.get(self.db, "cloud_api_key"), "sk-secret")
        self.assertEqual(self.req("/api/settings", {"nope": 1})[0], 400)

    def test_memory_and_agenda_crud(self):
        mid = json.loads(self.req("/api/memories", {"text": "I like jazz"})[1])["id"]
        self.assertIn("jazz", self.req("/api/memories?q=jazz")[1])
        self.assertTrue(json.loads(self.req(f"/api/memories/{mid}", method="DELETE")[1])["deleted"])
        start = (dt.datetime.now() + dt.timedelta(hours=3)).strftime("%Y-%m-%dT%H:%M")
        eid = json.loads(self.req("/api/events", {"title": "Call", "start": start})[1])["id"]
        self.assertIn("Call", self.req("/api/agenda")[1])
        self.req(f"/api/events/{eid}", method="DELETE")
        self.assertNotIn("Call", self.req("/api/agenda")[1])
        self.assertEqual(self.req("/api/reminders", {"text": "x", "when": "whenever"})[0], 400)

    def test_notification_stream(self):
        r = urllib.request.urlopen(f"http://127.0.0.1:{self.port}/api/stream?token={self.app.token}", timeout=10)
        self.assertIn(b"hello", r.readline()); r.readline()
        self.ctx.bus.push("reminder", "Reminder", "drink water")
        line = r.readline()
        self.assertIn("drink water", json.loads(line[6:])["body"])
        r.close()

    def test_restart_keeps_everything(self):
        self.req("/api/chat", {"message": "hello"})
        token = self.app.token
        self.stop()
        self.start()
        self.assertEqual(self.app.token, token)
        st = json.loads(self.req("/api/state")[1])
        msgs = json.loads(self.req(f"/api/conversations/{st['conversation']}")[1])["messages"]
        self.assertEqual(msgs[-1]["content"], "At your service.")


if __name__ == "__main__":
    unittest.main()
