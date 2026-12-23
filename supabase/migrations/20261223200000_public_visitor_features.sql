-- Funcionalidades públicas com RLS e chaves de acesso por pedido.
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
 access_key uuid not null,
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
drop policy if exists "Visitors create threads with private key" on public.visitor_chat_threads;
create policy "Visitors create threads with private key" on public.visitor_chat_threads for insert to anon,authenticated with check (
 access_key::text = (current_setting('request.headers',true)::json->>'x-vibe-chat-key')
 and length(trim(visitor_name)) between 2 and 120
 and length(trim(visitor_email)) between 5 and 254
);
drop policy if exists "Visitors read own thread with private key" on public.visitor_chat_threads;
create policy "Visitors read own thread with private key" on public.visitor_chat_threads for select to anon,authenticated using (
 access_key::text = (current_setting('request.headers',true)::json->>'x-vibe-chat-key')
);
drop policy if exists "Admins manage visitor chat messages" on public.visitor_chat_messages;
create policy "Admins manage visitor chat messages" on public.visitor_chat_messages for all to authenticated using(public.is_vibe_admin()) with check(public.is_vibe_admin());
drop policy if exists "Visitors read own chat messages" on public.visitor_chat_messages;
create policy "Visitors read own chat messages" on public.visitor_chat_messages for select to anon,authenticated using (
 exists(select 1 from public.visitor_chat_threads t where t.id=thread_id and t.access_key::text=(current_setting('request.headers',true)::json->>'x-vibe-chat-key'))
);
drop policy if exists "Visitors send own chat messages" on public.visitor_chat_messages;
create policy "Visitors send own chat messages" on public.visitor_chat_messages for insert to anon,authenticated with check (
 sender_role='visitor' and exists(select 1 from public.visitor_chat_threads t where t.id=thread_id and t.access_key::text=(current_setting('request.headers',true)::json->>'x-vibe-chat-key'))
);
grant select,insert on public.visitor_chat_threads to anon;
grant select,insert on public.visitor_chat_messages to anon;
grant select,update,delete on public.visitor_chat_threads to authenticated;
grant select,insert,update,delete on public.visitor_chat_messages to authenticated;

alter table public.projects add column if not exists public_tracking_code text;
alter table public.projects alter column public_tracking_code set default upper(substr(encode(gen_random_bytes(6),'hex'),1,10));
update public.projects set public_tracking_code=upper(substr(encode(gen_random_bytes(6),'hex'),1,10)) where public_tracking_code is null;
create unique index if not exists projects_public_tracking_code_idx on public.projects(public_tracking_code);

create table if not exists public.project_public_tracking (
 project_id uuid primary key references public.projects(id) on delete cascade,
 tracking_code text not null unique,
 project_title text not null,
 project_status text not null,
 updated_at timestamptz not null default now(),
 unique(project_id,tracking_code)
);
alter table public.project_public_tracking enable row level security;
drop policy if exists "Public can read a project with its code" on public.project_public_tracking;
create policy "Public can read a project with its code" on public.project_public_tracking for select to anon,authenticated using (
 tracking_code=(current_setting('request.headers',true)::json->>'x-vibe-project-code')
);
drop policy if exists "Admins manage project tracking" on public.project_public_tracking;
create policy "Admins manage project tracking" on public.project_public_tracking for all to authenticated using(public.is_vibe_admin()) with check(public.is_vibe_admin());
grant select on public.project_public_tracking to anon,authenticated;
grant insert,update,delete on public.project_public_tracking to authenticated;

create schema if not exists private;
revoke all on schema private from public,anon,authenticated;
create or replace function private.sync_project_public_tracking()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  delete from public.project_public_tracking where project_id=old.id;
  return old;
 end if;
 if new.archived_at is not null then
  delete from public.project_public_tracking where project_id=new.id;
  return new;
 end if;
 insert into public.project_public_tracking(project_id,tracking_code,project_title,project_status,updated_at)
 values(new.id,new.public_tracking_code,new.title,new.status,now())
 on conflict(project_id) do update set tracking_code=excluded.tracking_code,project_title=excluded.project_title,project_status=excluded.project_status,updated_at=now();
 return new;
end $$;
revoke all on function private.sync_project_public_tracking() from public,anon,authenticated;
drop trigger if exists sync_project_public_tracking on public.projects;
create trigger sync_project_public_tracking after insert or update of title,status,archived_at,public_tracking_code or delete on public.projects for each row execute function private.sync_project_public_tracking();
insert into public.project_public_tracking(project_id,tracking_code,project_title,project_status)
select id,public_tracking_code,title,status from public.projects where archived_at is null
on conflict(project_id) do update set tracking_code=excluded.tracking_code,project_title=excluded.project_title,project_status=excluded.project_status,updated_at=now();

create table if not exists public.project_change_requests (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 project_code text not null,
 customer_name text not null,
 customer_email text not null,
 details text not null,
 status text not null default 'Novo',
 created_at timestamptz not null default now(),
 constraint project_change_requests_code_fk foreign key(project_id,project_code) references public.project_public_tracking(project_id,tracking_code)
);
alter table public.project_change_requests enable row level security;
drop policy if exists "Admins manage project change requests" on public.project_change_requests;
create policy "Admins manage project change requests" on public.project_change_requests for all to authenticated using(public.is_vibe_admin()) with check(public.is_vibe_admin());
drop policy if exists "Visitors submit change requests with project code" on public.project_change_requests;
create policy "Visitors submit change requests with project code" on public.project_change_requests for insert to anon,authenticated with check (
 project_code=(current_setting('request.headers',true)::json->>'x-vibe-project-code')
 and length(trim(customer_name)) between 2 and 120
 and length(trim(customer_email)) between 5 and 254
 and length(trim(details)) between 10 and 4000
);
grant select,update,delete on public.project_change_requests to authenticated;
grant insert on public.project_change_requests to anon,authenticated;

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

alter table public.public_quote_requests replica identity full;
alter table public.visitor_chat_threads replica identity full;
alter table public.visitor_chat_messages replica identity full;
alter table public.project_change_requests replica identity full;
do $$ begin alter publication supabase_realtime add table public.public_quote_requests; exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.visitor_chat_threads; exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.visitor_chat_messages; exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.project_change_requests; exception when duplicate_object then null; when undefined_object then null; end $$;
