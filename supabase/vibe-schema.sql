-- Vibe Digital: executar no SQL Editor do projeto Supabase dedicado à Vibe Digital.
-- Substitui o email abaixo apenas se a conta de administrador mudar.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text unique not null,
  created_at timestamptz not null default now()
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text default '',
  status text not null default 'Em preparação' check (status in ('Em preparação','Em curso','A aguardar cliente','Concluído')),
  created_at timestamptz not null default now()
);
create table if not exists public.content_posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  platform text not null default 'Instagram',
  publish_date date,
  status text not null default 'Em preparação' check (status in ('Em preparação','Em revisão','Aprovado','Publicado','Alterações pedidas')),
  caption text default '',
  created_at timestamptz not null default now()
);
create table if not exists public.content_approvals (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  decision text not null check (decision in ('Aprovado','Alterações pedidas')),
  comment text default '',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.content_posts enable row level security;
alter table public.content_approvals enable row level security;
-- O papel de administrador é determinado no servidor pelo email autenticado, nunca por um campo editável do browser.
create or replace function public.is_vibe_admin() returns boolean language sql stable security invoker set search_path = '' as $
  select (select auth.uid()) = 'bafc9688-be59-40ef-984f-59bedc9757aa'::uuid;
$;
create or replace function public.handle_new_vibe_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_vibe_user_created on auth.users;
create trigger on_vibe_user_created after insert on auth.users for each row execute procedure public.handle_new_vibe_user();
create policy "profiles read self or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_vibe_admin());
create policy "profiles admin update" on public.profiles for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
create policy "projects read own or admin" on public.projects for select to authenticated using (client_id = auth.uid() or public.is_vibe_admin());
create policy "projects admin insert" on public.projects for insert to authenticated with check (public.is_vibe_admin());
create policy "projects admin update" on public.projects for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
create policy "projects admin delete" on public.projects for delete to authenticated using (public.is_vibe_admin());
create policy "posts read own or admin" on public.content_posts for select to authenticated using (client_id = auth.uid() or public.is_vibe_admin());
create policy "posts admin insert" on public.content_posts for insert to authenticated with check (public.is_vibe_admin());
create policy "posts admin update" on public.content_posts for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
create policy "posts admin delete" on public.content_posts for delete to authenticated using (public.is_vibe_admin());
create policy "approvals read own or admin" on public.content_approvals for select to authenticated using (client_id = auth.uid() or public.is_vibe_admin());
create policy "client submit approval" on public.content_approvals for insert to authenticated with check (
  client_id = auth.uid() and exists(select 1 from public.content_posts p where p.id = post_id and p.client_id = auth.uid())
);


-- Funcionalidades do portal: pedidos de contacto, atividade, ficheiros e aprovações.
create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.profiles(id) on delete set null,
  name text not null, email text not null, business text default '',
  service text default '', message text default '',
  status text not null default 'Novo' check (status in ('Novo','Em contacto','Concluído')),
  decision_status text not null default 'Pendente'
    check (decision_status in ('Pendente','Aceite','Em espera','Recusado')),
  created_at timestamptz not null default now()
);
alter table public.contact_requests
  add column if not exists client_id uuid references public.profiles(id) on delete set null;
alter table public.contact_requests enable row level security;
drop policy if exists "public can submit contact requests" on public.contact_requests;
drop policy if exists "authenticated clients can submit contact requests" on public.contact_requests;
create policy "authenticated clients can submit contact requests" on public.contact_requests
 for insert to authenticated with check (
   auth.uid() is not null and client_id=auth.uid()
   and lower(email)=lower(coalesce(auth.jwt()->>'email',''))
 );
drop policy if exists "admin reads contact requests" on public.contact_requests;
create policy "admin reads contact requests" on public.contact_requests
 for select to authenticated using (public.is_vibe_admin());
drop policy if exists "admin updates contact requests" on public.contact_requests;
create policy "admin updates contact requests" on public.contact_requests
 for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());

create table if not exists public.activity_logs (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid references auth.users(id) on delete set null,
 client_id uuid references public.profiles(id) on delete set null,
 event text, details text,
 event_type text, description text,
 created_at timestamptz not null default now()
);
alter table public.activity_logs add column if not exists event_type text;
alter table public.activity_logs add column if not exists description text;
alter table public.activity_logs enable row level security;
drop policy if exists "activity read own or admin" on public.activity_logs;
create policy "activity read own or admin" on public.activity_logs
 for select to authenticated using (public.is_vibe_admin() or client_id = auth.uid());

create or replace function public.log_vibe_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_client uuid; v_description text; v_type text;
begin
 if TG_TABLE_NAME = 'projects' then
  v_client := case when TG_OP='DELETE' then OLD.client_id else NEW.client_id end;
  v_type := 'project';
  v_description := case TG_OP when 'INSERT' then 'Foi criado o projeto: '||NEW.title when 'UPDATE' then 'O projeto foi atualizado: '||NEW.title else 'Foi removido o projeto: '||OLD.title end;
 elsif TG_TABLE_NAME = 'content_posts' then
  v_client := case when TG_OP='DELETE' then OLD.client_id else NEW.client_id end;
  v_type := 'content';
  v_description := case TG_OP when 'INSERT' then 'Foi adicionado o conteúdo: '||NEW.title when 'UPDATE' then 'O conteúdo foi atualizado: '||NEW.title||' ('||NEW.status||')' else 'Foi removido o conteúdo: '||OLD.title end;
 elsif TG_TABLE_NAME = 'content_approvals' then
  v_client := NEW.client_id; v_type := 'approval';
  v_description := 'O cliente enviou uma decisão: '||NEW.decision;
 else
  if TG_OP='DELETE' then return OLD; else return NEW; end if;
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),v_client,v_type,v_description,v_type,v_description);
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end;
$$;
drop trigger if exists vibe_project_activity on public.projects;
create trigger vibe_project_activity after insert or update or delete on public.projects for each row execute function public.log_vibe_activity();
drop trigger if exists vibe_content_activity on public.content_posts;
create trigger vibe_content_activity after insert or update or delete on public.content_posts for each row execute function public.log_vibe_activity();
drop trigger if exists vibe_approval_activity on public.content_approvals;
create trigger vibe_approval_activity after insert on public.content_approvals for each row execute function public.log_vibe_activity();

create or replace function public.submit_vibe_approval(p_post_id uuid,p_decision text,p_comment text default '')
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid := auth.uid();
begin
 if v_client is null then raise exception 'É necessário iniciar sessão.'; end if;
 if p_decision not in ('Aprovado','Alterações pedidas') then raise exception 'Decisão inválida.'; end if;
 if not exists(select 1 from public.content_posts where id=p_post_id and client_id=v_client) then raise exception 'Este conteúdo não pertence à tua conta.'; end if;
 insert into public.content_approvals(post_id,client_id,decision,comment) values(p_post_id,v_client,p_decision,coalesce(p_comment,''));
 update public.content_posts set status=p_decision where id=p_post_id and client_id=v_client;
end;
$$;
revoke all on function public.submit_vibe_approval(uuid,text,text) from public;
grant execute on function public.submit_vibe_approval(uuid,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('vibe-client-files','vibe-client-files',false,52428800,
 array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-m4v','application/pdf','text/plain','application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict(id) do update set public=false,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "vibe files read own or admin" on storage.objects;
create policy "vibe files read own or admin" on storage.objects for select to authenticated using(bucket_id='vibe-client-files' and (public.is_vibe_admin() or (storage.foldername(name))[1]=auth.uid()::text));
drop policy if exists "vibe files upload own or admin" on storage.objects;
create policy "vibe files upload own or admin" on storage.objects for insert to authenticated with check(bucket_id='vibe-client-files' and (public.is_vibe_admin() or (storage.foldername(name))[1]=auth.uid()::text));
drop policy if exists "vibe files delete admin" on storage.objects;
create policy "vibe files delete admin" on storage.objects for delete to authenticated using(bucket_id='vibe-client-files' and public.is_vibe_admin());


-- Também regista pedidos de contacto e envios de ficheiros no histórico.
create or replace function public.log_vibe_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_client uuid; v_description text; v_type text;
begin
 if TG_TABLE_NAME = 'projects' then
  if TG_OP='DELETE' then v_client:=OLD.client_id; else v_client:=NEW.client_id; end if;
  v_type:='project';
  if TG_OP='INSERT' then v_description:='Foi criado o projeto: '||NEW.title;
  elsif TG_OP='UPDATE' then v_description:='O projeto foi atualizado: '||NEW.title;
  else v_description:='Foi removido o projeto: '||OLD.title; end if;
 elsif TG_TABLE_NAME = 'content_posts' then
  if TG_OP='DELETE' then v_client:=OLD.client_id; else v_client:=NEW.client_id; end if;
  v_type:='content';
  if TG_OP='INSERT' then v_description:='Foi adicionado o conteúdo: '||NEW.title;
  elsif TG_OP='UPDATE' then v_description:='O conteúdo foi atualizado: '||NEW.title||' ('||NEW.status||')';
  else v_description:='Foi removido o conteúdo: '||OLD.title; end if;
 elsif TG_TABLE_NAME = 'content_approvals' then
  v_client:=NEW.client_id; v_type:='approval'; v_description:='O cliente enviou uma decisão: '||NEW.decision;
 elsif TG_TABLE_NAME = 'contact_requests' then
  v_client:=null; v_type:='request'; v_description:='Novo pedido de contacto de '||NEW.name;
 else
  if TG_OP='DELETE' then return OLD; else return NEW; end if;
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),v_client,v_type,v_description,v_type,v_description);
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end;
$$;
drop trigger if exists vibe_request_activity on public.contact_requests;
create trigger vibe_request_activity after insert on public.contact_requests for each row execute function public.log_vibe_activity();

create or replace function public.log_vibe_file_upload(p_client_id uuid,p_file_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
 if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
 if not public.is_vibe_admin() and p_client_id <> auth.uid() then raise exception 'Não tens permissão para registar este ficheiro.'; end if;
 if not exists(select 1 from storage.objects where bucket_id='vibe-client-files' and name=p_file_path and split_part(name,'/',1)=p_client_id::text) then
  raise exception 'O ficheiro não foi encontrado na pasta do cliente.';
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),p_client_id,'file','Foi enviado um ficheiro: '||split_part(p_file_path,'/',2),'file','Foi enviado um ficheiro: '||split_part(p_file_path,'/',2));
end;
$$;
revoke all on function public.log_vibe_file_upload(uuid,text) from public;
grant execute on function public.log_vibe_file_upload(uuid,text) to authenticated;


-- Gestão de pedidos: decisão administrativa e criação automática de projetos.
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
returns trigger language plpgsql security definer set search_path = public as $$
declare v_client_id uuid;
begin
  if new.decision_status not in ('Aceite','Em espera') then return new; end if;
  select id into v_client_id from public.profiles where lower(email)=lower(new.email) limit 1;
  if v_client_id is not null then
    insert into public.projects(client_id,title,description,status,request_id)
    values(v_client_id,coalesce(nullif(trim(new.business),''),'Projeto de '||new.name),
      concat_ws(E'\\n\\n',nullif(trim(new.service),''),nullif(trim(new.message),'')),
      case when new.decision_status='Em espera' then 'A aguardar cliente' else 'Em preparação' end,new.id)
    on conflict (request_id) where request_id is not null
    do update set title=excluded.title,description=excluded.description,status=excluded.status;
  end if;
  return new;
end;
$$;
drop trigger if exists vibe_create_project_from_request on public.contact_requests;
create trigger vibe_create_project_from_request after insert or update of decision_status
on public.contact_requests for each row execute function public.create_project_for_decided_request();

-- Atualiza o trigger de registo para associar pedidos aceites/ em espera à conta criada depois.
create or replace function public.handle_new_vibe_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_profile_id uuid; r record;
begin
  insert into public.profiles(id,full_name,email)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email)
  on conflict (id) do update set email=excluded.email returning id into v_profile_id;
  for r in select * from public.contact_requests
    where lower(email)=lower(new.email) and decision_status in ('Aceite','Em espera')
  loop
    insert into public.projects(client_id,title,description,status,request_id)
    values(v_profile_id,coalesce(nullif(trim(r.business),''),'Projeto de '||r.name),
      concat_ws(E'\\n\\n',nullif(trim(r.service),''),nullif(trim(r.message),'')),
      case when r.decision_status='Em espera' then 'A aguardar cliente' else 'Em preparação' end,r.id)
    on conflict (request_id) where request_id is not null do nothing;
  end loop;
  return new;
end;
$$;


-- Apenas utilizadores autenticados podem enviar pedidos pelo formulário do site.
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

-- Os projetos são associados ao ID autenticado do cliente, não apenas ao email do formulário.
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
      concat_ws(E'\\n\\n',nullif(trim(new.service),''),nullif(trim(new.message),'')),
      case when new.decision_status='Em espera' then 'A aguardar cliente' else 'Em preparação' end,new.id)
    on conflict (request_id) where request_id is not null
    do update set title=excluded.title,description=excluded.description,status=excluded.status;
  end if;
  return new;
end;
$$;


-- Pedidos de novos projetos e subprojetos enviados pelos clientes.
alter table public.projects add column if not exists parent_project_id uuid references public.projects(id) on delete set null;
create index if not exists projects_parent_project_id_idx on public.projects(parent_project_id);
create table if not exists public.project_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  request_type text not null default 'Projeto novo' check (request_type in ('Projeto novo','Subprojeto')),
  parent_project_id uuid references public.projects(id) on delete set null,
  title text not null check (length(trim(title)) between 2 and 120),
  service text not null check (length(trim(service)) between 2 and 120),
  description text not null check (length(trim(description)) between 10 and 4000),
  decision_status text not null default 'Pendente' check (decision_status in ('Pendente','Aceite','Em espera','Recusado')),
  decision_note text not null default '',
  decided_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_requests_parent_type_check check (
    (request_type='Projeto novo' and parent_project_id is null)
    or (request_type='Subprojeto' and parent_project_id is not null)
  )
);
create index if not exists project_requests_client_created_idx on public.project_requests(client_id,created_at desc);
create index if not exists project_requests_decision_status_idx on public.project_requests(decision_status,created_at desc);
alter table public.project_requests enable row level security;
drop policy if exists "project requests read own or admin" on public.project_requests;
create policy "project requests read own or admin" on public.project_requests for select to authenticated using (client_id=auth.uid() or public.is_vibe_admin());
drop policy if exists "clients submit own project requests" on public.project_requests;
create policy "clients submit own project requests" on public.project_requests for insert to authenticated with check (
  auth.uid() is not null and not public.is_vibe_admin() and client_id=auth.uid()
  and decision_status='Pendente' and decided_by is null
  and ((request_type='Projeto novo' and parent_project_id is null)
    or (request_type='Subprojeto' and parent_project_id is not null
      and exists(select 1 from public.projects p where p.id=project_requests.parent_project_id and p.client_id=auth.uid())))
);
drop policy if exists "admin updates project requests" on public.project_requests;
create policy "admin updates project requests" on public.project_requests for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
grant select,insert,update on public.project_requests to authenticated;
create or replace function public.create_project_from_request()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  -- Só cria o projeto na conta do cliente depois de a administração o aceitar.
  if new.decision_status <> 'Aceite' then return new; end if;
  insert into public.projects(client_id,parent_project_id,title,description,status,request_id)
  values(new.client_id,new.parent_project_id,new.title,
    concat_ws(E'\\n\\n',nullif(trim(new.service),''),nullif(trim(new.description),'')),
    'Em preparação',new.id)
  on conflict (request_id) where request_id is not null
  do update set client_id=excluded.client_id,parent_project_id=excluded.parent_project_id,
    title=excluded.title,description=excluded.description,status=excluded.status;
  return new;
end; $$;
create or replace function public.log_vibe_project_request_activity()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_description text;
begin
  if tg_op='INSERT' then v_description:='Novo pedido de projeto: '||new.title;
  elsif tg_op='UPDATE' and old.decision_status is distinct from new.decision_status then v_description:='Pedido de projeto "'||new.title||'" atualizado para '||new.decision_status;
  else return new; end if;
  insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
  values(auth.uid(),new.client_id,'project_request',v_description,'project_request',v_description);
  return new;
end; $$;
drop trigger if exists vibe_project_request_activity on public.project_requests;
create trigger vibe_project_request_activity after insert or update of decision_status on public.project_requests
for each row execute function public.log_vibe_project_request_activity();


-- Notificações de novas entregas e atualização em tempo real.
create table if not exists public.project_notifications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  file_path text not null unique,
  file_name text not null,
  project_title text not null,
  message text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists project_notifications_client_created_idx
  on public.project_notifications(client_id, created_at desc);
alter table public.project_notifications enable row level security;
drop policy if exists "clients read own project notifications" on public.project_notifications;
create policy "clients read own project notifications"
  on public.project_notifications for select to authenticated
  using (client_id = auth.uid() or public.is_vibe_admin());
grant select on public.project_notifications to authenticated;

drop policy if exists "clients mark own notifications read" on public.project_notifications;
create policy "clients mark own notifications read"
  on public.project_notifications for update to authenticated
  using (client_id = auth.uid())
  with check (client_id = auth.uid());
grant update (is_read) on public.project_notifications to authenticated;

create or replace function public.mark_project_notification_read(p_notification_id uuid)
returns void language plpgsql security invoker set search_path = public as $function$
begin
  if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
  update public.project_notifications set is_read=true
   where id=p_notification_id and client_id=auth.uid();
end;
$function$;
revoke all on function public.mark_project_notification_read(uuid) from public;
revoke all on function public.mark_project_notification_read(uuid) from anon;
grant execute on function public.mark_project_notification_read(uuid) tcreate or replace function public.notify_client_of_project_file()
returns trigger language plpgsql security definer set search_path = public as $function$
declare v_client_id uuid; v_project_id uuid; v_project_title text; v_file_name text;
begin
  -- Só os envios da administração são entregas para o cliente.
  if not public.is_vibe_admin() then return new; end if;
  if new.bucket_id <> 'vibe-client-files' or array_length(string_to_array(new.name,'/'),1) <> 3 then return new; end if;
  begin
    v_client_id := split_part(new.name,'/',1)::uuid;
    v_project_id := split_part(new.name,'/',2)::uuid;
  exception when invalid_text_representation then return new;
  end;
  select p.title into v_project_title from public.projects p
   where p.id=v_project_id and p.client_id=v_client_id;
  if not found then return new; end if;
  v_file_name := split_part(new.name,'/',3);
  insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message)
  values(v_client_id,v_project_id,new.name,v_file_name,v_project_title,
   'A Vibe Digital enviou um novo ficheiro para o teu projeto.')
  on conflict(file_path) do nothing;
  return new;
end;
$function$turn new;
end;
$$;
drop trigger if exists vibe_notify_client_project_file on storage.objects;
create trigger vibe_notify_client_project_file after insert on storage.objects
for each row execute function public.notify_client_of_project_file();
revoke all on function public.notify_client_of_project_file() from public;
revoke all on function public.notify_client_of_project_file() from anon;
revoke all on function public.notify_client_of_project_file() from authenticated;

do $$
declare t text;
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  foreach t in array array['projects','project_requests','content_posts','activity_logs','profiles','contact_requests','project_notifications'] loop
   if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
    execute format('alter publication supabase_realtime add table public.%I',t);
   end if;
  end loop;
 end if;
end;
$$;


-- Arquivar e terminar trabalhos sem apagar os projetos nem os materiais.
alter table public.projects
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references auth.users(id) on delete set null,
  add column if not exists finished_at timestamptz,
  add column if not exists finished_by uuid references auth.users(id) on delete set null,
  add column if not exists previous_status text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid='public.projects'::regclass
       and conname='projects_previous_status_check'
  ) then
    alter table public.projects
      add constraint projects_previous_status_check
      check (previous_status is null or previous_status in ('Em preparação','Em curso','A aguardar cliente'));
  end if;
end;
$$;

create index if not exists projects_archived_finished_idx
  on public.projects (archived_at, finished_at)
  where archived_at is not null or status='Concluído';

update public.projects set finished_at=created_at
 where status='Concluído' and finished_at is null;


-- Hardening of SECURITY DEFINER RPC permissions.
alter function public.is_vibe_admin() security invoker;

-- Trigger-only functions must not be callable through the public Data API.
revoke execute on function public.create_project_for_decided_request() from public, anon, authenticated;
revoke execute on function public.create_project_from_request() from public, anon, authenticated;
revoke execute on function public.handle_new_vibe_user() from public, anon, authenticated;
revoke execute on function public.handle_vibe_approval() from public, anon, authenticated;
revoke execute on function public.log_vibe_activity() from public, anon, authenticated;
revoke execute on function public.log_vibe_changes() from public, anon, authenticated;
revoke execute on function public.log_vibe_project_request_activity() from public, anon, authenticated;

-- Browser RPCs that are deliberately available to signed-in users only.
revoke execute on function public.is_vibe_admin() from public, anon;
grant execute on function public.is_vibe_admin() to authenticated;
revoke execute on function public.log_vibe_file_upload(uuid,text) from public, anon;
grant execute on function public.log_vibe_file_upload(uuid,text) to authenticated;
revoke execute on function public.submit_vibe_approval(uuid,text,text) from public, anon;
grant execute on function public.submit_vibe_approval(uuid,text,text) to authenticated;
revoke execute on function public.notify_client_of_project_file() from public, anon, authenticated;

-- Subscrições Web Push: cada cliente só pode gerir os próprios dispositivos.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_id_idx
  on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions"
  on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
revoke all on table public.push_subscriptions from public, anon;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;
grant all on table public.push_subscriptions to service_role;


-- Pedidos de planos e chat privado por cliente.
create table if not exists public.client_plan_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('essencial','crescimento','medida')),
  plan_name text not null,
  status text not null default 'Pendente',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists client_plan_requests_client_created_idx
  on public.client_plan_requests(client_id, created_at desc);
alter table public.client_plan_requests enable row level security;
drop policy if exists "clients create own plan requests" on public.client_plan_requests;
create policy "clients create own plan requests"
  on public.client_plan_requests for insert to authenticated
  with check ((select auth.uid()) = client_id
    and not public.is_vibe_admin()
    and status = 'Pendente'
    and plan_code in ('essencial','crescimento','medida'));
drop policy if exists "clients read own plan requests or admin" on public.client_plan_requests;
create policy "clients read own plan requests or admin"
  on public.client_plan_requests for select to authenticated
  using ((select auth.uid()) = client_id or public.is_vibe_admin());
drop policy if exists "admin updates plan requests" on public.client_plan_requests;
create policy "admin updates plan requests"
  on public.client_plan_requests for update to authenticated
  using (public.is_vibe_admin())
  with check (public.is_vibe_admin());
revoke all on table public.client_plan_requests from public, anon;
grant select, insert, update on public.client_plan_requests to authenticated;

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('client','admin')),
  body text not null check (length(trim(body)) between 1 and 4000),
  plan_request_id uuid references public.client_plan_requests(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_client_created_idx
  on public.chat_messages(client_id, created_at asc);
alter table public.chat_messages enable row level security;
drop policy if exists "chat participants send messages" on public.chat_messages;
create policy "chat participants send messages"
  on public.chat_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (sender_role = 'client' and client_id = (select auth.uid()) and not public.is_vibe_admin())
      or (sender_role = 'admin' and public.is_vibe_admin())
    )
  );
drop policy if exists "chat participants read messages" on public.chat_messages;
create policy "chat participants read messages"
  on public.chat_messages for select to authenticated
  using (client_id = (select auth.uid()) or public.is_vibe_admin());
revoke all on table public.chat_messages from public, anon;
grant select, insert on public.chat_messages to authenticated;

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_messages') then
      alter publication supabase_realtime add table public.chat_messages;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='client_plan_requests') then
      alter publication supabase_realtime add table public.client_plan_requests;
    end if;
  end if;
end;
$$;


-- Favoritos de conversas e eliminação de mensagens.
create table if not exists public.chat_favorites (
 user_id uuid not null references auth.users(id) on delete cascade,
 client_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,client_id)
);
alter table public.chat_favorites enable row level security;
drop policy if exists "users manage own chat favorites" on public.chat_favorites;
create policy "users manage own chat favorites"
 on public.chat_favorites for all to authenticated
 using (user_id=(select auth.uid()))
 with check (user_id=(select auth.uid()) and
   (client_id=(select auth.uid()) or public.is_vibe_admin()));
revoke all on public.chat_favorites from public,anon;
grant select,insert,delete on public.chat_favorites to authenticated;
drop policy if exists "chat participants delete messages" on public.chat_messages;
create policy "chat participants delete messages"
 on public.chat_messages for delete to authenticated
 using (sender_id=(select auth.uid()) or public.is_vibe_admin());


-- Entrega de projetos: modalidade pontual ou plano mensal.
alter table public.projects
  add column if not exists is_monthly boolean not null default false;
alter table public.project_requests
  add column if not exists is_monthly boolean not null default false;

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
    concat_ws(E'\\n\\n',nullif(trim(new.service),''),nullif(trim(new.description),'')),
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


-- Segurança e desempenho: aplicar também após o esquema base.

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


-- Remover permissões automáticas no schema public para futuras tabelas criadas pelo role postgres.
-- Impedir permissões automáticas para anon e authenticated em novas tabelas criadas pelo role postgres no schema public.
alter default privileges in schema public revoke all on tables from anon, authenticated;


-- Remover qualquer resto da antiga Agenda quando se usa o snapshot final da Vibe Digital.

-- Remover tabelas exclusivas da antiga Agenda.
drop table if exists public.agenda_reminder_deliveries cascade;
drop table if exists public.agenda_items cascade;
drop table if exists public.goals cascade;
drop table if exists public.focus_sessions cascade;

-- Manter apenas os campos de perfil usados pela Vibe Digital.
alter table if exists public.profiles
  add column if not exists full_name text,
  add column if not exists email text;

update public.profiles p
set full_name = coalesce(
      nullif(trim(p.full_name),''),
      nullif(trim(u.raw_user_meta_data->>'full_name'),''),
      split_part(u.email,'@',1)
    ),
    email = u.email
from auth.users u
where u.id = p.id;

alter table public.profiles alter column full_name set default '';
alter table public.profiles alter column full_name set not null;
alter table public.profiles alter column email set not null;
create unique index if not exists profiles_email_key on public.profiles(email);

alter table if exists public.profiles drop column if exists display_name cascade;
alter table if exists public.profiles drop column if exists preferences cascade;
alter table if exists public.profiles drop column if exists updated_at cascade;


-- Projeto, cronologia, planos mensais, pagamentos e auditoria de notificações.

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



alter table public.monthly_plan_subscriptions
 add column if not exists proposal_version integer not null default 1;
alter table public.monthly_plan_responses
 add column if not exists proposal_version integer not null default 1;
create unique index if not exists monthly_plan_responses_one_per_version_idx
 on public.monthly_plan_responses(subscription_id,proposal_version);

create or replace function public.bump_monthly_plan_proposal_version()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if new.status='Proposta enviada' and old.status is distinct from new.status then
  new.proposal_version:=old.proposal_version+1;
 end if;
 return new;
end;
$$;
revoke all on function public.bump_monthly_plan_proposal_version() from public,anon,authenticated;
drop trigger if exists monthly_plan_bump_proposal_version on public.monthly_plan_subscriptions;
create trigger monthly_plan_bump_proposal_version before update of status on public.monthly_plan_subscriptions
 for each row execute function public.bump_monthly_plan_proposal_version();

drop policy if exists "client responds to own monthly plan offer" on public.monthly_plan_responses;
create policy "client responds to own monthly plan offer" on public.monthly_plan_responses
 for insert to authenticated with check (
  client_id=(select auth.uid()) and not (select public.is_vibe_admin())
  and exists(select 1 from public.monthly_plan_subscriptions s
    where s.id=subscription_id and s.client_id=(select auth.uid())
      and s.status='Proposta enviada' and s.monthly_price is not null
      and s.proposal_version=monthly_plan_responses.proposal_version)
 );

create or replace function public.apply_monthly_plan_payment()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update public.monthly_plan_subscriptions
 set billing_status='Pago',last_paid_at=new.paid_at,
     next_billing_date=coalesce((new.period_end+1)::date,(next_billing_date+interval '1 month')::date,(new.paid_at::date+interval '1 month')::date),
     updated_at=now()
 where id=new.subscription_id;
 return new;
end;
$$;
revoke all on function public.apply_monthly_plan_payment() from public,anon,authenticated;



create table if not exists public.notification_delivery_logs (
 id uuid primary key default gen_random_uuid(),
 notification_id uuid references public.project_notifications(id) on delete set null,
 client_id uuid not null references auth.users(id) on delete cascade,
 channel text not null check(channel in ('push','email')),
 status text not null check(status in ('sent','error','not_configured','no_subscription','no_email')),
 provider_reference text not null default '',
 error_code text not null default '',
 attempted_at timestamptz not null default now()
);
create index if not exists notification_delivery_logs_attempted_idx on public.notification_delivery_logs(attempted_at desc);
alter table public.notification_delivery_logs enable row level security;
drop policy if exists "admin reads notification delivery logs" on public.notification_delivery_logs;
create policy "admin reads notification delivery logs" on public.notification_delivery_logs
 for select to authenticated using ((select public.is_vibe_admin()));
revoke all on public.notification_delivery_logs from public,anon;
grant select on public.notification_delivery_logs to authenticated;

create or replace function public.touch_monthly_plan_updated_at()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin new.updated_at:=now(); return new; end;
$$;
revoke all on function public.touch_monthly_plan_updated_at() from public,anon,authenticated;
drop trigger if exists monthly_plan_touch_updated_at on public.monthly_plan_subscriptions;
create trigger monthly_plan_touch_updated_at before update on public.monthly_plan_subscriptions
 for each row execute function public.touch_monthly_plan_updated_at();

do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notification_delivery_logs') then
   alter publication supabase_realtime add table public.notification_delivery_logs;
  end if;
 end if;
end;
$$;



drop policy if exists "admin add project timeline events" on public.project_timeline;
create policy "admin add project timeline events" on public.project_timeline
 for insert to authenticated with check (
  (select public.is_vibe_admin())
  and actor_id=(select auth.uid()) and actor_role='admin'
  and exists(select 1 from public.projects p where p.id=project_timeline.project_id and p.client_id=project_timeline.client_id)
 );

create or replace function public.validate_monthly_plan_owner()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare project_client uuid; request_client uuid;
begin
 if new.project_id is not null then
  select client_id into project_client from public.projects where id=new.project_id;
  if project_client is null or project_client<>new.client_id then
   raise exception 'O projeto selecionado não pertence ao cliente desta proposta.';
  end if;
 end if;
 if new.plan_request_id is not null then
  select client_id into request_client from public.client_plan_requests where id=new.plan_request_id;
  if request_client is null or request_client<>new.client_id then
   raise exception 'O pedido de plano selecionado não pertence a este cliente.';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function public.validate_monthly_plan_owner() from public,anon,authenticated;
drop trigger if exists monthly_plan_validate_owner on public.monthly_plan_subscriptions;
create trigger monthly_plan_validate_owner before insert or update of client_id,project_id,plan_request_id on public.monthly_plan_subscriptions
 for each row execute function public.validate_monthly_plan_owner();

create or replace function public.apply_monthly_plan_payment()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update public.monthly_plan_subscriptions
 set billing_status='Pago',last_paid_at=new.paid_at,
     next_billing_date=coalesce((new.period_end+1)::date,(next_billing_date+interval '1 month')::date,(new.paid_at::date+interval '1 month')::date),
     updated_at=now()
 where id=new.subscription_id;
 return new;
end;
$$;
revoke all on function public.apply_monthly_plan_payment() from public,anon,authenticated;



-- Ajustes finais: pedido de plano sem mensagens duplicadas e notificações únicas por atualização.

drop trigger if exists client_plan_request_auto_message on public.client_plan_requests;
drop function if exists public.create_plan_chat_message();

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
 return new;
end;
$$;
revoke all on function public.apply_monthly_plan_response() from public,anon,authenticated;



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
  values(new.client_id,null,'__plan__/'||new.id::text||'/'||gen_random_uuid()::text,event_title,new.plan_name,event_description,false);
 end if;
 return new;
end;
$$;
revoke all on function public.log_monthly_plan_change() from public,anon,authenticated;



-- Índices adicionais das novas chaves estrangeiras.

create index if not exists monthly_plan_payments_recorded_by_idx on public.monthly_plan_payments(recorded_by);
create index if not exists monthly_plan_responses_client_id_idx on public.monthly_plan_responses(client_id);
create index if not exists monthly_plan_subscriptions_created_by_idx on public.monthly_plan_subscriptions(created_by);
create index if not exists monthly_plan_subscriptions_plan_request_id_idx on public.monthly_plan_subscriptions(plan_request_id);
create index if not exists monthly_plan_subscriptions_project_id_idx on public.monthly_plan_subscriptions(project_id);
create index if not exists notification_delivery_logs_client_id_idx on public.notification_delivery_logs(client_id);
create index if not exists notification_delivery_logs_notification_id_idx on public.notification_delivery_logs(notification_id);
create index if not exists project_timeline_actor_id_idx on public.project_timeline(actor_id);



-- Registar as entregas de ficheiros na cronologia do projeto.

create or replace function public.notify_project_timeline_event()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare project_title text;
begin
 if not new.visible_to_client or new.event_type='delivery' then return new; end if;
 select p.title into project_title from public.projects p where p.id=new.project_id;
 insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message,is_read)
 values(new.client_id,new.project_id,'__event__/'||new.id::text,new.title,coalesce(project_title,'Projeto'),
        coalesce(nullif(new.description,''),new.title),false);
 return new;
end;
$$;
revoke all on function public.notify_project_timeline_event() from public,anon,authenticated;

create or replace function public.notify_client_of_project_file()
returns trigger language plpgsql security definer set search_path=public as $$
declare
 v_client_id uuid;
 v_project_id uuid;
 v_project_title text;
 v_file_name text;
 v_notification_id uuid;
begin
 if not public.is_vibe_admin() then return new; end if;
 if new.bucket_id <> 'vibe-client-files' then return new; end if;
 if array_length(string_to_array(new.name, '/'), 1) <> 3 then return new; end if;
 begin
  v_client_id := split_part(new.name, '/', 1)::uuid;
  v_project_id := split_part(new.name, '/', 2)::uuid;
 exception when invalid_text_representation then return new;
 end;
 select p.title into v_project_title from public.projects p where p.id=v_project_id and p.client_id=v_client_id;
 if not found then return new; end if;
 v_file_name := split_part(new.name, '/', 3);
 insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message)
 values(v_client_id,v_project_id,new.name,v_file_name,v_project_title,
        'A Vibe Digital enviou um novo ficheiro para o teu projeto.')
 on conflict(file_path) do nothing returning id into v_notification_id;
 if v_notification_id is not null then
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,visible_to_client,metadata)
  values(v_project_id,v_client_id,auth.uid(),'admin','delivery','Novo ficheiro disponível',
         'A Vibe Digital disponibilizou «'||v_file_name||'» nos materiais do projeto.',
         true,jsonb_build_object('file_path',new.name,'file_name',v_file_name));
 end if;
 return new;
end;
$$;
revoke all on function public.notify_client_of_project_file() from public,anon,authenticated;



-- Mostrar respostas às propostas mensais no chat da administração.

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



-- Notificações mais claras para alterações de planos e pagamentos.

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

