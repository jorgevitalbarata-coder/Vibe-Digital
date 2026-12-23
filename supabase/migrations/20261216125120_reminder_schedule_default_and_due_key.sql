alter table public.agenda_items alter column reminder_minutes set default 10080;
alter table public.agenda_reminder_deliveries add column if not exists due_at timestamptz;
alter table public.agenda_reminder_deliveries drop constraint if exists agenda_reminder_deliveries_item_day_key;
alter table public.agenda_reminder_deliveries add constraint agenda_reminder_deliveries_item_due_day_key unique (item_id, due_at, days_before);