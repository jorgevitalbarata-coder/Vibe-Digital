
create or replace function public.notify_project_timeline_event()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare project_title text;
begin
 if not new.visible_to_client or new.event_type='delivery' then return new; end if;
 select p.title into project_title from public.projects p where p.id=new.project_id;
 insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message,is_read)
 values(new.client_id,new.project_id,'__event__/'||new.id::text,new.title,coalesce(project_title,'Projeto'),
        coalesce(nullif(new.description,''),new.title),false);
 return new;
end;
$$;
revoke all on function public.notify_project_timeline_event() from public,anon,authenticated;

create or replace function public.notify_client_of_project_file()
returns trigger language plpgsql security definer set search_path=public as $$
declare
 v_client_id uuid;
 v_project_id uuid;
 v_project_title text;
 v_file_name text;
 v_notification_id uuid;
begin
 if not public.is_vibe_admin() then return new; end if;
 if new.bucket_id <> 'vibe-client-files' then return new; end if;
 if array_length(string_to_array(new.name, '/'), 1) <> 3 then return new; end if;
 begin
  v_client_id := split_part(new.name, '/', 1)::uuid;
  v_project_id := split_part(new.name, '/', 2)::uuid;
 exception when invalid_text_representation then return new;
 end;
 select p.title into v_project_title from public.projects p where p.id=v_project_id and p.client_id=v_client_id;
 if not found then return new; end if;
 v_file_name := split_part(new.name, '/', 3);
 insert into public.project_notifications(client_id,project_id,file_path,file_name,project_title,message)
 values(v_client_id,v_project_id,new.name,v_file_name,v_project_title,
        'A Vibe Digital enviou um novo ficheiro para o teu projeto.')
 on conflict(file_path) do nothing returning id into v_notification_id;
 if v_notification_id is not null then
  insert into public.project_timeline(project_id,client_id,actor_id,actor_role,event_type,title,description,visible_to_client,metadata)
  values(v_project_id,v_client_id,auth.uid(),'admin','delivery','Novo ficheiro disponível',
         'A Vibe Digital disponibilizou «'||v_file_name||'» nos materiais do projeto.',
         true,jsonb_build_object('file_path',new.name,'file_name',v_file_name));
 end if;
 return new;
end;
$$;
revoke all on function public.notify_client_of_project_file() from public,anon,authenticated;
