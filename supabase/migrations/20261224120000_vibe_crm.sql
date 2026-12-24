alter table public.profiles
  add column if not exists phone text not null default '',
  add column if not exists company text not null default '',
  add column if not exists address text not null default '',
  add column if not exists crm_status text not null default 'Ativo',
  add column if not exists crm_notes text not null default '';

do $$
begin
  if not exists (select 1 from pg_constraint where conname='profiles_crm_status_check') then
    alter table public.profiles add constraint profiles_crm_status_check
      check (crm_status in ('Potencial','Ativo','Inativo','Arquivado'));
  end if;
end $$;

create table if not exists public.crm_opportunities (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  value numeric(12,2) not null default 0 check (value >= 0),
  stage text not null default 'Novo contacto'
    check (stage in ('Novo contacto','Em negociação','Proposta enviada','Ganho','Perdido')),
  expected_close_date date,
  notes text not null default '',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_interactions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  interaction_type text not null default 'Outro'
    check (interaction_type in ('Chamada','Reunião','Email','Mensagem','Outro')),
  subject text not null check (length(trim(subject)) between 2 and 160),
  notes text not null default '',
  occurred_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.crm_opportunities enable row level security;
alter table public.crm_interactions enable row level security;
revoke all on public.crm_opportunities, public.crm_interactions from anon, authenticated;
grant select, insert, update, delete on public.crm_opportunities, public.crm_interactions to authenticated;

drop policy if exists "CRM opportunities admin only" on public.crm_opportunities;
create policy "CRM opportunities admin only" on public.crm_opportunities
  for all to authenticated
  using ((select public.is_vibe_admin()))
  with check ((select public.is_vibe_admin()));

drop policy if exists "CRM interactions admin only" on public.crm_interactions;
create policy "CRM interactions admin only" on public.crm_interactions
  for all to authenticated
  using ((select public.is_vibe_admin()))
  with check ((select public.is_vibe_admin()));

create index if not exists crm_opportunities_client_id_idx on public.crm_opportunities(client_id);
create index if not exists crm_opportunities_stage_idx on public.crm_opportunities(stage);
create index if not exists crm_interactions_client_date_idx on public.crm_interactions(client_id, occurred_at desc);
