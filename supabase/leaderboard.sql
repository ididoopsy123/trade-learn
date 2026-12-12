-- TRADE MASTERY — weekly challenge + leaderboard.
-- Paste this whole file into Supabase → SQL Editor → New query → Run (after schema.sql). Safe to run more than once.
--
-- How it works
-- • Everyone gets the same practice scenario each ISO week (Monday 00:00 UTC): the same stock chart,
--   $10,000 simulated balance, long only, no fees, 2-cent half spread. The chart is drawn from the week and a secret
--   kept in lb_config, so the database needs no weekly job (a new week means a new scenario and an empty board) and
--   the bars a player hasn't seen can't be read from the site's code. They are sent only after the ranked attempt.
-- • The app sends only the player's DECISIONS (shares, stop, target, optional bar to close by hand).
--   The server replays the week's chart and computes the score itself, so nobody can submit their own total.
-- • One scored attempt per account per week (primary key). Practice retries happen in the browser and are never sent.
-- • The public board lists a player only when they opted in AND chose a public alias; it shows that alias, grade
--   and points, nothing else. No fallback to email, name or user id exists anywhere. Opting out or deleting the
--   alias (lb_clear_player) removes the entry at once. Players who never join still compete and see their own
--   score and standing privately (lb_me).
--
-- Score (mirrors TM.Review.analyze in js/core/trading.js and TM.Challenge.grade in js/core/challenge.js):
--   points = decision grade (0–100) × 10  +  sizing bonus (0–50, best at exactly 1% risk)  +  10 per plan step followed (0–50)
-- All prices are integer cents so the browser and the server agree exactly.

-- 1) Tables. No direct access from the app: only the functions below read or write them.
create table if not exists public.lb_players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  alias text not null check (alias ~ '^[A-Za-z0-9_.-]{3,20}$'),
  opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);
create unique index if not exists lb_players_alias_ci on public.lb_players (lower(alias));

create table if not exists public.lb_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  week text not null check (week ~ '^\d{4}-W\d{2}$'),
  qty int not null,
  stop int,
  target int,
  exit_bar int,
  points int not null,
  score int not null,
  grade text not null,
  pnl_cents int not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, week)
);
create index if not exists lb_attempts_week_points on public.lb_attempts (week, points desc);

alter table public.lb_players enable row level security;
alter table public.lb_attempts enable row level security;
revoke all on public.lb_players, public.lb_attempts from anon, authenticated;
grant all on public.lb_players, public.lb_attempts to service_role;

-- 2) The week and its scenario.
create or replace function public.lb_week() returns text
language sql stable as $$ select to_char(now() at time zone 'utc', 'IYYY-"W"IW') $$;

-- A random secret, made once. The week's chart is drawn from it, so the bars a player hasn't seen yet
-- can't be worked out from the site's code or from the history bars.
create table if not exists public.lb_config (k text primary key, v text not null);
alter table public.lb_config enable row level security;
revoke all on public.lb_config from anon, authenticated;
insert into public.lb_config (k, v) values ('salt', md5(random()::text || clock_timestamp()::text) || md5(random()::text))
on conflict (k) do nothing;

-- 54 daily bars as a flat int[] of [open, high, low, close] in cents: 30 bars of history, then 24 bars the trade plays through.
create or replace function public.lb_bars(p_week text) returns int[]
language plpgsql stable security definer set search_path = public as $$
declare
  salt text := (select v from lb_config where k = 'salt');
  k int := 0;
  v int; c int; df int; o int; h int; l int; drift int;
  out int[] := '{}';
begin
  -- rnd(): next 31-bit number from md5(salt, week, counter)
  v := 20 + (('x' || substr(md5(salt || p_week || k), 1, 8))::bit(32)::bigint % 31)::int; k := k + 1;
  c := 4000 + (('x' || substr(md5(salt || p_week || k), 1, 8))::bit(32)::bigint % 6001)::int; k := k + 1;
  df := case (('x' || substr(md5(salt || p_week || k), 1, 8))::bit(32)::bigint % 3) when 0 then -(v / 6) when 1 then v / 8 else v / 4 end; k := k + 1;
  for i in 0..53 loop
    drift := case when i < 30 then v / 5 else df end;
    o := c;
    c := greatest(100, o + (((('x' || substr(md5(salt || p_week || k), 1, 8))::bit(32)::bigint % 2001) * v) / 1000)::int - v + drift); k := k + 1;
    h := greatest(o, c) + ((('x' || substr(md5(salt || p_week || k), 1, 8))::bit(32)::bigint % (v + 1)) / 2)::int; k := k + 1;
    l := greatest(50, least(o, c) - ((('x' || substr(md5(salt || p_week || k), 1, 8))::bit(32)::bigint % (v + 1)) / 2)::int); k := k + 1;
    out := out || array[o, h, l, c];
  end loop;
  return out;
end;
$$;

-- 3) Replay + score. Pure: same inputs, same result. Raises 'invalid_*' for decisions the rules don't allow.
create or replace function public.lb_score(b int[], p_qty int, p_stop int, p_target int, p_exit_bar int) returns jsonb
language plpgsql immutable as $$
declare
  bal constant bigint := 1000000; -- $10,000 in cents
  half constant int := 2;          -- half the bid/ask spread, cents
  hist constant int := 30;
  fwd constant int := 24;
  e int; bid int; ex int; reason text := 'session-end'; at int := fwd - 1;
  risk bigint; pnl bigint; mfe bigint := 0;
  score int := 70; lines jsonb := '[]';
  sizing int := 0; plan int := 0; d bigint;
  bo int; bh int; bl int; bc int;
begin
  bid := b[(hist - 1) * 4 + 4] - half;
  e := b[(hist - 1) * 4 + 4] + half; -- buyers pay the ask
  if p_qty is null or p_qty < 1 or p_qty::bigint * e > bal then raise exception 'invalid_qty'; end if;
  if p_stop is not null and (p_stop < 1 or p_stop >= bid) then raise exception 'invalid_stop'; end if;
  if p_target is not null and p_target <= e then raise exception 'invalid_target'; end if;
  if p_exit_bar is not null and (p_exit_bar < 0 or p_exit_bar >= fwd) then raise exception 'invalid_exit_bar'; end if;

  for i in 0..fwd - 1 loop
    bo := b[(hist + i) * 4 + 1]; bh := b[(hist + i) * 4 + 2]; bl := b[(hist + i) * 4 + 3]; bc := b[(hist + i) * 4 + 4];
    mfe := greatest(mfe, (bh - e)::bigint * p_qty);
    if p_stop is not null and bl <= p_stop then ex := p_stop; reason := 'stop'; at := i; exit; end if;
    if p_target is not null and bh >= p_target then ex := p_target; reason := 'target'; at := i; exit; end if;
    if p_exit_bar = i then ex := bc - half; reason := 'manual'; at := i; exit; end if;
  end loop;
  if ex is null then ex := b[(hist + fwd - 1) * 4 + 4] - half; end if;
  pnl := (ex - e)::bigint * p_qty;
  risk := case when p_stop is null then null else (e - p_stop)::bigint * p_qty end;

  -- risk (riskPct = risk / bal × 100)
  if risk is null then score := score - 30; lines := lines || jsonb_build_object('c', 'nostop', 'p', -30);
  elsif risk * 10000 <= 105 * bal then score := score + 10; lines := lines || jsonb_build_object('c', 'risk1', 'p', 10);
  elsif risk * 10000 <= 205 * bal then score := score + 5; lines := lines || jsonb_build_object('c', 'risk2', 'p', 5);
  elsif risk * 100 <= 5 * bal then score := score - 15; lines := lines || jsonb_build_object('c', 'risk5', 'p', -15);
  else score := score - 28; lines := lines || jsonb_build_object('c', 'riskx', 'p', -28);
  end if;
  -- reward:risk
  if risk is not null and p_target is not null then
    if (p_target - e) >= 2 * (e - p_stop) then score := score + 6; lines := lines || jsonb_build_object('c', 'rr2', 'p', 6);
    elsif 10 * (p_target - e) >= 12 * (e - p_stop) then lines := lines || jsonb_build_object('c', 'rrok', 'p', 0);
    else score := score - 8; lines := lines || jsonb_build_object('c', 'rrlow', 'p', -8);
    end if;
  elsif risk is not null then lines := lines || jsonb_build_object('c', 'notarget', 'p', 0);
  end if;
  -- exit
  if reason = 'target' then score := score + 6; lines := lines || jsonb_build_object('c', 'xtarget', 'p', 6);
  elsif reason = 'stop' then
    if risk * 10000 <= 205 * bal then score := score + 4; lines := lines || jsonb_build_object('c', 'xstop', 'p', 4);
    else lines := lines || jsonb_build_object('c', 'xstop0', 'p', 0); end if;
  elsif reason = 'manual' then
    if pnl < 0 and risk is not null and pnl * 100 < -115 * risk then score := score - 10; lines := lines || jsonb_build_object('c', 'xbigloss', 'p', -10);
    elsif pnl > 0 and risk is not null and mfe > 2 * risk and pnl * 10 < 8 * risk then lines := lines || jsonb_build_object('c', 'xgaveback', 'p', 0);
    elsif pnl > 0 then score := score + 2; lines := lines || jsonb_build_object('c', 'xprofit', 'p', 2);
    else lines := lines || jsonb_build_object('c', 'xmanual', 'p', 0);
    end if;
  else lines := lines || jsonb_build_object('c', 'xend', 'p', 0);
  end if;
  score := greatest(0, least(100, score));

  -- sizing bonus: 50 at exactly 1% risk, one point less per $2 away, only when risk is 2% or less
  if risk is not null and risk * 10000 <= 205 * bal then
    d := abs(risk - bal / 100);
    sizing := greatest(0, 50 - (d / 200)::int);
  end if;
  -- plan steps (the review's checklist): stop, sized ≤2%, target, stop kept (no moves in the challenge), exit by plan
  plan := (case when p_stop is not null then 1 else 0 end)
        + (case when risk is not null and risk * 10000 <= 205 * bal then 1 else 0 end)
        + (case when risk is not null and p_target is not null then 1 else 0 end)
        + 1
        + (case when reason <> 'manual' then 1 else 0 end);

  return jsonb_build_object(
    'score', score,
    'grade', case when score >= 90 then 'A' when score >= 78 then 'B' when score >= 62 then 'C' when score >= 45 then 'D' else 'F' end,
    'points', score * 10 + sizing + plan * 10,
    'sizing', sizing, 'plan', plan, 'lines', lines,
    'entry', e, 'exit', ex, 'reason', reason, 'at', at, 'pnl', pnl, 'risk', risk, 'mfe', mfe);
end;
$$;

-- 4) Standing of one player in one week (only among opted-in players). Internal helper.
create or replace function public.lb_standing(p_uid uuid, p_week text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  mine int; opted boolean; nxt int; total int;
begin
  select a.points into mine from lb_attempts a where a.user_id = p_uid and a.week = p_week;
  select coalesce(p.opt_in, false) into opted from lb_players p where p.user_id = p_uid;
  select count(*) into total from lb_attempts a join lb_players p on p.user_id = a.user_id where a.week = p_week and p.opt_in;
  if mine is null or not coalesce(opted, false) then
    return jsonb_build_object('ranked', false, 'total', total);
  end if;
  select min(a.points) into nxt from lb_attempts a join lb_players p on p.user_id = a.user_id
    where a.week = p_week and p.opt_in and a.points > mine;
  return jsonb_build_object(
    'ranked', true, 'total', total,
    'rank', 1 + (select count(*) from lb_attempts a join lb_players p on p.user_id = a.user_id where a.week = p_week and p.opt_in and a.points > mine),
    'to_next', case when nxt is null then null else nxt - mine + 1 end);
end;
$$;

-- 5) What the app calls.
-- Submit this week's one scored attempt. A second call returns the first result with duplicate = true.
-- The reply includes the full chart so the app can replay the 24 days.
create or replace function public.lb_submit(p_week text, p_qty int, p_stop int default null, p_target int default null, p_exit_bar int default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  wk text := lb_week();
  res jsonb; prev jsonb; n int;
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  if p_week is distinct from wk then raise exception 'week_over'; end if;
  select a.result into prev from lb_attempts a where a.user_id = uid and a.week = wk;
  if prev is not null then return prev || jsonb_build_object('duplicate', true, 'week', wk, 'bars', to_jsonb(lb_bars(wk))) || lb_standing(uid, wk); end if;
  res := lb_score(lb_bars(wk), p_qty, p_stop, p_target, p_exit_bar);
  insert into lb_attempts (user_id, week, qty, stop, target, exit_bar, points, score, grade, pnl_cents, result)
  values (uid, wk, p_qty, p_stop, p_target, p_exit_bar, (res ->> 'points')::int, (res ->> 'score')::int, res ->> 'grade', (res ->> 'pnl')::int,
          res || jsonb_build_object('qty', p_qty, 'stop', p_stop, 'target', p_target, 'exit_bar', p_exit_bar))
  on conflict (user_id, week) do nothing;
  get diagnostics n = row_count;
  if n = 0 then -- lost a race with a parallel submit: return the stored one
    select a.result into prev from lb_attempts a where a.user_id = uid and a.week = wk;
    return prev || jsonb_build_object('duplicate', true, 'week', wk, 'bars', to_jsonb(lb_bars(wk))) || lb_standing(uid, wk);
  end if;
  select a.result into res from lb_attempts a where a.user_id = uid and a.week = wk;
  return res || jsonb_build_object('duplicate', false, 'week', wk, 'bars', to_jsonb(lb_bars(wk))) || lb_standing(uid, wk);
end;
$$;

-- The public board: rank (ties share a rank), alias, points, grade. Never emails, names or ids.
create or replace function public.lb_board(p_week text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  wk text := coalesce(p_week, lb_week());
  uid uuid := auth.uid();
begin
  return jsonb_build_object(
    'week', wk,
    'now_week', lb_week(),
    'total', (select count(*) from lb_attempts a join lb_players p on p.user_id = a.user_id where a.week = wk and p.opt_in),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object('rank', r.rank, 'alias', r.alias, 'points', r.points, 'grade', r.grade, 'me', r.me) order by r.points desc, r.created_at)
      from (
        select rank() over (order by a.points desc) as rank, p.alias, a.points, a.grade, a.created_at, (a.user_id = uid) as me
        from lb_attempts a join lb_players p on p.user_id = a.user_id
        where a.week = wk and p.opt_in
        order by a.points desc, a.created_at
        limit 100
      ) r), '[]'::jsonb));
end;
$$;

-- The signed-in player's settings, this week's scored attempt (if any) and standing.
create or replace function public.lb_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  wk text := lb_week();
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  return jsonb_build_object(
    'week', wk,
    'alias', (select alias from lb_players where user_id = uid),
    'opt_in', coalesce((select opt_in from lb_players where user_id = uid), false),
    'attempt', (select result from lb_attempts where user_id = uid and week = wk),
    'ends_at', extract(epoch from date_trunc('week', now() at time zone 'utc') + interval '7 days')::bigint,
    -- history for everyone; the 24 bars the trade plays through only once the ranked attempt is in
    'bars', case when exists (select 1 from lb_attempts where user_id = uid and week = wk) then to_jsonb(lb_bars(wk)) else to_jsonb((lb_bars(wk))[1:120]) end
  ) || lb_standing(uid, wk);
end;
$$;

-- Opt in or out, and set the alias shown on the board.
create or replace function public.lb_set_player(p_opt_in boolean, p_alias text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  a text := nullif(btrim(p_alias), '');
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  if a is null then select alias into a from lb_players where user_id = uid; end if;
  if a is null then
    if p_opt_in then raise exception 'alias_required'; end if;
    return lb_me();
  end if;
  if a !~ '^[A-Za-z0-9_.-]{3,20}$' then raise exception 'alias_invalid'; end if;
  if exists (select 1 from lb_players where lower(alias) = lower(a) and user_id <> uid) then raise exception 'alias_taken'; end if;
  insert into lb_players (user_id, alias, opt_in, updated_at) values (uid, a, coalesce(p_opt_in, false), now())
  on conflict (user_id) do update set alias = excluded.alias, opt_in = excluded.opt_in, updated_at = now();
  return lb_me();
end;
$$;

-- Make the public name private: delete it. The player drops off the board at once; their score stays private.
create or replace function public.lb_clear_player() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  delete from lb_players where user_id = uid;
  return lb_me();
end;
$$;

revoke all on function public.lb_bars(text), public.lb_score(int[], int, int, int, int), public.lb_standing(uuid, text) from public, anon, authenticated;
revoke all on function public.lb_submit(text, int, int, int, int), public.lb_board(text), public.lb_me(), public.lb_set_player(boolean, text), public.lb_clear_player() from public;
grant execute on function public.lb_week() to anon, authenticated;
grant execute on function public.lb_board(text) to anon, authenticated;
grant execute on function public.lb_submit(text, int, int, int, int), public.lb_me(), public.lb_set_player(boolean, text), public.lb_clear_player() to authenticated;
