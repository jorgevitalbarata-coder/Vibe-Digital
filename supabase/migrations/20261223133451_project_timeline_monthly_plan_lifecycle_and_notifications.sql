
-- Vibe Digital: project timeline, monthly plan lifecycle, payment records and notifications.

alter table public.project_notifications alter column project_id drop not null;

create table if not exists public.project_timeline (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 client_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 actor_role text not null default 'system' check (actor_role in ('admin','client','system')),
 event_type text not null,
 title text not null,
 description text not null default '',
 visible_to_client boolean not null default true,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists project_timeline_project_created_idx on public.project_timeline(project_id,created_at desc);
create index if not exists project_timeline_client_created_idx on public.project_timeline(client_id,created_at desc);
alter table public.project_timeline enable row level security;
drop policy if exists "project timeline read own or admin" on public.project_timeline;
create policy "project timeline read own or admin" on public.project_timeline
 for select to authenticated using (
  (select public.is_vibe_admin()) or (client_id=(select auth.uid()) and visible_to_client)
 );
drop policy if exists "admin add project timeline events" on public.project_timeline;
create policy "admin add project timeline events" on public.project_timeline
 for insert to authenticated with check (
  (select public.is_vibe_admin()) and actor_id=(select auth.uid()) and actor_role='admin'
 );
revoke all on public.project_timeline from public,anon;
grant select,insert on public.project_timeline to authenticated;

create or replace function public.notify_project_timeline_event()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare project_title text;
begin
 if not new.visible_to_client then return new; end if;
 select p.title into project_title from public.projects p where p.id=new.project_id;
 insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message,is_read)
 values(new.client_id,new.project_id,'__event__/'||new.id::text,new.title,coalesce(project_title,'Projeto'),
        coalesce(nullif(new.description,''),new.title),false);
 return new;
end;
$$;
revoke all on function public.notify_project_timeline_event() from public,anon,authenticated;
drop trigger if exists project_timeline_notify_client on public.project_timeline;
create trigger project_timeline_notify_client after insert on public.project_timeline
 for each row execute function public.notify_project_timeline_event();

create or replace function public.log_project_timeline_from_project()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare actor_role_value text;
begin
 actor_role_value := case when auth.uid()='bafc9688-be59-40ef-984f-59bedc9757aa'::uuid then 'admin'
                          when auth.uid() is null then 'system' else 'client' end;
 if tg_op='INSERT' then
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,metadata)
  values(new.id,new.client_id,auth.uid(),actor_role_value,'created','Projeto criado',
         'O projeto foi adicionado à tua área de cliente.',jsonb_build_object('status',new.status,'is_monthly',new.is_monthly));
  return new;
 end if;
 if old.status is distinct from new.status then
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,metadata)
  values(new.id,new.client_id,auth.uid(),actor_role_value,'status','Estado atualizado',
         'O estado do projeto mudou de «'||old.status||'» para «'||new.status||'».',
         jsonb_build_object('old_status',old.status,'new_status',new.status));
 end if;
 if old.archived_at is distinct from new.archived_at then
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,metadata)
  values(new.id,new.client_id,auth.uid(),actor_role_value,
         case when new.archived_at is null then 'restored' else 'archived' end,
         case when new.archived_at is null then 'Projeto reposto nos ativos' else 'Projeto arquivado' end,
         case when new.archived_at is null then 'O projeto voltou à lista de trabalhos ativos.' else 'O projeto foi arquivado pela administração.' end,
         '{}'::jsonb);
 end if;
 if old.is_monthly is distinct from new.is_monthly then
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,metadata)
  values(new.id,new.client_id,auth.uid(),actor_role_value,'modality','Modalidade atualizada',
         case when new.is_monthly then 'Este projeto passou a ser acompanhado num plano mensal.' else 'Este projeto deixou de estar associado a um plano mensal.' end,
         jsonb_build_object('is_monthly',new.is_monthly));
 end if;
 return new;
end;
$$;
revoke all on function public.log_project_timeline_from_project() from public,anon,authenticated;
drop trigger if exists projects_write_timeline on public.projects;
create trigger projects_write_timeline after insert or update of status,archived_at,is_monthly on public.projects
 for each row execute function public.log_project_timeline_from_project();

create table if not exists public.monthly_plan_subscriptions (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid references public.projects(id) on delete set null,
 plan_request_id uuid references public.client_plan_requests(id) on delete set null,
 plan_code text not null default 'medida',
 plan_name text not null,
 status text not null default 'Em negociação'
  check(status in ('Em negociação','Proposta enviada','Ativo','Em pausa','Cancelado','Terminado','Recusado')),
 monthly_price numeric(10,2) check(monthly_price is null or monthly_price > 0),
 currency text not null default 'EUR' check(currency='EUR'),
 price_terms text not null default 'Preço negociável, sujeito a proposta personalizada.',
 start_date date,
 next_billing_date date,
 billing_status text not null default 'Por definir'
  check(billing_status in ('Por definir','Pendente','Pago','Em atraso','Isento')),
 last_paid_at timestamptz,
 admin_notes text not null default '',
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists monthly_plan_subscriptions_client_status_idx on public.monthly_plan_subscriptions(client_id,status);
create index if not exists monthly_plan_subscriptions_due_idx on public.monthly_plan_subscriptions(status,next_billing_date);
alter table public.monthly_plan_subscriptions enable row level security;
drop policy if exists "monthly plans read own or admin" on public.monthly_plan_subscriptions;
create policy "monthly plans read own or admin" on public.monthly_plan_subscriptions
 for select to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "admin creates monthly plans" on public.monthly_plan_subscriptions;
create policy "admin creates monthly plans" on public.monthly_plan_subscriptions
 for insert to authenticated with check ((select public.is_vibe_admin()) and created_by=(select auth.uid()));
drop policy if exists "admin updates monthly plans" on public.monthly_plan_subscriptions;
create policy "admin updates monthly plans" on public.monthly_plan_subscriptions
 for update to authenticated using ((select public.is_vibe_admin())) with check ((select public.is_vibe_admin()));
drop policy if exists "admin deletes monthly plans" on public.monthly_plan_subscriptions;
create policy "admin deletes monthly plans" on public.monthly_plan_subscriptions
 for delete to authenticated using ((select public.is_vibe_admin()));
revoke all on public.monthly_plan_subscriptions from public,anon;
grant select,insert,update,delete on public.monthly_plan_subscriptions to authenticated;

create table if not exists public.monthly_plan_responses (
 id uuid primary key default gen_random_uuid(),
 subscription_id uuid not null references public.monthly_plan_subscriptions(id) on delete cascade,
 client_id uuid not null references auth.users(id) on delete cascade,
 decision text not null check(decision in ('Aceite','Pedir alteração','Recusado')),
 message text not null default '',
 created_at timestamptz not null default now()
);
create index if not exists monthly_plan_responses_subscription_idx on public.monthly_plan_responses(subscription_id,created_at desc);
alter table public.monthly_plan_responses enable row level security;
drop policy if exists "monthly plan responses read own or admin" on public.monthly_plan_responses;
create policy "monthly plan responses read own or admin" on public.monthly_plan_responses
 for select to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "client responds to own monthly plan offer" on public.monthly_plan_responses;
create policy "client responds to own monthly plan offer" on public.monthly_plan_responses
 for insert to authenticated with check (
  client_id=(select auth.uid()) and not (select public.is_vibe_admin())
  and exists(select 1 from public.monthly_plan_subscriptions s
    where s.id=subscription_id and s.client_id=(select auth.uid())
      and s.status='Proposta enviada' and s.monthly_price is not null
      and not exists(select 1 from public.monthly_plan_responses r
        where r.subscription_id=s.id and r.created_at>=s.updated_at))
 );
revoke all on public.monthly_plan_responses from public,anon;
grant select,insert on public.monthly_plan_responses to authenticated;

create table if not exists public.monthly_plan_payments (
 id uuid primary key default gen_random_uuid(),
 subscription_id uuid not null references public.monthly_plan_subscriptions(id) on delete cascade,
 amount numeric(10,2) not null check(amount>0),
 currency text not null default 'EUR' check(currency='EUR'),
 paid_at timestamptz not null default now(),
 period_start date,
 period_end date,
 payment_method text not null default 'Transferência',
 reference text not null default '',
 notes text not null default '',
 recorded_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists monthly_plan_payments_subscription_paid_idx on public.monthly_plan_payments(subscription_id,paid_at desc);
alter table public.monthly_plan_payments enable row level security;
drop policy if exists "monthly plan payments read own or admin" on public.monthly_plan_payments;
create policy "monthly plan payments read own or admin" on public.monthly_plan_payments
 for select to authenticated using (
  (select public.is_vibe_admin()) or exists(
   select 1 from public.monthly_plan_subscriptions s
   where s.id=subscription_id and s.client_id=(select auth.uid())
  )
 );
drop policy if exists "admin records monthly plan payments" on public.monthly_plan_payments;
create policy "admin records monthly plan payments" on public.monthly_plan_payments
 for insert to authenticated with check ((select public.is_vibe_admin()) and recorded_by=(select auth.uid()));
revoke all on public.monthly_plan_payments from public,anon;
grant select,insert on public.monthly_plan_payments to authenticated;

create or replace function public.log_monthly_plan_change()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare project_title text; event_title text; event_description text; actor_role_value text;
begin
 if tg_op='UPDATE'
   and old.status is not distinct from new.status
   and old.monthly_price is not distinct from new.monthly_price
   and old.price_terms is not distinct from new.price_terms
   and old.start_date is not distinct from new.start_date
   and old.next_billing_date is not distinct from new.next_billing_date
   and old.billing_status is not distinct from new.billing_status
   and old.admin_notes is not distinct from new.admin_notes then return new; end if;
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
  when new.status='Proposta enviada' then 'Recebeste uma proposta personalizada. Consulta os detalhes na área Planos.'
  when new.status='Ativo' then 'O teu plano mensal está ativo.'
  when new.status='Em pausa' then 'O teu plano mensal foi colocado em pausa.'
  when new.status='Cancelado' then 'O teu plano mensal foi cancelado.'
  when new.billing_status='Pago' then 'O pagamento deste período foi registado.'
  when new.billing_status='Em atraso' then 'Existe um pagamento por regularizar. Consulta a administração.'
  else 'A administração atualizou as condições do teu plano mensal.' end;
 if new.project_id is not null then
  select p.title into project_title from public.projects p where p.id=new.project_id;
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,metadata)
  values(new.project_id,new.client_id,auth.uid(),actor_role_value,'monthly_plan',event_title,event_description,
    jsonb_build_object('subscription_id',new.id,'status',new.status,'monthly_price',new.monthly_price,'billing_status',new.billing_status));
 else
  insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message,is_read)
  values(new.client_id,null,'__plan__/'||new.id::text,event_title,new.plan_name,event_description,false);
 end if;
 return new;
end;
$$;
revoke all on function public.log_monthly_plan_change() from public,anon,authenticated;
drop trigger if exists monthly_plan_change_timeline on public.monthly_plan_subscriptions;
create trigger monthly_plan_change_timeline after insert or update on public.monthly_plan_subscriptions
 for each row execute function public.log_monthly_plan_change();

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
 return new;
end;
$$;
revoke all on function public.apply_monthly_plan_response() from public,anon,authenticated;
drop trigger if exists monthly_plan_response_apply on public.monthly_plan_responses;
create trigger monthly_plan_response_apply after insert on public.monthly_plan_responses
 for each row execute function public.apply_monthly_plan_response();

create or replace function public.apply_monthly_plan_payment()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update public.monthly_plan_subscriptions
 set billing_status='Pago',last_paid_at=new.paid_at,
     next_billing_date=coalesce(new.period_end+1,next_billing_date+interval '1 month',new.paid_at::date+interval '1 month'),
     updated_at=now()
 where id=new.subscription_id;
 return new;
end;
$$;
revoke all on function public.apply_monthly_plan_payment() from public,anon,authenticated;
drop trigger if exists monthly_plan_payment_apply on public.monthly_plan_payments;
create trigger monthly_plan_payment_apply after insert on public.monthly_plan_payments
 for each row execute function public.apply_monthly_plan_payment();

do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='project_timeline') then alter publication supabase_realtime add table public.project_timeline; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='monthly_plan_subscriptions') then alter publication supabase_realtime add table public.monthly_plan_subscriptions; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='monthly_plan_responses') then alter publication supabase_realtime add table public.monthly_plan_responses; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='monthly_plan_payments') then alter publication supabase_realtime add table public.monthly_plan_payments; end if;
 end if;
end;
$$;

create or replace function public.mark_project_notification_read(p_notification_id uuid)
returns void language plpgsql security invoker set search_path=public as $$
begin
 update public.project_notifications set is_read=true
 where id=p_notification_id and client_id=(select auth.uid());
end;
$$;
revoke all on function public.mark_project_notification_read(uuid) from public,anon;
grant execute on function public.mark_project_notification_read(uuid) to authenticated;
