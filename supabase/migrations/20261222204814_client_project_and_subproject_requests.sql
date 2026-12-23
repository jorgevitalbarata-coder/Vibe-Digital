
-- Pedidos de novos projetos e subprojetos enviados pelos clientes.
alter table public.projects
  add column if not exists parent_project_id uuid references public.projects(id) on delete set null;

create index if not exists projects_parent_project_id_idx
  on public.projects(parent_project_id);

create table if not exists public.project_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  request_type text not null default 'Projeto novo'
    check (request_type in ('Projeto novo','Subprojeto')),
  parent_project_id uuid references public.projects(id) on delete set null,
  title text not null check (length(trim(title)) between 2 and 120),
  service text not null check (length(trim(service)) between 2 and 120),
  description text not null check (length(trim(description)) between 10 and 4000),
  decision_status text not null default 'Pendente'
    check (decision_status in ('Pendente','Aceite','Em espera','Recusado')),
  decision_note text not null default '',
  decided_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_requests_parent_type_check check (
    (request_type = 'Projeto novo' and parent_project_id is null)
    or
    (request_type = 'Subprojeto' and parent_project_id is not null)
  )
);

create index if not exists project_requests_client_created_idx
  on public.project_requests(client_id, created_at desc);
create index if not exists project_requests_decision_status_idx
  on public.project_requests(decision_status, created_at desc);

alter table public.project_requests enable row level security;

drop policy if exists "project requests read own or admin" on public.project_requests;
create policy "project requests read own or admin"
  on public.project_requests for select to authenticated
  using (client_id = auth.uid() or public.is_vibe_admin());

drop policy if exists "clients submit own project requests" on public.project_requests;
create policy "clients submit own project requests"
  on public.project_requests for insert to authenticated
  with check (
    auth.uid() is not null
    and not public.is_vibe_admin()
    and client_id = auth.uid()
    and decision_status = 'Pendente'
    and decided_by is null
    and (
      (request_type = 'Projeto novo' and parent_project_id is null)
      or
      (
        request_type = 'Subprojeto'
        and parent_project_id is not null
        and exists (
          select 1 from public.projects p
          where p.id = parent_project_id
            and p.client_id = auth.uid()
        )
      )
    )
  );

drop policy if exists "admin updates project requests" on public.project_requests;
create policy "admin updates project requests"
  on public.project_requests for update to authenticated
  using (public.is_vibe_admin())
  with check (public.is_vibe_admin());

grant select, insert, update on public.project_requests to authenticated;

create or replace function public.create_project_from_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.decision_status not in ('Aceite','Em espera') then
    return new;
  end if;

  insert into public.projects(
    client_id, parent_project_id, title, description, status, request_id
  )
  values(
    new.client_id,
    new.parent_project_id,
    new.title,
    concat_ws(E'\n\n', nullif(trim(new.service),''), nullif(trim(new.description),'')),
    case when new.decision_status = 'Em espera'
      then 'A aguardar cliente'
      else 'Em preparação'
    end,
    new.id
  )
  on conflict (request_id) where request_id is not null
  do update set
    client_id = excluded.client_id,
    parent_project_id = excluded.parent_project_id,
    title = excluded.title,
    description = excluded.description,
    status = excluded.status;

  return new;
end;
$$;

drop trigger if exists vibe_create_project_from_project_request on public.project_requests;
create trigger vibe_create_project_from_project_request
  after insert or update of decision_status
  on public.project_requests
  for each row
  when (new.decision_status in ('Aceite','Em espera'))
  execute function public.create_project_from_request();

create or replace function public.log_vibe_project_request_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_description text;
begin
  if tg_op = 'INSERT' then
    v_description := 'Novo pedido de projeto: ' || new.title;
  elsif tg_op = 'UPDATE' and old.decision_status is distinct from new.decision_status then
    v_description := 'Pedido de projeto "' || new.title || '" atualizado para ' || new.decision_status;
  else
    return new;
  end if;

  insert into public.activity_logs(
    actor_id, client_id, event, details, event_type, description
  )
  values(
    auth.uid(), new.client_id, 'project_request', v_description,
    'project_request', v_description
  );
  return new;
end;
$$;

drop trigger if exists vibe_project_request_activity on public.project_requests;
create trigger vibe_project_request_activity
  after insert or update of decision_status
  on public.project_requests
  for each row
  execute function public.log_vibe_project_request_activity();
