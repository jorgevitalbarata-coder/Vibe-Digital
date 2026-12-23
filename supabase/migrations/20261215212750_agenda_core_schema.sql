
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('task','event','test','work')),
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null default '',
  category text not null default 'Pessoal',
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  starts_at timestamptz,
  due_at timestamptz,
  all_day boolean not null default false,
  completed boolean not null default false,
  color text not null default '#8b7cf6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agenda_item_time_check check (starts_at is not null or due_at is not null)
);

create index if not exists agenda_items_user_start_idx on public.agenda_items(user_id, starts_at);
create index if not exists agenda_items_user_due_idx on public.agenda_items(user_id, due_at);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 140),
  target integer not null default 1 check (target > 0),
  progress integer not null default 0 check (progress >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  duration_minutes integer not null check (duration_minutes between 1 and 240),
  completed_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.agenda_items enable row level security;
alter table public.goals enable row level security;
alter table public.focus_sessions enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "agenda_items_select_own" on public.agenda_items;
create policy "agenda_items_select_own" on public.agenda_items for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "agenda_items_insert_own" on public.agenda_items;
create policy "agenda_items_insert_own" on public.agenda_items for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "agenda_items_update_own" on public.agenda_items;
create policy "agenda_items_update_own" on public.agenda_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "agenda_items_delete_own" on public.agenda_items;
create policy "agenda_items_delete_own" on public.agenda_items for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "goals_select_own" on public.goals;
create policy "goals_select_own" on public.goals for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "goals_insert_own" on public.goals;
create policy "goals_insert_own" on public.goals for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "goals_update_own" on public.goals;
create policy "goals_update_own" on public.goals for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "goals_delete_own" on public.goals;
create policy "goals_delete_own" on public.goals for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "focus_sessions_select_own" on public.focus_sessions;
create policy "focus_sessions_select_own" on public.focus_sessions for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "focus_sessions_insert_own" on public.focus_sessions;
create policy "focus_sessions_insert_own" on public.focus_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "focus_sessions_delete_own" on public.focus_sessions;
create policy "focus_sessions_delete_own" on public.focus_sessions for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.agenda_items to authenticated;
grant select, insert, update, delete on public.goals to authenticated;
grant select, insert, delete on public.focus_sessions to authenticated;

create or replace function public.handle_new_agenda_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_agenda_user() from public, anon, authenticated;
drop trigger if exists on_agenda_auth_user_created on auth.users;
create trigger on_agenda_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_agenda_user();
