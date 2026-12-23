
alter table public.agenda_items
  add column if not exists ends_at timestamptz,
  add column if not exists recurrence text not null default 'none',
  add column if not exists reminder_minutes integer not null default 10,
  add column if not exists subject text not null default '',
  add column if not exists notes text not null default '';

do $$ begin
  if not exists (select 1 from pg_constraint where conname='agenda_items_recurrence_check') then
    alter table public.agenda_items add constraint agenda_items_recurrence_check
      check (recurrence in ('none','daily','weekly','monthly','yearly'));
  end if;
  if not exists (select 1 from pg_constraint where conname='agenda_items_reminder_check') then
    alter table public.agenda_items add constraint agenda_items_reminder_check
      check (reminder_minutes between 0 and 10080);
  end if;
end $$;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  subscription jsonb not null,
  created_at timestamptz not null default now(),
  unique(user_id, endpoint)
);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_subscriptions_select_own on public.push_subscriptions;
drop policy if exists push_subscriptions_insert_own on public.push_subscriptions;
drop policy if exists push_subscriptions_update_own on public.push_subscriptions;
drop policy if exists push_subscriptions_delete_own on public.push_subscriptions;
create policy push_subscriptions_select_own on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_insert_own on public.push_subscriptions for insert to authenticated with check (user_id = (select auth.uid()));
create policy push_subscriptions_update_own on public.push_subscriptions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy push_subscriptions_delete_own on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.agenda_items, public.goals, public.focus_sessions, public.profiles to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.agenda_items;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.goals;
exception when duplicate_object then null;
end $$;
