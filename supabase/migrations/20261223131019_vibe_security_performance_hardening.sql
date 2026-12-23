
-- Administração por UUID interno, nunca por email editável.
create or replace function public.is_vibe_admin()
returns boolean language sql stable security invoker set search_path=''
as $function$
 select (select auth.uid()) = 'bafc9688-be59-40ef-984f-59bedc9757aa'::uuid;
$function$;
revoke all on function public.is_vibe_admin() from public, anon;
grant execute on function public.is_vibe_admin() to authenticated;

-- Remover permissões amplas por omissão e conceder apenas o necessário.
revoke all privileges on all tables in schema public from anon, authenticated;
grant select on public.activity_logs to authenticated;
grant select,insert,delete on public.chat_favorites to authenticated;
grant select,insert,delete on public.chat_messages to authenticated;
grant select,insert,update on public.client_plan_requests to authenticated;
grant select,insert,update on public.contact_requests to authenticated;
grant select on public.content_approvals to authenticated;
grant select,insert,update,delete on public.content_posts to authenticated;
grant select,update on public.profiles to authenticated;
grant select,insert on public.project_notifications to authenticated;
grant update (is_read) on public.project_notifications to authenticated;
grant select,insert,update on public.project_requests to authenticated;
grant select,insert,update,delete on public.projects to authenticated;
grant select,insert,update,delete on public.push_subscriptions to authenticated;

-- As entradas de atividade são criadas por triggers/RPCs controladas.
drop policy if exists "authenticated create activity" on public.activity_logs;

-- Remover duplicados sem alargar os acessos existentes.
drop policy if exists "admin read contact requests" on public.contact_requests;
drop policy if exists "admin update contact requests" on public.contact_requests;
drop policy if exists "vibe files delete admin" on storage.objects;
drop policy if exists "vibe files upload own" on storage.objects;

-- Recriar as políticas que tinham chamadas auth() por linha.
drop policy if exists "activity read own or admin" on public.activity_logs;
create policy "activity read own or admin" on public.activity_logs for select to authenticated
using ((select public.is_vibe_admin()) or client_id = (select auth.uid()));

drop policy if exists "authenticated clients can submit contact requests" on public.contact_requests;
create policy "authenticated clients can submit contact requests" on public.contact_requests for insert to authenticated
with check (
 (select auth.uid()) is not null and client_id=(select auth.uid())
 and lower(email)=lower(coalesce(((select auth.jwt()) ->> 'email'),''))
);

drop policy if exists "approvals read own or admin" on public.content_approvals;
create policy "approvals read own or admin" on public.content_approvals for select to authenticated
using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));

drop policy if exists "client submit approval" on public.content_approvals;
create policy "client submit approval" on public.content_approvals for insert to authenticated
with check (
 client_id=(select auth.uid())
 and exists(select 1 from public.content_posts p where p.id=content_approvals.post_id and p.client_id=(select auth.uid()))
);

drop policy if exists "posts read own or admin" on public.content_posts;
create policy "posts read own or admin" on public.content_posts for select to authenticated
using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));

drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin" on public.profiles for select to authenticated
using (id=(select auth.uid()) or (select public.is_vibe_admin()));

drop policy if exists "clients mark own notifications read" on public.project_notifications;
create policy "clients mark own notifications read" on public.project_notifications for update to authenticated
using (client_id=(select auth.uid())) with check (client_id=(select auth.uid()));

drop policy if exists "clients read own project notifications" on public.project_notifications;
create policy "clients read own project notifications" on public.project_notifications for select to authenticated
using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));

drop policy if exists "clients submit own project requests" on public.project_requests;
create policy "clients submit own project requests" on public.project_requests for insert to authenticated
with check (
 (select auth.uid()) is not null and not (select public.is_vibe_admin())
 and client_id=(select auth.uid()) and decision_status='Pendente' and decided_by is null
 and (
  (request_type='Projeto novo' and parent_project_id is null)
  or (request_type='Subprojeto' and parent_project_id is not null
      and exists(select 1 from public.projects p where p.id=project_requests.parent_project_id and p.client_id=(select auth.uid())))
 )
);

drop policy if exists "project requests read own or admin" on public.project_requests;
create policy "project requests read own or admin" on public.project_requests for select to authenticated
using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));

drop policy if exists "projects read own or admin" on public.projects;
create policy "projects read own or admin" on public.projects for select to authenticated
using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));

-- Índices das chaves estrangeiras sinalizadas pelo advisor do Supabase.
create index if not exists activity_logs_actor_id_idx on public.activity_logs(actor_id);
create index if not exists activity_logs_client_id_idx on public.activity_logs(client_id);
create index if not exists chat_favorites_client_id_idx on public.chat_favorites(client_id);
create index if not exists chat_messages_plan_request_id_idx on public.chat_messages(plan_request_id);
create index if not exists chat_messages_sender_id_idx on public.chat_messages(sender_id);
create index if not exists content_approvals_client_id_idx on public.content_approvals(client_id);
create index if not exists content_approvals_post_id_idx on public.content_approvals(post_id);
create index if not exists content_posts_client_id_idx on public.content_posts(client_id);
create index if not exists content_posts_project_id_idx on public.content_posts(project_id);
create index if not exists project_notifications_project_id_idx on public.project_notifications(project_id);
create index if not exists project_requests_decided_by_idx on public.project_requests(decided_by);
create index if not exists project_requests_parent_project_id_idx on public.project_requests(parent_project_id);
create index if not exists projects_archived_by_idx on public.projects(archived_by);
create index if not exists projects_client_id_idx on public.projects(client_id);
create index if not exists projects_finished_by_idx on public.projects(finished_by);

-- Sincronizar pedidos antigos de gestão de redes sociais com a modalidade mensal.
update public.project_requests set is_monthly=true
where lower(trim(service))='gestão de redes sociais' and is_monthly=false;
update public.projects p set is_monthly=true
from public.project_requests r
where r.id=p.project_request_id
  and lower(trim(r.service))='gestão de redes sociais'
  and p.is_monthly=false;
