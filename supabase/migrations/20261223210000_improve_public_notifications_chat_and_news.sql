-- Melhorias de notificacoes, chat e publicacoes
alter table public.public_news add column if not exists image_path text not null default '';
create index if not exists public_quote_requests_created_at_idx on public.public_quote_requests(created_at desc);
create index if not exists visitor_chat_threads_updated_at_idx on public.visitor_chat_threads(updated_at desc);
create index if not exists visitor_chat_messages_thread_created_idx on public.visitor_chat_messages(thread_id,created_at);
create index if not exists project_change_requests_created_at_idx on public.project_change_requests(created_at desc);
create index if not exists project_public_tracking_code_idx on public.project_public_tracking(tracking_code);

create or replace function private.touch_visitor_chat_thread()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.visitor_chat_threads set updated_at=now() where id=new.thread_id;
 return new;
end $$;
revoke all on function private.touch_visitor_chat_thread() from public,anon,authenticated;
drop trigger if exists touch_visitor_chat_thread on public.visitor_chat_messages;
create trigger touch_visitor_chat_thread after insert on public.visitor_chat_messages
for each row execute function private.touch_visitor_chat_thread();

-- As conversas dos visitantes usam uma chave privada por conversa. A consulta
-- ao header e avaliada uma vez por operacao, melhorando o desempenho do RLS.
drop policy if exists "Visitors create threads with private key" on public.visitor_chat_threads;
create policy "Visitors create threads with private key" on public.visitor_chat_threads
for insert to anon with check (
 access_key::text = (select current_setting('request.headers',true)::json->>'x-vibe-chat-key')
 and length(trim(visitor_name)) between 2 and 120
 and length(trim(visitor_email)) between 5 and 254
);
drop policy if exists "Visitors read own thread with private key" on public.visitor_chat_threads;
create policy "Visitors read own thread with private key" on public.visitor_chat_threads
for select to anon using (
 access_key::text = (select current_setting('request.headers',true)::json->>'x-vibe-chat-key')
);
drop policy if exists "Visitors read own chat messages" on public.visitor_chat_messages;
create policy "Visitors read own chat messages" on public.visitor_chat_messages
for select to anon using (
 exists(select 1 from public.visitor_chat_threads t
 where t.id=thread_id and t.access_key::text=(select current_setting('request.headers',true)::json->>'x-vibe-chat-key'))
);
drop policy if exists "Visitors send own chat messages" on public.visitor_chat_messages;
create policy "Visitors send own chat messages" on public.visitor_chat_messages
for insert to anon with check (
 sender_role='visitor' and exists(select 1 from public.visitor_chat_threads t
 where t.id=thread_id and t.access_key::text=(select current_setting('request.headers',true)::json->>'x-vibe-chat-key'))
);

drop policy if exists "Public can read a project with its code" on public.project_public_tracking;
create policy "Public can read a project with its code" on public.project_public_tracking
for select to anon using (
 tracking_code=(select current_setting('request.headers',true)::json->>'x-vibe-project-code')
);
drop policy if exists "Visitors submit change requests with project code" on public.project_change_requests;
create policy "Visitors submit change requests with project code" on public.project_change_requests
for insert to anon with check (
 project_code=(select current_setting('request.headers',true)::json->>'x-vibe-project-code')
 and length(trim(customer_name)) between 2 and 120
 and length(trim(customer_email)) between 5 and 254
 and length(trim(details)) between 10 and 4000
);
