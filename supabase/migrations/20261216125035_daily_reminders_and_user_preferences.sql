alter table public.profiles add column if not exists preferences jsonb not null default '{}'::jsonb;
create table if not exists public.agenda_reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.agenda_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  days_before smallint not null check (days_before between 0 and 7),
  sent_at timestamptz not null default now(),
  constraint agenda_reminder_deliveries_item_day_key unique (item_id, days_before)
);
create index if not exists agenda_reminder_deliveries_user_id_idx on public.agenda_reminder_deliveries(user_id);
alter table public.agenda_reminder_deliveries enable row level security;