
alter table public.activity_logs add column if not exists event_type text;
alter table public.activity_logs add column if not exists description text;
update public.activity_logs
set event_type = coalesce(event_type,event,'activity'),
    description = coalesce(description,details,event,'Atividade registada')
where event_type is null or description is null;
create or replace function public.log_vibe_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_client uuid;
  v_description text;
  v_type text;
begin
  if TG_TABLE_NAME = 'projects' then
    v_client := coalesce(NEW.client_id, OLD.client_id);
    v_type := 'project';
    v_description := case TG_OP
      when 'INSERT' then 'Foi criado o projeto: ' || NEW.title
      when 'UPDATE' then 'O projeto foi atualizado: ' || NEW.title
      else 'Foi removido o projeto: ' || OLD.title end;
  elsif TG_TABLE_NAME = 'content_posts' then
    v_client := coalesce(NEW.client_id, OLD.client_id);
    v_type := 'content';
    v_description := case TG_OP
      when 'INSERT' then 'Foi adicionado o conteúdo: ' || NEW.title
      when 'UPDATE' then 'O conteúdo foi atualizado: ' || NEW.title || ' (' || NEW.status || ')'
      else 'Foi removido o conteúdo: ' || OLD.title end;
  elsif TG_TABLE_NAME = 'content_approvals' then
    v_client := coalesce(NEW.client_id, OLD.client_id);
    v_type := 'approval';
    v_description := 'O cliente enviou uma decisão: ' || NEW.decision;
  else
    return case when TG_OP = 'DELETE' then OLD else NEW end;
  end if;
  insert into public.activity_logs(actor_id, client_id, event, details, event_type, description)
  values(auth.uid(), v_client, v_type, v_description, v_type, v_description);
  return case when TG_OP = 'DELETE' then OLD else NEW end;
end;
$$;
