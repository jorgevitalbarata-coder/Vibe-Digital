create table if not exists public.project_public_tracking_history (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 tracking_code text not null,
 project_status text not null,
 created_at timestamptz not null default now(),
 constraint project_public_tracking_history_code_fk foreign key(project_id,tracking_code)
 references public.project_public_tracking(project_id,tracking_code)
);
create index if not exists project_public_tracking_history_project_created_idx
 on public.project_public_tracking_history(project_id,created_at desc);
alter table public.project_public_tracking_history enable row level security;
drop policy if exists "Public can read project status history with code" on public.project_public_tracking_history;
create policy "Public can read project status history with code"
 on public.project_public_tracking_history for select to anon
 using(tracking_code=(select current_setting('request.headers',true)::json->>'x-vibe-project-code'));
drop policy if exists "Admins manage project status history" on public.project_public_tracking_history;
create policy "Admins manage project status history"
 on public.project_public_tracking_history for all to authenticated
 using(public.is_vibe_admin()) with check(public.is_vibe_admin());
grant select on public.project_public_tracking_history to anon,authenticated;
grant insert,update,delete on public.project_public_tracking_history to authenticated;

create or replace function private.record_project_public_status_history()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into public.project_public_tracking_history(project_id,tracking_code,project_status)
  values(new.id,new.public_tracking_code,new.status);
 elsif old.status is distinct from new.status or old.public_tracking_code is distinct from new.public_tracking_code then
  insert into public.project_public_tracking_history(project_id,tracking_code,project_status)
  values(new.id,new.public_tracking_code,new.status);
 end if;
 return new;
end $$;
revoke all on function private.record_project_public_status_history() from public,anon,authenticated;
drop trigger if exists record_project_public_status_history on public.projects;
create trigger record_project_public_status_history
 after insert or update of status,public_tracking_code on public.projects
 for each row execute function private.record_project_public_status_history();

insert into public.project_public_tracking_history(project_id,tracking_code,project_status,created_at)
select p.id,p.public_tracking_code,p.status,p.created_at
from public.projects p
where p.archived_at is null
and not exists(select 1 from public.project_public_tracking_history h where h.project_id=p.id);
