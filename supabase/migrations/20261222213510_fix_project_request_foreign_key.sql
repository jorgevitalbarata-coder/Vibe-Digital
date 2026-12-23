
alter table public.projects
  add column if not exists project_request_id uuid
  references public.project_requests(id) on delete set null;

create unique index if not exists projects_project_request_id_unique
  on public.projects(project_request_id) where project_request_id is not null;

create or replace function public.create_project_from_request()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.decision_status <> 'Aceite' then return new; end if;
  insert into public.projects(client_id,parent_project_id,title,description,status,project_request_id)
  values(new.client_id,new.parent_project_id,new.title,
    concat_ws(E'\\n\\n',nullif(trim(new.service),''),nullif(trim(new.description),'')),
    'Em preparação',new.id)
  on conflict (project_request_id) where project_request_id is not null
  do update set client_id=excluded.client_id,parent_project_id=excluded.parent_project_id,
    title=excluded.title,description=excluded.description,status=excluded.status;
  return new;
end; $$;
