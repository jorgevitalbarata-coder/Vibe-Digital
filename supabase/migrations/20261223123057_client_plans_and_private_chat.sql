
create table if not exists public.client_plan_requests (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references auth.users(id) on delete cascade,
 plan_code text not null check (plan_code in ('essencial','crescimento','medida')),
 plan_name text not null,
 status text not null default 'Pendente' check (status in ('Pendente','Em conversa','Proposta enviada','Aceite','Recusado')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists client_plan_requests_client_created_idx on public.client_plan_requests(client_id,created_at desc);
alter table public.client_plan_requests enable row level security;
drop policy if exists "clients read own plan requests or admin" on public.client_plan_requests;
create policy "clients read own plan requests or admin" on public.client_plan_requests
 for select to authenticated using ((select auth.uid())=client_id or (select public.is_vibe_admin()));
drop policy if exists "clients create own plan requests" on public.client_plan_requests;
create policy "clients create own plan requests" on public.client_plan_requests
 for insert to authenticated with check (
  (select auth.uid())=client_id and not (select public.is_vibe_admin())
  and status='Pendente' and plan_code in ('essencial','crescimento','medida')
 );
drop policy if exists "admin updates plan requests" on public.client_plan_requests;
create policy "admin updates plan requests" on public.client_plan_requests
 for update to authenticated using ((select public.is_vibe_admin()))
 with check ((select public.is_vibe_admin()));
grant select,insert,update on public.client_plan_requests to authenticated;

create table if not exists public.chat_messages (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references auth.users(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_role text not null check (sender_role in ('client','admin')),
 body text not null check (length(trim(body)) between 1 and 4000),
 plan_request_id uuid references public.client_plan_requests(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists chat_messages_client_created_idx on public.chat_messages(client_id,created_at);
alter table public.chat_messages enable row level security;
drop policy if exists "chat participants read messages" on public.chat_messages;
create policy "chat participants read messages" on public.chat_messages
 for select to authenticated using (client_id=(select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "chat participants send messages" on public.chat_messages;
create policy "chat participants send messages" on public.chat_messages
 for insert to authenticated with check (
  sender_id=(select auth.uid())
  and (
   (sender_role='client' and client_id=(select auth.uid()) and not (select public.is_vibe_admin()))
   or
   (sender_role='admin' and (select public.is_vibe_admin()) and exists(select 1 from auth.users u where u.id=client_id))
  )
 );
grant select,insert on public.chat_messages to authenticated;

create or replace function public.create_plan_chat_message()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.chat_messages(client_id,sender_id,sender_role,body,plan_request_id)
 values(new.client_id,new.client_id,'client',
  'Olá! Tenho interesse no plano '||new.plan_name||'. Gostaria de receber mais informações e uma proposta para o meu projeto.',
  new.id);
 return new;
end;
$$;
drop trigger if exists client_plan_request_auto_message on public.client_plan_requests;
create trigger client_plan_request_auto_message after insert on public.client_plan_requests
 for each row execute function public.create_plan_chat_message();
revoke all on function public.create_plan_chat_message() from public,anon,authenticated;

do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_messages') then
   alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='client_plan_requests') then
   alter publication supabase_realtime add table public.client_plan_requests;
  end if;
 end if;
end $$;
