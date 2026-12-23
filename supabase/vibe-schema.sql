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
