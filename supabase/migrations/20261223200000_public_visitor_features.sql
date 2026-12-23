-- Funcionalidades públicas: orçamentos, chat, estado de projetos, alterações e novidades.
create extension if not exists pgcrypto;

create table if not exists public.public_quote_requests (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 email text not null,
 business text not null default '',
 service text not null,
 budget text not null default '',
 deadline text not null default '',
 details text not null,
 status text not null default 'Novo',
 created_at timestamptz not null default now()
);
alter table public.public_quote_requests enable row level security;
drop policy if exists "Admins manage public quote requests" on public.public_quote_requests;
create policy "Admins manage public quote requests" on public.public_quote_requests for all to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
grant select, update, delete on public.public_quote_requests to authenticated;
grant insert on public.public_quote_requests to anon, authenticated;

create table if not exists public.visitor_chat_threads (
 id uuid primary key default gen_random_uuid(),
 access_key uuid not null default gen_random_uuid(),
 visitor_name text not null,
 visitor_email text not null,
 status text not null default 'Aberta',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.visitor_chat_messages (
 id uuid primary key default gen_random_uuid(),
 thread_id uuid not null references public.visitor_chat_threads(id) on delete cascade,
 sender_role text not null check(sender_role in ('visitor','admin')),
 body text not null check(length(body) between 1 and 4000),
 created_at timestamptz not null default now()
);
alter table public.visitor_chat_threads enable row level security;
alter table public.visitor_chat_messages enable row level security;
drop policy if exists "Admins manage visitor chat threads" on public.visitor_chat_threads;
create policy "Admins manage visitor chat threads" on public.visitor_chat_threads for all to authenticated using(public.is_vibe_admin()) with check(public.is_vibe_admin());
drop policy if exists "Admins manage visitor chat messages" on public.visitor_chat_messages;
create policy "Admins manage visitor chat messages" on public.visitor_chat_messages for all to authenticated using(public.is_vibe_admin()) with check(public.is_vibe_admin());
grant select, update, delete on public.visitor_chat_threads to authenticated;
grant select, insert, update, delete on public.visitor_chat_messages to authenticated;

create or replace function public.visitor_chat_start(p_name text,p_email text,p_body text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare t public.visitor_chat_threads;
begin
 if length(trim(coalesce(p_name,'')))<2 or length(trim(coalesce(p_email,'')))<5 or length(trim(coalesce(p_body,'')))<1 or length(p_body)>4000 then
  raise exception 'Preenche o nome, email e mensagem.';
 end if;
 insert into visitor_chat_threads(visitor_name,visitor_email) values(trim(p_name),lower(trim(p_email))) returning * into t;
 insert into visitor_chat_messages(thread_id,sender_role,body) values(t.id,'visitor',trim(p_body));
 return jsonb_build_object('thread_id',t.id,'access_key',t.access_key);
end $$;
create or replace function public.visitor_chat_send(p_thread uuid,p_key uuid,p_body text)
returns boolean language plpgsql security definer set search_path=public as $$
declare t visitor_chat_threads;
begin
 if length(trim(coalesce(p_body,'')))<1 or length(p_body)>4000 then raise exception 'Mensagem inválida.'; end if;
 select * into t from visitor_chat_threads where id=p_thread and access_key=p_key and status='Aberta' for update;
 if not found then raise exception 'Conversa não encontrada ou encerrada.'; end if;
 insert into visitor_chat_messages(thread_id,sender_role,body) values(t.id,'visitor',trim(p_body));
 update visitor_chat_threads set updated_at=now() where id=t.id;
 return true;
end $$;
create or replace function public.visitor_chat_read(p_thread uuid,p_key uuid)
returns table(id uuid,sender_role text,body text,created_at timestamptz)
language sql security definer set search_path=public as $$
 select m.id,m.sender_role,m.body,m.created_at from visitor_chat_messages m
 join visitor_chat_threads t on t.id=m.thread_id
 where t.id=p_thread and t.access_key=p_key order by m.created_at asc;
$$;
grant execute on function public.visitor_chat_start(text,text,text) to anon,authenticated;
grant execute on function public.visitor_chat_send(uuid,uuid,text) to anon,authenticated;
grant execute on function public.visitor_chat_read(uuid,uuid) to anon,authenticated;

alter table public.projects add column if not exists public_tracking_code text;
alter table public.projects alter column public_tracking_code set default upper(substr(encode(gen_random_bytes(6),'hex'),1,10));
update public.projects set public_tracking_code=upper(substr(encode(gen_random_bytes(6),'hex'),1,10)) where public_tracking_code is null;
create unique index if not exists projects_public_tracking_code_idx on public.projects(public_tracking_code);
create or replace function public.public_project_status(p_code text)
returns table(project_title text,project_status text)
language sql security definer set search_path=public as $
 select p.title,p.status from public.projects p
 where upper(p.public_tracking_code)=upper(trim(p_code)) limit 1;
$$;
grant execute on function public.public_project_status(text) to anon,authenticated;

create table if not exists public.project_change_requests (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 customer_name text not null,
 customer_email text not null,
 details text not null,
 status text not null default 'Novo',
 created_at timestamptz not null default now()
);
alter table public.project_change_requests enable row level security;
drop policy if exists "Admins manage project change requests" on public.project_change_requests;
create policy "Admins manage project change requests" on public.project_change_requests for all to authenticated using(public.is_vibe_admin()) with check(public.is_vibe_admin());
grant select,update,delete on public.project_change_requests to authenticated;
create or replace function public.public_project_change_request(p_code text,p_name text,p_email text,p_details text)
returns boolean language plpgsql security definer set search_path=public as $$
declare pid uuid;
begin
 if length(trim(coalesce(p_name,'')))<2 or length(trim(coalesce(p_email,'')))<5 or length(trim(coalesce(p_details,'')))<10 or length(p_details)>4000 then raise exception 'Preenche todos os campos obrigatórios.'; end if;
 select id into pid from projects where upper(public_tracking_code)=upper(trim(p_code)) and coalesce(archived_at,null) is null limit 1;
 if pid is null then raise exception 'Código de projeto inválido.'; end if;
 insert into project_change_requests(project_id,customer_name,customer_email,details) values(pid,trim(p_name),lower(trim(p_email)),trim(p_details));
 return true;
end $$;
grant execute on function public.public_project_change_request(text,text,text,text) to anon,authenticated;

create table if not exists public.public_news (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 summary text not null default '',
 body text not null default '',
 is_published boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.public_news enable row level security;
drop policy if exists "Public read published news" on public.public_news;
create policy "Public read published news" on public.public_news for select to anon,authenticated using(is_published=true);
drop policy if exists "Admins manage public news" on public.public_news;
create policy "Admins manage public news" on public.public_news for all to authenticated using(public.is_vibe_admin()) with check(public.is_vibe_admin());
grant select on public.public_news to anon,authenticated;
grant insert,update,delete on public.public_news to authenticated;

-- Realtime para os avisos do painel de administração.
alter table public.public_quote_requests replica identity full;
alter table public.visitor_chat_threads replica identity full;
alter table public.project_change_requests replica identity full;
do $$ begin
 alter publication supabase_realtime add table public.public_quote_requests;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
 alter publication supabase_realtime add table public.visitor_chat_threads;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
 alter publication supabase_realtime add table public.visitor_chat_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
 alter publication supabase_realtime add table public.project_change_requests;
exception when duplicate_object then null; when undefined_object then null; end $$;
