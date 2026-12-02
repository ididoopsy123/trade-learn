-- TRADE MASTERY: owner metrics. Paste into Supabase -> SQL Editor -> Run.
-- Uses only data the app already stores (accounts, Pro status, synced progress). Counts only, no personal details.

-- 1) Funnel: sign-ups -> started learning -> finished Start Here -> Pro
select
  (select count(*) from auth.users)                                                   as signups,
  (select count(*) from auth.users where email_confirmed_at is not null)              as confirmed,
  (select count(*) from public.saves s where exists (
     select 1 from jsonb_each(s.data->'lessons') l where (l.value->>'done')::boolean)) as completed_1_lesson,
  (select count(*) from public.saves s where (
     select count(*) from jsonb_each(s.data->'lessons') l
     where l.key like '0-%' and (l.value->>'done')::boolean) >= 5)                    as finished_start_here,
  (select count(*) from public.saves s where jsonb_array_length(coalesce(s.data->'trades','[]'::jsonb)) > 0) as made_a_trade,
  (select count(*) from public.profiles where is_pro)                                 as pro_buyers;

-- 2) Sign-ups and Pro purchases per week
select date_trunc('week', u.created_at)::date as week,
       count(*) as signups,
       count(*) filter (where p.is_pro) as became_pro
from auth.users u left join public.profiles p on p.id = u.id
group by 1 order by 1 desc;

-- 3) Who is coming back: accounts whose progress synced in the last 7 days
select count(*) as active_last_7_days from public.saves where updated_at > now() - interval '7 days';
