-- Centro de Ficheiros: pastas reais e documentos associados a um único cliente.
-- As pastas e os documentos são protegidos por RLS; o Storage continua privado.

create table if not exists public.client_file_folders (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.profiles(id) on delete cascade,
 parent_id uuid null,
 name text not null check (length(btrim(name)) between 1 and 80 and name !~ '[/\\\\]'),
 created_by uuid null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz null,
 unique (id, client_id),
 constraint client_file_folders_parent_same_client_fk
  foreign key (parent_id, client_id) references public.client_file_folders(id, client_id) on delete restrict
);

create unique index if not exists client_file_folders_unique_root_name
 on public.client_file_folders (client_id, lower(name))
 where parent_id is null and deleted_at is null;
create unique index if not exists client_file_folders_unique_child_name
 on public.client_file_folders (client_id, parent_id, lower(name))
 where parent_id is not null and deleted_at is null;
create index if not exists client_file_folders_client_parent_idx
 on public.client_file_folders(client_id,parent_id) where deleted_at is null;

create table if not exists public.client_file_documents (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.profiles(id) on delete cascade,
 folder_id uuid null,
 storage_path text not null unique,
 name text not null,
 mimetype text not null default 'application/octet-stream',
 size bigint not null default 0 check (size >= 0),
 created_by uuid null references auth.users(id),
 created_at timestamptz not null default now(),
 deleted_at timestamptz null,
 constraint client_file_documents_folder_same_client_fk
  foreign key (folder_id, client_id) references public.client_file_folders(id, client_id) on delete restrict,
 constraint client_file_documents_storage_path_tenant_check
  check (storage_path like client_id::text || '/%')
);
create index if not exists client_file_documents_client_folder_idx
 on public.client_file_documents(client_id,folder_id,created_at desc) where deleted_at is null;

alter table public.client_file_folders enable row level security;
alter table public.client_file_documents enable row level security;

drop policy if exists "client file folders read own or admin" on public.client_file_folders;
create policy "client file folders read own or admin" on public.client_file_folders
 for select to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "client file folders insert own or admin" on public.client_file_folders;
create policy "client file folders insert own or admin" on public.client_file_folders
 for insert to authenticated with check (
  (client_id=(select auth.uid()) and created_by=(select auth.uid())) or (select public.is_vibe_admin())
);
drop policy if exists "client file folders update own or admin" on public.client_file_folders;
create policy "client file folders update own or admin" on public.client_file_folders
 for update to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()))
 with check (client_id=(select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "client file folders delete own or admin" on public.client_file_folders;
create policy "client file folders delete own or admin" on public.client_file_folders
 for delete to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));

drop policy if exists "client file documents read own or admin" on public.client_file_documents;
create policy "client file documents read own or admin" on public.client_file_documents
 for select to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "client file documents insert own or admin" on public.client_file_documents;
create policy "client file documents insert own or admin" on public.client_file_documents
 for insert to authenticated with check (
  (client_id=(select auth.uid()) and (created_by is null or created_by=(select auth.uid()))) or (select public.is_vibe_admin())
);
drop policy if exists "client file documents update own or admin" on public.client_file_documents;
create policy "client file documents update own or admin" on public.client_file_documents
 for update to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()))
 with check (client_id=(select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "client file documents delete own or admin" on public.client_file_documents;
create policy "client file documents delete own or admin" on public.client_file_documents
 for delete to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));

grant select,insert,update,delete on public.client_file_folders to authenticated;
grant select,insert,update,delete on public.client_file_documents to authenticated;

-- Migra os antigos marcadores .vibe-folder para pastas reais, preservando a hierarquia.
do $$
declare marker record; parts text[]; parent_uuid uuid; current_uuid uuid; level integer; folder_name text;
begin
 for marker in
  select name from storage.objects
  where bucket_id='vibe-client-files' and name like '%/.vibe-folder'
  order by array_length(string_to_array(name,'/'),1), name
 loop
  parts := string_to_array(marker.name,'/');
  if array_length(parts,1) < 3 then continue; end if;
  if not exists(select 1 from public.profiles p where p.id::text=parts[1]) then continue; end if;
  parent_uuid := null;
  for level in 2..array_length(parts,1)-1 loop
   folder_name := parts[level];
   select id into current_uuid from public.client_file_folders
    where client_id=parts[1]::uuid and parent_id is not distinct from parent_uuid
      and lower(name)=lower(folder_name) and deleted_at is null limit 1;
   if current_uuid is null then
    insert into public.client_file_folders(client_id,parent_id,name,created_by)
    values(parts[1]::uuid,parent_uuid,folder_name,null)
    on conflict do nothing returning id into current_uuid;
    if current_uuid is null then
     select id into current_uuid from public.client_file_folders
      where client_id=parts[1]::uuid and parent_id is not distinct from parent_uuid
       and lower(name)=lower(folder_name) and deleted_at is null limit 1;
    end if;
   end if;
   parent_uuid := current_uuid;
   current_uuid := null;
  end loop;
 end loop;
end $$;

-- Importa documentos existentes; os marcadores de pastas nunca são tratados como ficheiros.
insert into public.client_file_documents(client_id,storage_path,name,mimetype,size,created_at)
select split_part(o.name,'/',1)::uuid, o.name, regexp_replace(o.name,'^.*/',''),
       coalesce(o.metadata->>'mimetype','application/octet-stream'),
       coalesce((o.metadata->>'size')::bigint,0), o.created_at
from storage.objects o
join public.profiles p on p.id::text=split_part(o.name,'/',1)
where o.bucket_id='vibe-client-files'
  and regexp_replace(o.name,'^.*/','') <> '.vibe-folder'
on conflict(storage_path) do nothing;


-- Permite que cada cliente registe apenas a sua própria atividade.
drop policy if exists "activity insert own or admin" on public.activity_logs;
create policy "activity insert own or admin" on public.activity_logs
 for insert to authenticated
 with check (
  (client_id=(select auth.uid()) and actor_id=(select auth.uid()))
  or (select public.is_vibe_admin())
);
grant insert on public.activity_logs to authenticated;

-- O registo de atividade valida o utilizador e o prefixo do cliente antes de escrever.
create or replace function public.log_vibe_file_upload(p_client_id uuid, p_file_path text)
returns void
language plpgsql
security invoker
set search_path to ''
as $function$
begin
 if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
 if p_client_id is null or p_file_path is null
    or split_part(p_file_path,'/',1) <> p_client_id::text then
  raise exception 'Caminho de ficheiro inválido para este cliente.';
 end if;
 if not public.is_vibe_admin() and p_client_id <> auth.uid() then
  raise exception 'Não tens permissão para registar este ficheiro.';
 end if;
 if not exists(
  select 1 from storage.objects
  where bucket_id='vibe-client-files' and name=p_file_path
    and split_part(name,'/',1)=p_client_id::text
 ) then
  raise exception 'O ficheiro não foi encontrado na pasta do cliente.';
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),p_client_id,'file',
  'Foi enviado um ficheiro: '||regexp_replace(p_file_path,'^.*/',''),
  'file','Foi enviado um ficheiro: '||regexp_replace(p_file_path,'^.*/',''));
end;
$function$;
revoke all on function public.log_vibe_file_upload(uuid,text) from public, anon;
grant execute on function public.log_vibe_file_upload(uuid,text) to authenticated;
