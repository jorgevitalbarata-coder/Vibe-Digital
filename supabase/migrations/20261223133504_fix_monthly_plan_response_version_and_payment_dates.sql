
alter table public.monthly_plan_subscriptions
 add column if not exists proposal_version integer not null default 1;
alter table public.monthly_plan_responses
 add column if not exists proposal_version integer not null default 1;
create unique index if not exists monthly_plan_responses_one_per_version_idx
 on public.monthly_plan_responses(subscription_id,proposal_version);

create or replace function public.bump_monthly_plan_proposal_version()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if new.status='Proposta enviada' and old.status is distinct from new.status then
  new.proposal_version:=old.proposal_version+1;
 end if;
 return new;
end;
$$;
revoke all on function public.bump_monthly_plan_proposal_version() from public,anon,authenticated;
drop trigger if exists monthly_plan_bump_proposal_version on public.monthly_plan_subscriptions;
create trigger monthly_plan_bump_proposal_version before update of status on public.monthly_plan_subscriptions
 for each row execute function public.bump_monthly_plan_proposal_version();

drop policy if exists "client responds to own monthly plan offer" on public.monthly_plan_responses;
create policy "client responds to own monthly plan offer" on public.monthly_plan_responses
 for insert to authenticated with check (
  client_id=(select auth.uid()) and not (select public.is_vibe_admin())
  and exists(select 1 from public.monthly_plan_subscriptions s
    where s.id=subscription_id and s.client_id=(select auth.uid())
      and s.status='Proposta enviada' and s.monthly_price is not null
      and s.proposal_version=monthly_plan_responses.proposal_version)
 );

create or replace function public.apply_monthly_plan_payment()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update public.monthly_plan_subscriptions
 set billing_status='Pago',last_paid_at=new.paid_at,
     next_billing_date=coalesce((new.period_end+1)::date,(next_billing_date+interval '1 month')::date,(new.paid_at::date+interval '1 month')::date),
     updated_at=now()
 where id=new.subscription_id;
 return new;
end;
$$;
revoke all on function public.apply_monthly_plan_payment() from public,anon,authenticated;
