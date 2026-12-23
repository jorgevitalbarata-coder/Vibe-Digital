
alter table public.agenda_items
  add column if not exists description text not null default '',
  add column if not exists reminder_sent_at timestamptz;

create index if not exists agenda_items_user_starts_idx
  on public.agenda_items (user_id, starts_at);
create index if not exists agenda_items_user_due_idx
  on public.agenda_items (user_id, due_at);

create unique index if not exists push_subscriptions_user_endpoint_uidx
  on public.push_subscriptions (user_id, endpoint);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agenda_items'
  ) then
    alter publication supabase_realtime add table public.agenda_items;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'goals'
  ) then
    alter publication supabase_realtime add table public.goals;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'focus_sessions'
  ) then
    alter publication supabase_realtime add table public.focus_sessions;
  end if;
end $$;
