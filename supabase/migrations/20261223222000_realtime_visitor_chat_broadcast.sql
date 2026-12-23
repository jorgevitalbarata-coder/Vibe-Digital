create or replace function private.broadcast_visitor_chat_message()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 v_access_key uuid;
begin
 select access_key into v_access_key
 from public.visitor_chat_threads where id=new.thread_id;
 if v_access_key is not null then
  perform realtime.broadcast_changes(
   'vibe:visitor:'||v_access_key::text,
   tg_op,tg_op,tg_table_name,tg_table_schema,new,old
  );
 end if;
 return new;
end $$;
revoke all on function private.broadcast_visitor_chat_message() from public,anon,authenticated;
drop trigger if exists broadcast_visitor_chat_message on public.visitor_chat_messages;
create trigger broadcast_visitor_chat_message
 after insert on public.visitor_chat_messages
 for each row execute function private.broadcast_visitor_chat_message();
