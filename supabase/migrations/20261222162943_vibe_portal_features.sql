
-- Vibe Digital: pedidos, ficheiros, atividade e aprovações consistentes.
create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  business text default '',
  service text default '',
  message text default '',
  status text not null default 'Novo' check (status in ('Novo','Em contacto','Concluído')),
  created_at timestamptz not null default now()
);
alter table public.contact_requests enable row level security;
drop policy if exists "public can submit contact requests" on public.contact_requests;
create policy "public can submit contact requests" on public.contact_requests
  for insert to anon, authenticated with check (true);
drop policy if exists "admin reads contact requests" on public.contact_requests;
create policy "admin reads contact requests" on public.contact_requests
  for select to authenticated using (public.is_vibe_admin());
drop policy if exists "admin updates contact requests" on public.contact_requests;
create policy "admin updates contact requests" on public.contact_requests
  for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  client_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  description text not null,
  created_at timestamptz not null default now()
);
alter table public.activity_logs enable row level security;
drop policy if exists "activity read own or admin" on public.activity_logs;
create policy "activity read own or admin" on public.activity_logs
  for select to authenticated using (public.is_vibe_admin() or client_id = auth.uid());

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
    return coalesce(NEW, OLD);
  end if;
  insert into public.activity_logs(actor_id, client_id, event_type, description)
  values(auth.uid(), v_client, v_type, v_description);
  return coalesce(NEW, OLD);
end;
$$;
drop trigger if exists vibe_project_activity on public.projects;
create trigger vibe_project_activity after insert or update or delete on public.projects
  for each row execute function public.log_vibe_activity();
drop trigger if exists vibe_content_activity on public.content_posts;
create trigger vibe_content_activity after insert or update or delete on public.content_posts
  for each row execute function public.log_vibe_activity();
drop trigger if exists vibe_approval_activity on public.content_approvals;
create trigger vibe_approval_activity after insert on public.content_approvals
  for each row execute function public.log_vibe_activity();

create or replace function public.submit_vibe_approval(
  p_post_id uuid,
  p_decision text,
  p_comment text default ''
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_client uuid := auth.uid();
begin
  if v_client is null then raise exception 'É necessário iniciar sessão.'; end if;
  if p_decision not in ('Aprovado','Alterações pedidas') then
    raise exception 'Decisão inválida.';
  end if;
  if not exists(select 1 from public.content_posts where id = p_post_id and client_id = v_client) then
    raise exception 'Este conteúdo não pertence à tua conta.';
  end if;
  insert into public.content_approvals(post_id, client_id, decision, comment)
  values(p_post_id, v_client, p_decision, coalesce(p_comment,''));
  update public.content_posts set status = p_decision where id = p_post_id and client_id = v_client;
end;
$$;
revoke all on function public.submit_vibe_approval(uuid,text,text) from public;
grant execute on function public.submit_vibe_approval(uuid,text,text) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('vibe-client-files','vibe-client-files',false,20971520,
  array['image/jpeg','image/png','image/webp','application/pdf','text/plain','application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public=false, file_size_limit=20971520,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "vibe files read own or admin" on storage.objects;
create policy "vibe files read own or admin" on storage.objects
  for select to authenticated using (
    bucket_id = 'vibe-client-files' and
    (public.is_vibe_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );
drop policy if exists "vibe files upload own or admin" on storage.objects;
create policy "vibe files upload own or admin" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'vibe-client-files' and
    (public.is_vibe_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );
drop policy if exists "vibe files delete admin" on storage.objects;
create policy "vibe files delete admin" on storage.objects
  for delete to authenticated using (bucket_id = 'vibe-client-files' and public.is_vibe_admin());

