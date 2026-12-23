
create or replace function public.log_monthly_plan_change()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare project_title text; event_title text; event_description text; actor_role_value text;
begin
 if tg_op='UPDATE'
   and old.status is not distinct from new.status
   and old.plan_name is not distinct from new.plan_name
   and old.plan_code is not distinct from new.plan_code
   and old.project_id is not distinct from new.project_id
   and old.plan_request_id is not distinct from new.plan_request_id
   and old.monthly_price is not distinct from new.monthly_price
   and old.price_terms is not distinct from new.price_terms
   and old.start_date is not distinct from new.start_date
   and old.next_billing_date is not distinct from new.next_billing_date
   and old.billing_status is not distinct from new.billing_status then return new; end if;
 actor_role_value := case when auth.uid()='bafc9688-be59-40ef-984f-59bedc9757aa'::uuid then 'admin'
                          when auth.uid() is null then 'system' else 'client' end;
 event_title := case
  when tg_op='INSERT' then 'Proposta de plano mensal'
  when old.status is distinct from new.status then 'Estado do plano atualizado'
  when old.monthly_price is distinct from new.monthly_price or old.price_terms is distinct from new.price_terms then 'Condições do plano atualizadas'
  when old.billing_status is distinct from new.billing_status then 'Estado do pagamento atualizado'
  when old.next_billing_date is distinct from new.next_billing_date then 'Data de renovação atualizada'
  else 'Plano mensal atualizado' end;
 event_description := case
  when new.status='Cancelado' then 'O teu plano mensal foi cancelado.'
  when new.status='Terminado' then 'O teu plano mensal terminou.'
  when new.status='Em pausa' then 'O teu plano mensal foi colocado em pausa.'
  when new.billing_status='Em atraso' then 'Existe um pagamento por regularizar. Consulta a administração.'
  when new.billing_status='Pago' then 'O pagamento deste período foi registado.'
  when new.status='Proposta enviada' then 'Recebeste uma proposta personalizada. Consulta os detalhes na área Planos.'
  when new.status='Ativo' then 'O teu plano mensal está ativo.'
  when new.status='Recusado' then 'A proposta de plano mensal foi recusada.'
  when new.status='Em negociação' then 'As condições do teu plano mensal estão em negociação.'
  else 'A administração atualizou os detalhes do teu plano mensal.' end;
 if new.project_id is not null then
  select p.title into project_title from public.projects p where p.id=new.project_id;
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,metadata)
  values(new.project_id,new.client_id,auth.uid(),actor_role_value,'monthly_plan',event_title,event_description,
    jsonb_build_object('subscription_id',new.id,'status',new.status,'monthly_price',new.monthly_price,'billing_status',new.billing_status));
 else
  insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message,is_read)
  values(new.client_id,null,'__plan__/'||new.id::text||'/'||gen_random_uuid()::text,event_title,new.plan_name,event_description,false);
 end if;
 return new;
end;
$$;
revoke all on function public.log_monthly_plan_change() from public,anon,authenticated;
