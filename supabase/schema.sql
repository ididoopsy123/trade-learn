-- TRADE MASTERY — Supabase database setup.
-- Paste this whole file into Supabase → SQL Editor → New query → Run. Safe to run more than once.

-- 1) One profile per account. is_pro is the field that tells you who bought Pro.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text,
  is_pro boolean not null default false,
  pro_since timestamptz,
  order_id text,
  created_at timestamptz not null default now()
);

-- 2) Cloud save: each account's progress, synced from the app.
create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3) Security: users can read their own profile, and read/write only their own save.
--    Nobody can set is_pro from the app; only the payment webhook (service role) can.
alter table public.profiles enable row level security;
alter table public.saves enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select using (auth.uid() = id);

drop policy if exists "read own save" on public.saves;
create policy "read own save" on public.saves for select using (auth.uid() = user_id);
drop policy if exists "insert own save" on public.saves;
create policy "insert own save" on public.saves for insert with check (auth.uid() = user_id);
drop policy if exists "update own save" on public.saves;
create policy "update own save" on public.saves for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Table access. Newer Supabase projects don't grant this automatically; without it the app
-- can't read profiles or sync saves, and the payment webhook can't mark buyers as Pro.
-- (Row level security above still limits each user to their own rows.)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.profiles to authenticated;
grant select, insert, update on public.saves to authenticated;
grant all on public.profiles, public.saves to service_role;

-- 4) Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Handy query for you (the owner): everyone who has bought Pro.
-- select email, name, pro_since, order_id from public.profiles where is_pro order by pro_since desc;
