
-- Remover tabelas exclusivas da antiga Agenda.
drop table if exists public.agenda_reminder_deliveries cascade;
drop table if exists public.agenda_items cascade;
drop table if exists public.goals cascade;
drop table if exists public.focus_sessions cascade;

-- Manter apenas os campos de perfil usados pela Vibe Digital.
alter table if exists public.profiles
  add column if not exists full_name text,
  add column if not exists email text;

update public.profiles p
set full_name = coalesce(
      nullif(trim(p.full_name),''),
      nullif(trim(u.raw_user_meta_data->>'full_name'),''),
      split_part(u.email,'@',1)
    ),
    email = u.email
from auth.users u
where u.id = p.id;

alter table public.profiles alter column full_name set default '';
alter table public.profiles alter column full_name set not null;
alter table public.profiles alter column email set not null;
create unique index if not exists profiles_email_key on public.profiles(email);

alter table if exists public.profiles drop column if exists display_name cascade;
alter table if exists public.profiles drop column if exists preferences cascade;
alter table if exists public.profiles drop column if exists updated_at cascade;
