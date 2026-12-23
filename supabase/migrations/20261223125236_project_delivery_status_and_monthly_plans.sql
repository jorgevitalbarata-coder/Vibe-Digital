
alter table public.projects
  add column if not exists is_monthly boolean not null default false;

alter table public.project_requests
  add column if not exists is_monthly boolean not null default false;

-- Os pedidos de gestão de redes sociais já existentes representam acompanhamento mensal.
update public.projects p
set is_monthly = true
from public.project_requests r
where r.id = p.project_request_id
  and lower(trim(r.service)) = 'gestão de redes sociais';

alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects
  add constraint projects_status_check
  check (status = any (array['Em preparação','Em curso','A aguardar cliente','A decorrer','Concluído']));

alter table public.projects drop constraint if exists projects_previous_status_check;
alter table public.projects
  add constraint projects_previous_status_check
  check (previous_status is null or previous_status = any (array['Em preparação','Em curso','A aguardar cliente','A decorrer']));

create or replace function public.create_project_from_request()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.decision_status <> 'Aceite' then return new; end if;
  insert into public.projects(client_id,parent_project_id,title,description,status,project_request_id,is_monthly)
  values(new.client_id,new.parent_project_id,new.title,
    concat_ws(E'\n\n',nullif(trim(new.service),''),nullif(trim(new.description),'')),
    'Em preparação',new.id,coalesce(new.is_monthly,false))
  on conflict (project_request_id) where project_request_id is not null
  do update set client_id=excluded.client_id,parent_project_id=excluded.parent_project_id,
    title=excluded.title,description=excluded.description,status=excluded.status,
    is_monthly=excluded.is_monthly;
  return new;
end;
$$;

drop policy if exists "admin inserts project delivery notifications" on public.project_notifications;
create policy "admin inserts project delivery notifications"
  on public.project_notifications for insert to authenticated
  with check (public.is_vibe_admin());
grant insert on public.project_notifications to authenticated;
