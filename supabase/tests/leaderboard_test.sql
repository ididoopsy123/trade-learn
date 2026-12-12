\set ON_ERROR_STOP 1
-- fresh state
truncate public.lb_attempts, public.lb_players; delete from auth.users;
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a','a@example.com'),('00000000-0000-0000-0000-00000000000b','b@example.com'),
 ('00000000-0000-0000-0000-00000000000c','c@example.com'),('00000000-0000-0000-0000-00000000000d','d@example.com');
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', coalesce(u,''), false); $$;
select set_config('lb.q', ((public.lb_bars(public.lb_week()))[120])::text, false);
create temp table out(name text, ok boolean, detail text);
grant all on out to anon, authenticated;

-- 1 empty board (anon)
set role anon; select pg_temp.as_user(null);
insert into out select 'empty board', (b->>'total')::int = 0 and jsonb_array_length(b->'rows') = 0, b::text from (select public.lb_board() b) x;
-- anon cannot read tables directly, cannot submit
do $$ begin perform 1 from public.lb_attempts; insert into out values ('anon table read blocked', false, 'read worked'); exception when insufficient_privilege then insert into out values ('anon table read blocked', true, ''); end $$;
do $$ begin perform public.lb_submit(public.lb_week(), 10); insert into out values ('anon submit blocked', false, ''); exception when insufficient_privilege then insert into out values ('anon submit blocked', true, ''); end $$;
reset role;

-- 2 user A submits; duplicate returns same, stored once
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin perform 1 from public.lb_attempts; insert into out values ('authed table read blocked', false, ''); exception when insufficient_privilege then insert into out values ('authed table read blocked', true, ''); end $$;
do $$ declare q int := current_setting('lb.q')::int; r1 jsonb; r2 jsonb; begin
  r1 := public.lb_submit(public.lb_week(), 100, q - 102, q + 200, null);
  r2 := public.lb_submit(public.lb_week(), 1, null, null, 3);       -- second, different decisions
  insert into out values ('first submit scored', (r1->>'duplicate')::boolean = false and (r1->>'points')::int > 0, r1::text);
  insert into out values ('duplicate returns first result', (r2->>'duplicate')::boolean and r2->>'points' = r1->>'points' and (r2->>'qty')::int = 100, r2::text);
  insert into out values ('not opted in: no rank', (r1->>'ranked')::boolean = false, '');
end $$;
-- client cannot pick the week (week_over) nor send bad decisions
do $$ begin perform public.lb_submit('2020-W01', 10); insert into out values ('stale week rejected', false, ''); exception when others then insert into out values ('stale week rejected', sqlerrm = 'week_over', sqlerrm); end $$;
-- opt in needs alias; invalid alias; email-like alias
do $$ begin perform public.lb_set_player(true, null); insert into out values ('alias required', false, ''); exception when others then insert into out values ('alias required', sqlerrm='alias_required', sqlerrm); end $$;
do $$ begin perform public.lb_set_player(true, 'me@mail.com'); insert into out values ('email alias rejected', false, ''); exception when others then insert into out values ('email alias rejected', sqlerrm='alias_invalid', sqlerrm); end $$;
insert into out select 'after attempt: full chart (54 bars)', jsonb_array_length(m->'bars') = 216, '' from (select public.lb_me() m) y;
insert into out select 'opt in', (m->>'opt_in')::boolean and (m->>'ranked')::boolean and (m->>'rank')::int = 1 and m->'to_next' = 'null'::jsonb, m::text from (select public.lb_set_player(true, 'Ace_1') m) x;

-- 3 user B: same decisions -> tie; alias taken check (case-insensitive)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin perform public.lb_set_player(true, 'ace_1'); insert into out values ('alias taken', false, ''); exception when others then insert into out values ('alias taken', sqlerrm='alias_taken', sqlerrm); end $$;
select public.lb_set_player(true, 'bee');
do $$ declare q int := current_setting('lb.q')::int; r jsonb; begin
  r := public.lb_submit(public.lb_week(), 100, q - 102, q + 200, null);
  insert into out values ('tie shares rank 1', (r->>'rank')::int = 1 and (r->>'total')::int = 2, r::text);
end $$;
-- 4 user C: lower score -> rank 3, to_next = gap+1
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.lb_set_player(true, 'cee');
do $$ declare r jsonb; top int; begin
  r := public.lb_submit(public.lb_week(), 1, null, null, null);
  select (x->>'points')::int into top from jsonb_array_elements(public.lb_board()->'rows') x limit 1;
  insert into out values ('lower score ranks after tie (rank 3)', (r->>'rank')::int = 3, r::text);
  insert into out values ('points to next spot', (r->>'to_next')::int = top - (r->>'points')::int + 1, r::text);
end $$;
-- 5 board shape: only alias/points/grade/rank/me; no ids/emails; tie order earlier first
insert into out select 'board has no private fields', b::text !~ '@|example|0000-0000' and (select bool_and((select array_agg(k order by k) from jsonb_object_keys(x) k) = array['alias','grade','me','points','rank']) from jsonb_array_elements(b->'rows') x), b::text from (select public.lb_board() b) y;
insert into out select 'tie ranks equal, then 3', (select array_agg((x->>'rank')::int) from jsonb_array_elements(b->'rows') x) = array[1,1,3], b::text from (select public.lb_board() b) y;
insert into out select 'me flag marks only caller', (select array_agg((x->>'me')::boolean) from jsonb_array_elements(b->'rows') x) = array[false,false,true], b::text from (select public.lb_board() b) y;
-- 6 opt out: B disappears, C moves to rank 2; opt back in restores
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.lb_set_player(false);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into out select 'opt out hides player', (b->>'total')::int = 2 and b::text !~ 'bee', b::text from (select public.lb_board() b) y;
insert into out select 'rank updates after opt out', (m->>'rank')::int = 2, m::text from (select public.lb_me() m) y;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into out select 'opt back in keeps alias', m->>'alias' = 'bee' and (m->>'rank')::int = 1, m::text from (select public.lb_set_player(true) m) y;
-- 7 D signed in, never played: me has no attempt; anon board shows me=false
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into out select 'before attempt: history only (30 bars)', jsonb_array_length(m->'bars') = 120 and (m->>'ends_at')::bigint > extract(epoch from now()), m::text from (select public.lb_me() m) y;
insert into out select 'no attempt yet', m->'attempt' = 'null'::jsonb and (m->>'ranked')::boolean = false, m::text from (select public.lb_me() m) y;
reset role;

-- 8 weekly reset: move all attempts to last week; this week's board is empty and A can submit again
update public.lb_attempts set week = to_char((now() - interval '7 days') at time zone 'utc', 'IYYY-"W"IW');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into out select 'new week: empty board', (b->>'total')::int = 0, b::text from (select public.lb_board() b) y;
insert into out select 'last week still readable', (b->>'total')::int = 3, b::text from (select public.lb_board(to_char((now() - interval '7 days') at time zone 'utc', 'IYYY-"W"IW')) b) y;
insert into out select 'new week: new chart, history only', jsonb_array_length(m->'bars') = 120 and m->'attempt' = 'null'::jsonb, '' from (select public.lb_me() m) y;
insert into out select 'new week: new attempt allowed', (r->>'duplicate')::boolean = false, r::text from (select public.lb_submit(public.lb_week(), 5) r) y;
-- tampering: client cannot call the scorer or write rows
do $$ begin perform public.lb_score(array[1,2,3,4],1,null,null,null); insert into out values ('lb_score not callable by users', false, ''); exception when insufficient_privilege then insert into out values ('lb_score not callable by users', true, ''); end $$;
do $$ begin perform public.lb_bars(public.lb_week()); insert into out values ('lb_bars (full chart) not callable', false, ''); exception when insufficient_privilege then insert into out values ('lb_bars (full chart) not callable', true, ''); end $$;
do $$ begin perform 1 from public.lb_config; insert into out values ('secret salt unreadable', false, ''); exception when insufficient_privilege then insert into out values ('secret salt unreadable', true, ''); end $$;
do $$ begin insert into public.lb_attempts(user_id,week,qty,points,score,grade,pnl_cents,result) values (auth.uid(),'2026-W01',1,99999,100,'A',0,'{}'); insert into out values ('direct insert blocked', false, ''); exception when insufficient_privilege then insert into out values ('direct insert blocked', true, ''); end $$;
reset role;
select (case when ok then 'PASS' else 'FAIL' end) || '  ' || name || case when ok then '' else '  ' || left(detail, 300) end from out;
