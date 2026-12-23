
create table if not exists public.notification_delivery_logs (
 id uuid primary key default gen_random_uuid(),
 notification_id uuid references public.project_notifications(id) on delete set null,
 client_id uuid not null references auth.users(id) on delete cascade,
 channel text not null check(channel in ('push','email')),
 status text not null check(status in ('sent','error','not_configured','no_subscription','no_email')),
 provider_reference text not null default '',
 error_code text not null default '',
 attempted_at timestamptz not null default now()
);
create index if not exists notification_delivery_logs_attempted_idx on public.notification_delivery_logs(attempted_at desc);
alter table public.notification_delivery_logs enable row level security;
drop policy if exists "admin reads notification delivery logs" on public.notification_delivery_logs;
create policy "admin reads notification delivery logs" on public.notification_delivery_logs
 for select to authenticated using ((select public.is_vibe_admin()));
revoke all on public.notification_delivery_logs from public,anon;
grant select on public.notification_delivery_logs to authenticated;

create or replace function public.touch_monthly_plan_updated_at()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin new.updated_at:=now(); return new; end;
$$;
revoke all on function public.touch_monthly_plan_updated_at() from public,anon,authenticated;
drop trigger if exists monthly_plan_touch_updated_at on public.monthly_plan_subscriptions;
create trigger monthly_plan_touch_updated_at before update on public.monthly_plan_subscriptions
 for each row execute function public.touch_monthly_plan_updated_at();

do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notification_delivery_logs') then
   alter publication supabase_realtime add table public.notification_delivery_logs;
  end if;
 end if;
end;
$$;
