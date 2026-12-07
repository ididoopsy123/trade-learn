-- TRADE MASTERY: owner metrics. Paste into Supabase -> SQL Editor -> Run.
-- Uses only data the app already stores (accounts, Pro status, synced progress). Counts only, no personal details.
-- SALES: Stripe is the source of truth (Dashboard -> Payments). Pro below includes accounts given Pro by hand
-- and one setup-test order, so it is NOT a sales count. Test sign-ups use a "+tmtest" email alias and are excluded.

-- 1) Funnel: sign-ups -> started learning -> finished Start Here -> Pro
select
  (select count(*) from auth.users where email not like '%+tmtest%')                  as signups,
  (select count(*) from auth.users where email_confirmed_at is not null and email not like '%+tmtest%') as confirmed,
  (select count(*) from public.saves s where exists (
     select 1 from jsonb_each(s.data->'lessons') l where (l.value->>'done')::boolean)) as completed_1_lesson,
  (select count(*) from public.saves s where (
     select count(*) from jsonb_each(s.data->'lessons') l
     where l.key like '0-%' and (l.value->>'done')::boolean) >= 5)                    as finished_start_here,
  (select count(*) from public.saves s where jsonb_array_length(coalesce(s.data->'trades','[]'::jsonb)) > 0) as made_a_trade,
  (select count(*) from public.profiles where is_pro)                                 as pro_accounts_incl_granted;

-- 2) Sign-ups and Pro purchases per week
select date_trunc('week', u.created_at)::date as week,
       count(*) as signups,
       count(*) filter (where p.is_pro) as pro_incl_granted
from auth.users u left join public.profiles p on p.id = u.id
where u.email not like '%+tmtest%'
group by 1 order by 1 desc;

-- 3) Who is coming back: accounts whose progress synced in the last 7 days
select count(*) as active_last_7_days from public.saves where updated_at > now() - interval '7 days';

-- 4) DROP-OFF BY SOURCE AND DEVICE (needs analytics.enabled = true in js/config.js).
--    Each column counts distinct visitors (or accounts) who reached that step in the last 7 days.
--    Test traffic (?tm_test=1 browsers, localhost) is excluded. Add your own account ids to `me` to hide them too.
with me(uid) as (values ('00000000-0000-0000-0000-000000000000'::uuid), ('0987ba5b-49a5-4b92-8232-e193ec04b3de'::uuid), ('8e3e19e3-c9a4-4bfe-8313-aad73bfbfe7a'::uuid) /* QA test accounts */),
e as (
  select *, coalesce(src, '(direct / unknown)') as source
  from public.events
  where not is_test and at > now() - interval '7 days' and (uid is null or uid not in (select uid from me))
)
select source, device,
  count(distinct vid) filter (where name = 'landing_view')      as homepage_visitors,
  count(distinct vid) filter (where name = 'start_click')       as clicked_start,
  count(distinct vid) filter (where name = 'lesson1_start')     as lesson1_started,
  count(distinct vid) filter (where name = 'lesson1_complete')  as lesson1_done,
  count(distinct vid) filter (where name = 'signup_start')      as signup_started,
  count(distinct vid) filter (where name = 'signup_complete')   as signed_up,
  count(distinct uid) filter (where name = 'account_active')    as confirmed_and_in,
  count(distinct uid) filter (where name = 'lesson2_complete')  as lesson2_done,
  count(distinct uid) filter (where name = 'first_trade_closed') as first_trade,
  count(distinct coalesce(uid::text, vid)) filter (where name = 'checkout_click') as checkout_clicks
from e group by 1, 2 order by homepage_visitors desc;

-- 5) PAID ORDERS BY SOURCE. Purchases come only from Stripe-confirmed payments (the webhook writes order_id);
--    one row per account, so a repeated webhook can't double count.
with first_seen as (
  select distinct on (uid) uid, coalesce(src, '(direct / unknown)') as source
  from public.events where uid is not null and not is_test order by uid, at
)
select coalesce(f.source, '(signed up before tracking)') as source, count(*) as paid_orders
from public.profiles p left join first_seen f on f.uid = p.id
where p.order_id is not null and p.pro_since is not null
group by 1 order by 2 desc;

-- 6) Checkout STARTS (Stripe sessions created) and abandoned checkouts live in Stripe:
--    Dashboard -> Payments -> Checkout sessions (status "expired" = opened but not paid).
