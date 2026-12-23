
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
  v_client:=NEW.client_id; v_type:='approval';
  v_description:='O cliente enviou uma decisão: '||NEW.decision;
 else
  if TG_OP='DELETE' then return OLD; else return NEW; end if;
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),v_client,v_type,v_description,v_type,v_description);
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end;
$$;
