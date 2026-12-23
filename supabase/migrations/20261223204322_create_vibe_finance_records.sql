create table if not exists public.finance_records (
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(trim(title)) between 2 and 160),
 client_id uuid null references public.profiles(id) on delete set null,
 project_id uuid null references public.projects(id) on delete set null,
 record_type text not null check (record_type in ('Receita','Despesa')),
 amount numeric(12,2) not null check (amount > 0),
 status text not null default 'Pendente' check (status in ('Pendente','Pago','Cancelado')),
 due_date date null,
 paid_at timestamptz null,
 payment_method text not null default 'Transferência',
 reference text not null default '',
 notes text not null default '',
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.finance_records enable row level security;
create policy "finance records admin read" on public.finance_records for select to authenticated using ((select public.is_vibe_admin()));
create policy "finance records admin insert" on public.finance_records for insert to authenticated with check ((select public.is_vibe_admin()) and created_by=(select auth.uid()));
create policy "finance records admin update" on public.finance_records for update to authenticated using ((select public.is_vibe_admin())) with check ((select public.is_vibe_admin()));
create policy "finance records admin delete" on public.finance_records for delete to authenticated using ((select public.is_vibe_admin()));
grant select,insert,update,delete on public.finance_records to authenticated;
create index if not exists finance_records_created_at_idx on public.finance_records(created_at desc);
create index if not exists finance_records_client_id_idx on public.finance_records(client_id);
