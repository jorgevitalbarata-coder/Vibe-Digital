create or replace function private.request_header(p_name text)
returns text
language sql
stable
parallel safe
set search_path=''
as $$
 select (pg_catalog.current_setting('request.headers',true)::jsonb ->> p_name)
$$;
grant usage on schema private to anon,authenticated;
revoke all on function private.request_header(text) from public;
grant execute on function private.request_header(text) to anon,authenticated;

drop policy if exists "Visitors create threads with private key" on public.visitor_chat_threads;
create policy "Visitors create threads with private key" on public.visitor_chat_threads
for insert to anon with check (
 access_key::text = private.request_header('x-vibe-chat-key')
 and length(trim(visitor_name)) between 2 and 120
 and length(trim(visitor_email)) between 5 and 254
);
drop policy if exists "Visitors read own thread with private key" on public.visitor_chat_threads;
create policy "Visitors read own thread with private key" on public.visitor_chat_threads
for select to anon using (
 access_key::text = private.request_header('x-vibe-chat-key')
);
drop policy if exists "Visitors read own chat messages" on public.visitor_chat_messages;
create policy "Visitors read own chat messages" on public.visitor_chat_messages
for select to anon using (
 exists(select 1 from public.visitor_chat_threads t
 where t.id=thread_id and t.access_key::text=private.request_header('x-vibe-chat-key'))
);
drop policy if exists "Visitors send own chat messages" on public.visitor_chat_messages;
create policy "Visitors send own chat messages" on public.visitor_chat_messages
for insert to anon with check (
 sender_role='visitor' and exists(select 1 from public.visitor_chat_threads t
 where t.id=thread_id and t.access_key::text=private.request_header('x-vibe-chat-key'))
);

drop policy if exists "Public can read a project with its code" on public.project_public_tracking;
create policy "Public can read a project with its code" on public.project_public_tracking
for select to anon using (
 tracking_code=private.request_header('x-vibe-project-code')
);
drop policy if exists "Visitors submit change requests with project code" on public.project_change_requests;
create policy "Visitors submit change requests with project code" on public.project_change_requests
for insert to anon with check (
 project_code=private.request_header('x-vibe-project-code')
 and length(trim(customer_name)) between 2 and 120
 and length(trim(customer_email)) between 5 and 254
 and length(trim(details)) between 10 and 4000
);
drop policy if exists "Public can read project status history with code" on public.project_public_tracking_history;
create policy "Public can read project status history with code" on public.project_public_tracking_history
for select to anon using (
 tracking_code=private.request_header('x-vibe-project-code')
);
