
drop policy if exists "admin add project timeline events" on public.project_timeline;
create policy "admin add project timeline events" on public.project_timeline
 for insert to authenticated with check (
  (select public.is_vibe_admin())
  and actor_id=(select auth.uid()) and actor_role='admin'
  and exists(select 1 from public.projects p where p.id=project_timeline.project_id and p.client_id=project_timeline.client_id)
 );

create or replace function public.validate_monthly_plan_owner()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare project_client uuid; request_client uuid;
begin
 if new.project_id is not null then
  select client_id into project_client from public.projects where id=new.project_id;
  if project_client is null or project_client<>new.client_id then
   raise exception 'O projeto selecionado não pertence ao cliente desta proposta.';
  end if;
 end if;
 if new.plan_request_id is not null then
  select client_id into request_client from public.client_plan_requests where id=new.plan_request_id;
  if request_client is null or request_client<>new.client_id then
   raise exception 'O pedido de plano selecionado não pertence a este cliente.';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function public.validate_monthly_plan_owner() from public,anon,authenticated;
drop trigger if exists monthly_plan_validate_owner on public.monthly_plan_subscriptions;
create trigger monthly_plan_validate_owner before insert or update of client_id,project_id,plan_request_id on public.monthly_plan_subscriptions
 for each row execute function public.validate_monthly_plan_owner();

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
