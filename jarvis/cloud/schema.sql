create table if not exists users(id integer primary key, key text unique not null, settings text not null default '{}',
  last_briefing text default '', next_checkin real default 0, created real);
create table if not exists conversations(id integer primary key, user_id integer, title text, created real, updated real);
create table if not exists messages(id integer primary key, user_id integer, conv_id integer, role text, content text, ts real);
create virtual table if not exists messages_fts using fts5(content, content='messages', content_rowid='id', tokenize='porter unicode61');
create trigger if not exists messages_ai after insert on messages begin
  insert into messages_fts(rowid, content) values (new.id, new.content); end;
create trigger if not exists messages_ad after delete on messages begin
  insert into messages_fts(messages_fts, rowid, content) values('delete', old.id, old.content); end;
create table if not exists memories(id integer primary key, user_id integer, text text, source text, created real,
  updated real, uses integer default 0, embedding text);
create virtual table if not exists memories_fts using fts5(text, content='memories', content_rowid='id', tokenize='porter unicode61');
create trigger if not exists memories_ai after insert on memories begin
  insert into memories_fts(rowid, text) values (new.id, new.text); end;
create trigger if not exists memories_ad after delete on memories begin
  insert into memories_fts(memories_fts, rowid, text) values('delete', old.id, old.text); end;
create trigger if not exists memories_au after update of text on memories begin
  insert into memories_fts(memories_fts, rowid, text) values('delete', old.id, old.text);
  insert into memories_fts(rowid, text) values (new.id, new.text); end;
create table if not exists events(id integer primary key, user_id integer, title text, start real, end real,
  location text default '', remind_before integer default 10, notified integer default 0);
create table if not exists reminders(id integer primary key, user_id integer, text text, due real, repeat text default '',
  done integer default 0, created real);
create table if not exists notifications(id integer primary key, user_id integer, ts real, kind text, title text,
  body text, read integer default 0);
create table if not exists usage(day text primary key, neurons real default 0);
create index if not exists idx_conv_user on conversations(user_id, updated);
create index if not exists idx_msg_conv on messages(conv_id, id);
create index if not exists idx_mem_user on memories(user_id);
create index if not exists idx_ev on events(user_id, start);
create index if not exists idx_ev_alert on events(notified, start);
create index if not exists idx_rem on reminders(done, due);
create index if not exists idx_notif on notifications(user_id, id);
create table if not exists meta(k text primary key, v text);
