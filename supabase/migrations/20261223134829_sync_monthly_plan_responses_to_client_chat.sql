
create or replace function public.apply_monthly_plan_response()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare subscription_row public.monthly_plan_subscriptions%rowtype;
begin
 select * into subscription_row from public.monthly_plan_subscriptions where id=new.subscription_id for update;
 if not found or subscription_row.client_id<>new.client_id or subscription_row.status<>'Proposta enviada' then
  raise exception 'Esta proposta já não está disponível para resposta.';
 end if;
 if new.decision='Aceite' then
  if subscription_row.monthly_price is null then raise exception 'A proposta precisa de ter um preço acordado antes de ser aceite.'; end if;
  update public.monthly_plan_subscriptions
   set status='Ativo',start_date=coalesce(start_date,current_date),
       next_billing_date=coalesce(next_billing_date,coalesce(start_date,current_date)+interval '1 month'),
       billing_status=case when billing_status in ('Por definir','Isento') then 'Pendente' else billing_status end,
       updated_at=now()
   where id=new.subscription_id;
  if subscription_row.project_id is not null then
   update public.projects set is_monthly=true,status='A decorrer'
   where id=subscription_row.project_id and client_id=new.client_id and status<>'Concluído';
  end if;
 elsif new.decision='Pedir alteração' then
  update public.monthly_plan_subscriptions set status='Em negociação',updated_at=now() where id=new.subscription_id;
 else
  update public.monthly_plan_subscriptions set status='Recusado',updated_at=now() where id=new.subscription_id;
 end if;
 if subscription_row.plan_request_id is not null then
  update public.client_plan_requests
   set status=case new.decision when 'Aceite' then 'Aceite' when 'Pedir alteração' then 'Em negociação' else 'Recusado' end,
       updated_at=now()
   where id=subscription_row.plan_request_id;
 end if;
 insert into public.chat_messages(client_id,sender_id,sender_role,body,plan_request_id)
 values(new.client_id,new.client_id,'client',
   'Resposta à proposta «'||subscription_row.plan_name||'»: '||new.decision||
   case when nullif(trim(new.message),'') is null then '' else ' — '||trim(new.message) end,
   subscription_row.plan_request_id);
 return new;
end;
$$;
revoke all on function public.apply_monthly_plan_response() from public,anon,authenticated;
