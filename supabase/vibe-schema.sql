-- Vibe Digital: executar no SQL Editor do projeto Supabase dedicado à Vibe Digital.
-- Substitui o email abaixo apenas se a conta de administrador mudar.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text unique not null,
  created_at timestamptz not null default now()
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text default '',
  status text not null default 'Em preparação' check (status in ('Em preparação','Em curso','A aguardar cliente','Concluído')),
  created_at timestamptz not null default now()
);
create table if not exists public.content_posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  platform text not null default 'Instagram',
  publish_date date,
  status text not null default 'Em preparação' check (status in ('Em preparação','Em revisão','Aprovado','Publicado','Alterações pedidas')),
  caption text default '',
  created_at timestamptz not null default now()
);
create table if not exists public.content_approvals (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  decision text not null check (decision in ('Aprovado','Alterações pedidas')),
  comment text default '',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.content_posts enable row level security;
alter table public.content_approvals enable row level security;
-- O papel de administrador é determinado no servidor pelo email autenticado, nunca por um campo editável do browser.
create or replace function public.is_vibe_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'email') = 'jorge.vital.barata@gmail.com', false);
$$;
create or replace function public.handle_new_vibe_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_vibe_user_created on auth.users;
create trigger on_vibe_user_created after insert on auth.users for each row execute procedure public.handle_new_vibe_user();
create policy "profiles read self or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_vibe_admin());
create policy "profiles admin update" on public.profiles for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
create policy "projects read own or admin" on public.projects for select to authenticated using (client_id = auth.uid() or public.is_vibe_admin());
create policy "projects admin insert" on public.projects for insert to authenticated with check (public.is_vibe_admin());
create policy "projects admin update" on public.projects for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
create policy "projects admin delete" on public.projects for delete to authenticated using (public.is_vibe_admin());
create policy "posts read own or admin" on public.content_posts for select to authenticated using (client_id = auth.uid() or public.is_vibe_admin());
create policy "posts admin insert" on public.content_posts for insert to authenticated with check (public.is_vibe_admin());
create policy "posts admin update" on public.content_posts for update to authenticated using (public.is_vibe_admin()) with check (public.is_vibe_admin());
create policy "posts admin delete" on public.content_posts for delete to authenticated using (public.is_vibe_admin());
create policy "approvals read own or admin" on public.content_approvals for select to authenticated using (client_id = auth.uid() or public.is_vibe_admin());
create policy "client submit approval" on public.content_approvals for insert to authenticated with check (
  client_id = auth.uid() and exists(select 1 from public.content_posts p where p.id = post_id and p.client_id = auth.uid())
);
