create or replace function public.log_vibe_file_upload(p_client_id uuid, p_file_path text)
returns void
language plpgsql
security definer
set search_path=''
as $function$
begin
 if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
 if not public.is_vibe_admin() and p_client_id <> auth.uid() then
  raise exception 'Não tens permissão para registar este ficheiro.';
 end if;
 if not exists(
  select 1 from storage.objects
  where bucket_id='vibe-client-files'
   and name=p_file_path
   and split_part(name,'/',1)=p_client_id::text
 ) then
  raise exception 'O ficheiro não foi encontrado na pasta do cliente.';
 end if;
 insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
 values(auth.uid(),p_client_id,'file',
  'Foi enviado um ficheiro: '||split_part(p_file_path,'/',2),
  'file','Foi enviado um ficheiro: '||split_part(p_file_path,'/',2));
end;
$function$;

create or replace function public.submit_vibe_approval(p_post_id uuid, p_decision text, p_comment text default '')
returns void
language plpgsql
security definer
set search_path=''
as $function$
declare
 v_client uuid := auth.uid();
begin
 if v_client is null then raise exception 'É necessário iniciar sessão.'; end if;
 if p_decision not in ('Aprovado','Alterações pedidas') then
  raise exception 'Decisão inválida.';
 end if;
 if not exists(
  select 1 from public.content_posts
  where id=p_post_id and client_id=v_client
 ) then
  raise exception 'Este conteúdo não pertence à tua conta.';
 end if;
 insert into public.content_approvals(post_id,client_id,decision,comment)
 values(p_post_id,v_client,p_decision,coalesce(p_comment,''));
 update public.content_posts set status=p_decision
 where id=p_post_id and client_id=v_client;
end;
$function$;
