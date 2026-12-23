
alter table public.contact_requests
  add column if not exists decision_status text not null default 'Pendente';
alter table public.contact_requests
  drop constraint if exists contact_requests_decision_status_check;
alter table public.contact_requests
  add constraint contact_requests_decision_status_check
  check (decision_status in ('Pendente','Aceite','Em espera','Recusado'));

alter table public.projects
  add column if not exists request_id uuid references public.contact_requests(id) on delete set null;
create unique index if not exists projects_request_id_unique
  on public.projects(request_id) where request_id is not null;

create or replace function public.create_project_for_decided_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client_id uuid;
begin
  if new.decision_status not in ('Aceite','Em espera') then
    return new;
  end if;

  select id into v_client_id
  from public.profiles
  where lower(email) = lower(new.email)
  limit 1;

  if v_client_id is not null then
    insert into public.projects(client_id,title,description,status,request_id)
    values(
      v_client_id,
      coalesce(nullif(trim(new.business),''), 'Projeto de '||new.name),
      concat_ws(E'\n\n',
        nullif(trim(new.service),''),
        nullif(trim(new.message),'')
      ),
      case when new.decision_status='Em espera' then 'A aguardar cliente' else 'Em preparação' end,
      new.id
    )
    on conflict (request_id) where request_id is not null
    do update set
      title=excluded.title,
      description=excluded.description,
      status=excluded.status;
  end if;
  return new;
end;
$$;

drop trigger if exists vibe_create_project_from_request on public.contact_requests;
create trigger vibe_create_project_from_request
after insert or update of decision_status on public.contact_requests
for each row execute function public.create_project_for_decided_request();

create or replace function public.handle_new_vibe_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile_id uuid;
  r record;
begin
  insert into public.profiles(id, full_name, email)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email)
  on conflict (id) do update set email = excluded.email
  returning id into v_profile_id;

  for r in
    select * from public.contact_requests
    where lower(email)=lower(new.email)
      and decision_status in ('Aceite','Em espera')
  loop
    insert into public.projects(client_id,title,description,status,request_id)
    values(
      v_profile_id,
      coalesce(nullif(trim(r.business),''), 'Projeto de '||r.name),
      concat_ws(E'\n\n',nullif(trim(r.service),''),nullif(trim(r.message),'')),
      case when r.decision_status='Em espera' then 'A aguardar cliente' else 'Em preparação' end,
      r.id
    )
    on conflict (request_id) where request_id is not null do nothing;
  end loop;
  return new;
end;
$$;
