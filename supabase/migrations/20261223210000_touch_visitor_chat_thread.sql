-- Mantém a lista de conversas ordenada pela mensagem mais recente.
create or replace function private.touch_visitor_chat_thread()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.visitor_chat_threads
  set updated_at = now()
  where id = new.thread_id;
  return new;
end;
$$;

revoke all on function private.touch_visitor_chat_thread() from public, anon, authenticated;
drop trigger if exists touch_visitor_chat_thread on public.visitor_chat_messages;
create trigger touch_visitor_chat_thread
after insert on public.visitor_chat_messages
for each row execute function private.touch_visitor_chat_thread();