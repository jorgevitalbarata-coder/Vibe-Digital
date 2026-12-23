
alter table public.contact_requests
  add column if not exists client_id uuid references public.profiles(id) on delete set null;
create index if not exists contact_requests_client_id_idx
  on public.contact_requests(client_id);
drop policy if exists "public can submit contact requests" on public.contact_requests;
drop policy if exists "authenticated clients can submit contact requests" on public.contact_requests;
create policy "authenticated clients can submit contact requests"
 on public.contact_requests for insert to authenticated
 with check (
   auth.uid() is not null
   and client_id = auth.uid()
   and lower(email) = lower(coalesce(auth.jwt() ->> 'email',''))
 );
create or replace function public.create_project_for_decided_request()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_client_id uuid;
begin
  if new.decision_status not in ('Aceite','Em espera') then return new; end if;
  v_client_id := new.client_id;
  if v_client_id is null then
    select id into v_client_id from public.profiles
    where lower(email)=lower(new.email) limit 1;
  end if;
  if v_client_id is not null then
    insert into public.projects(client_id,title,description,status,request_id)
    values(v_client_id,coalesce(nullif(trim(new.business),''),'Projeto de '||new.name),
      concat_ws(E'\n\n',nullif(trim(new.service),''),nullif(trim(new.message),'')),
      case when new.decision_status='Em espera' then 'A aguardar cliente' else 'Em preparação' end,new.id)
    on conflict (request_id) where request_id is not null
    do update set title=excluded.title,description=excluded.description,status=excluded.status;
  end if;
  return new;
end;
$$;
