"""Start JARVIS against the Ollama test double for browser tests: python tests/ui_server.py PORT"""
import os, sys, tempfile, threading, time
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]
from fake_ollama import Fake
from jarvis import agent, config, db as dbmod, monitor, notify, server

fake = Fake()
db = dbmod.DB(Path(tempfile.mkdtemp()) / "j.db")
config.update(db, {"ollama_url": fake.url, "user_name": "Hassan", "location": "", "wake_word": True,
                    "ntfy_server": fake.url})
ctx = agent.Context(db, notify.Bus(db))
mon = monitor.Monitor(ctx, interval=1)
app = server.App(ctx, mon)
srv = server.make_server(app, int(sys.argv[1]))
mon.start()
print("READY", flush=True)
srv.serve_forever()
