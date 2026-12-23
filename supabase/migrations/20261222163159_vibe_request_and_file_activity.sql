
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
 elsif TG_TABLE_NAME = 'contact_requests' then
  v_client:=null; v_type:='request';
  v_description:='Novo pedido de contacto de '||NEW.name;
 else
  if TG_OP='DELETE' then return OLD; else return NEW; end if;
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),v_client,v_type,v_description,v_type,v_description);
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end;
$$;
drop trigger if exists vibe_request_activity on public.contact_requests;
create trigger vibe_request_activity after insert on public.contact_requests
 for each row execute function public.log_vibe_activity();

create or replace function public.log_vibe_file_upload(p_client_id uuid,p_file_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
 if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
 if not public.is_vibe_admin() and p_client_id <> auth.uid() then
  raise exception 'Não tens permissão para registar este ficheiro.';
 end if;
 if not exists(select 1 from storage.objects where bucket_id='vibe-client-files' and name=p_file_path and split_part(name,'/',1)=p_client_id::text) then
  raise exception 'O ficheiro não foi encontrado na pasta do cliente.';
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),p_client_id,'file','Foi enviado um ficheiro: '||split_part(p_file_path,'/',2),'file','Foi enviado um ficheiro: '||split_part(p_file_path,'/',2));
end;
$$;
revoke all on function public.log_vibe_file_upload(uuid,text) from public;
grant execute on function public.log_vibe_file_upload(uuid,text) to authenticated;
