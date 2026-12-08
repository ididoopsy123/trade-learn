"""SQLite storage. One shared connection guarded by a lock; WAL so readers don't block."""
import json, os, sqlite3, threading, time
from pathlib import Path

HOME = Path(os.environ.get("JARVIS_HOME", Path.home() / ".jarvis"))

SCHEMA = """
create table if not exists settings(key text primary key, value text);
create table if not exists conversations(id integer primary key, title text, created real, updated real);
create table if not exists messages(id integer primary key, conv_id integer, role text, content text, ts real);
create virtual table if not exists messages_fts using fts5(content, content='messages', content_rowid='id', tokenize='porter unicode61');
create trigger if not exists messages_ai after insert on messages begin
  insert into messages_fts(rowid, content) values (new.id, new.content); end;
create trigger if not exists messages_ad after delete on messages begin
  insert into messages_fts(messages_fts, rowid, content) values('delete', old.id, old.content); end;
create table if not exists memories(id integer primary key, text text, kind text, created real, updated real,
  last_used real, uses integer default 0, embedding text, source text);
create virtual table if not exists memories_fts using fts5(text, content='memories', content_rowid='id', tokenize='porter unicode61');
create trigger if not exists memories_ai after insert on memories begin
  insert into memories_fts(rowid, text) values (new.id, new.text); end;
create trigger if not exists memories_ad after delete on memories begin
  insert into memories_fts(memories_fts, rowid, text) values('delete', old.id, old.text); end;
create trigger if not exists memories_au after update of text on memories begin
  insert into memories_fts(memories_fts, rowid, text) values('delete', old.id, old.text);
  insert into memories_fts(rowid, text) values (new.id, new.text); end;
create table if not exists events(id integer primary key, title text, start real, end real, location text,
  notes text, remind_before integer, notified integer default 0, source text default 'local', uid text unique);
create table if not exists reminders(id integer primary key, text text, due real, repeat text default '',
  done integer default 0, created real);
create table if not exists notifications(id integer primary key, ts real, kind text, title text, body text,
  read integer default 0);
create table if not exists usage(id integer primary key, ts real, provider text, model text,
  tokens_in integer, tokens_out integer, cost real);
create index if not exists idx_msg_conv on messages(conv_id, id);
create index if not exists idx_ev_start on events(start);
create index if not exists idx_rem_due on reminders(done, due);
"""


class DB:
    def __init__(self, path=None):
        self.path = Path(path or HOME / "jarvis.db")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        new = not self.path.exists()
        self.lock = threading.RLock()
        self.conn = sqlite3.connect(self.path, check_same_thread=False, timeout=30)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("pragma journal_mode=wal")
        self.conn.executescript(SCHEMA)
        if new:
            try:
                os.chmod(self.path, 0o600)  # holds personal data and maybe an API key
            except OSError:
                pass

    def q(self, sql, args=()):
        with self.lock:
            return [dict(r) for r in self.conn.execute(sql, args).fetchall()]

    def one(self, sql, args=()):
        rows = self.q(sql, args)
        return rows[0] if rows else None

    def x(self, sql, args=()):
        with self.lock:
            cur = self.conn.execute(sql, args)
            self.conn.commit()
            return cur.lastrowid

    def close(self):
        with self.lock:
            self.conn.close()

    # settings ------------------------------------------------------------
    def get(self, key, default=None):
        r = self.one("select value from settings where key=?", (key,))
        return json.loads(r["value"]) if r else default

    def set(self, key, value):
        self.x("insert into settings(key,value) values(?,?) on conflict(key) do update set value=excluded.value",
               (key, json.dumps(value)))


def now():
    return time.time()
