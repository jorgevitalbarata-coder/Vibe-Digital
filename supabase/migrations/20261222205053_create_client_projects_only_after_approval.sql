
create or replace function public.create_project_from_request()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  -- Um projeto só passa a existir na conta do cliente depois de ser aceite.
  -- "Em espera" e "Recusado" continuam apenas como pedidos na fila de análise.
  if new.decision_status <> 'Aceite' then return new; end if;

  insert into public.projects(client_id,parent_project_id,title,description,status,request_id)
  values(
    new.client_id,
    new.parent_project_id,
    new.title,
    concat_ws(E'\n\n',nullif(trim(new.service),''),nullif(trim(new.description),'')),
    'Em preparação',
    new.id
  )
  on conflict (request_id) where request_id is not null
  do update set
    client_id=excluded.client_id,
    parent_project_id=excluded.parent_project_id,
    title=excluded.title,
    description=excluded.description,
    status=excluded.status;

  return new;
end;
$$;

drop trigger if exists vibe_create_project_from_project_request on public.project_requests;
create trigger vibe_create_project_from_project_request
  after insert or update of decision_status
  on public.project_requests
  for each row
  when (new.decision_status = 'Aceite')
  execute function public.create_project_from_request();
