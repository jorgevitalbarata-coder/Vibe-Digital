alter table public.project_public_tracking_history
 drop constraint if exists project_public_tracking_history_code_fk;

create or replace function private.record_project_public_status_history()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.archived_at is null and new.public_tracking_code is not null then
  if tg_op='INSERT'
   or old.status is distinct from new.status
   or old.public_tracking_code is distinct from new.public_tracking_code
   or old.archived_at is not null then
   insert into public.project_public_tracking_history(project_id,tracking_code,project_status)
   values(new.id,new.public_tracking_code,new.status);
  end if;
 end if;
 return new;
end $$;
revoke all on function private.record_project_public_status_history() from public,anon,authenticated;
drop trigger if exists record_project_public_status_history on public.projects;
create trigger record_project_public_status_history
 after insert or update of status,public_tracking_code,archived_at on public.projects
 for each row execute function private.record_project_public_status_history();
