-- Portefólio público da Vibe Digital, gerido pela administração.
create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'Projeto',
  image_path text not null,
  project_url text not null default '',
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.portfolio_projects enable row level security;
grant select on public.portfolio_projects to anon, authenticated;
grant insert, update, delete on public.portfolio_projects to authenticated;

drop policy if exists "Public can view published portfolio projects" on public.portfolio_projects;
create policy "Public can view published portfolio projects"
on public.portfolio_projects for select to anon, authenticated
using (is_published = true);

drop policy if exists "Admins manage portfolio projects" on public.portfolio_projects;
create policy "Admins manage portfolio projects"
on public.portfolio_projects for all to authenticated
using (public.is_vibe_admin())
with check (public.is_vibe_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vibe-portfolio', 'vibe-portfolio', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Admins upload portfolio images" on storage.objects;
create policy "Admins upload portfolio images"
on storage.objects for insert to authenticated
with check (bucket_id = 'vibe-portfolio' and public.is_vibe_admin());

drop policy if exists "Admins delete portfolio images" on storage.objects;
create policy "Admins delete portfolio images"
on storage.objects for delete to authenticated
using (bucket_id = 'vibe-portfolio' and public.is_vibe_admin());
