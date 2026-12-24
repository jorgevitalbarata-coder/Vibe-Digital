-- Vibe Digital: tarefas, onboarding, modelos, metas, automatizações,
-- recomendações, notificações automáticas e centro de ajuda.
-- Todas as tabelas expostas usam RLS e permissões explícitas.

create table if not exists public.internal_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 180),
  description text not null default '' check (char_length(description) <= 3000),
  client_id uuid references public.profiles(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  assignee_name text not null default '',
  priority text not null default 'Normal' check (priority in ('Baixa','Normal','Alta','Urgente')),
  status text not null default 'Por fazer' check (status in ('Por fazer','Em curso','Concluída')),
  due_date date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists internal_tasks_due_idx on public.internal_tasks(due_date,status);
create index if not exists internal_tasks_client_idx on public.internal_tasks(client_id);

create table if not exists public.onboarding_steps (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  step_key text not null check (char_length(step_key) between 2 and 60),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  sort_order integer not null default 0,
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(client_id,step_key)
);
create index if not exists onboarding_steps_client_order_idx on public.onboarding_steps(client_id,sort_order);

create table if not exists public.content_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  category text not null default 'Geral' check (char_length(category) between 2 and 60),
  description text not null default '' check (char_length(description) <= 500),
  body text not null default '' check (char_length(body) <= 30000),
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists content_templates_public_idx on public.content_templates(is_published,category);

create table if not exists public.business_goals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  target_value numeric(14,2) not null check (target_value > 0),
  current_value numeric(14,2) not null default 0 check (current_value >= 0),
  unit text not null default 'unidades' check (char_length(unit) between 1 and 30),
  period_start date,
  period_end date,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end is null or period_start is null or period_end >= period_start)
);
create index if not exists business_goals_active_idx on public.business_goals(is_active,period_end);

create table if not exists public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  event_type text not null unique check (event_type in ('project_status_changed','content_published','task_completed')),
  message_template text not null check (char_length(btrim(message_template)) between 3 and 1000),
  is_enabled boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.referral_codes (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6,16}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.referral_leads (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referral_code text not null,
  referred_name text not null check (char_length(btrim(referred_name)) between 2 and 120),
  referred_email text not null check (char_length(btrim(referred_email)) between 5 and 254),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'Pendente' check (status in ('Pendente','Contactado','Convertido','Não avançou')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists referral_leads_referrer_idx on public.referral_leads(referrer_id,created_at desc);

create table if not exists public.help_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  category text not null default 'Geral' check (char_length(category) between 2 and 60),
  summary text not null default '' check (char_length(summary) <= 500),
  body text not null default '' check (char_length(body) <= 20000),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists help_articles_published_idx on public.help_articles(is_published,sort_order,category);

create table if not exists public.client_notifications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  message text not null check (char_length(btrim(message)) between 2 and 1500),
  event_type text not null default 'update',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists client_notifications_client_created_idx on public.client_notifications(client_id,created_at desc);

-- Acesso mínimo ao Data API. RLS determina as linhas disponíveis.
revoke all on table public.internal_tasks, public.onboarding_steps, public.content_templates,
  public.business_goals, public.automation_rules, public.referral_codes,
  public.referral_leads, public.help_articles, public.client_notifications
from anon, authenticated;
grant select, insert, update, delete on table public.internal_tasks, public.onboarding_steps,
  public.content_templates, public.business_goals, public.automation_rules,
  public.referral_codes, public.referral_leads, public.client_notifications
to authenticated;
grant select, insert, update, delete on table public.help_articles to authenticated;
grant select on table public.help_articles to anon;

alter table public.internal_tasks enable row level security;
alter table public.onboarding_steps enable row level security;
alter table public.content_templates enable row level security;
alter table public.business_goals enable row level security;
alter table public.automation_rules enable row level security;
alter table public.referral_codes enable row level security;
alter table public.referral_leads enable row level security;
alter table public.help_articles enable row level security;
alter table public.client_notifications enable row level security;

-- Tarefas exclusivamente internas.
drop policy if exists "vibe tasks admin only" on public.internal_tasks;
create policy "vibe tasks admin only" on public.internal_tasks for all to authenticated
using ((select public.is_vibe_admin()))
with check ((select public.is_vibe_admin()));

-- Onboarding: o cliente só vê/assinala as próprias etapas; a administração acompanha tudo.
drop policy if exists "vibe onboarding read own or admin" on public.onboarding_steps;
create policy "vibe onboarding read own or admin" on public.onboarding_steps for select to authenticated
using (client_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe onboarding insert own or admin" on public.onboarding_steps;
create policy "vibe onboarding insert own or admin" on public.onboarding_steps for insert to authenticated
with check (client_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe onboarding update own or admin" on public.onboarding_steps;
create policy "vibe onboarding update own or admin" on public.onboarding_steps for update to authenticated
using (client_id = (select auth.uid()) or (select public.is_vibe_admin()))
with check (client_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe onboarding delete admin" on public.onboarding_steps;
create policy "vibe onboarding delete admin" on public.onboarding_steps for delete to authenticated
using ((select public.is_vibe_admin()));

-- Modelos: apenas modelos publicados são visíveis aos clientes.
drop policy if exists "vibe templates read published or admin" on public.content_templates;
create policy "vibe templates read published or admin" on public.content_templates for select to authenticated
using (is_published or (select public.is_vibe_admin()));
drop policy if exists "vibe templates admin manage" on public.content_templates;
create policy "vibe templates admin manage" on public.content_templates for all to authenticated
using ((select public.is_vibe_admin()))
with check ((select public.is_vibe_admin()));

-- Objetivos e regras de automatização: administração apenas.
drop policy if exists "vibe goals admin only" on public.business_goals;
create policy "vibe goals admin only" on public.business_goals for all to authenticated
using ((select public.is_vibe_admin()))
with check ((select public.is_vibe_admin()));
drop policy if exists "vibe automation admin only" on public.automation_rules;
create policy "vibe automation admin only" on public.automation_rules for all to authenticated
using ((select public.is_vibe_admin()))
with check ((select public.is_vibe_admin()));

-- Recomendações: cliente regista apenas as suas; administração acompanha e atualiza estado.
drop policy if exists "vibe referral codes read own or admin" on public.referral_codes;
create policy "vibe referral codes read own or admin" on public.referral_codes for select to authenticated
using (client_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe referral codes insert own or admin" on public.referral_codes;
create policy "vibe referral codes insert own or admin" on public.referral_codes for insert to authenticated
with check (client_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe referral codes admin manage" on public.referral_codes;
create policy "vibe referral codes admin manage" on public.referral_codes for update to authenticated
using ((select public.is_vibe_admin())) with check ((select public.is_vibe_admin()));
drop policy if exists "vibe referral codes admin delete" on public.referral_codes;
create policy "vibe referral codes admin delete" on public.referral_codes for delete to authenticated
using ((select public.is_vibe_admin()));

drop policy if exists "vibe referral leads read own or admin" on public.referral_leads;
create policy "vibe referral leads read own or admin" on public.referral_leads for select to authenticated
using (referrer_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe referral leads insert own or admin" on public.referral_leads;
create policy "vibe referral leads insert own or admin" on public.referral_leads for insert to authenticated
with check (
  (referrer_id = (select auth.uid()) and exists (
    select 1 from public.referral_codes rc
    where rc.client_id = (select auth.uid()) and rc.code = referral_code
  )) or (select public.is_vibe_admin())
);
drop policy if exists "vibe referral leads admin update" on public.referral_leads;
create policy "vibe referral leads admin update" on public.referral_leads for update to authenticated
using ((select public.is_vibe_admin())) with check ((select public.is_vibe_admin()));
drop policy if exists "vibe referral leads admin delete" on public.referral_leads;
create policy "vibe referral leads admin delete" on public.referral_leads for delete to authenticated
using ((select public.is_vibe_admin()));

-- Ajuda: artigos publicados são públicos; gestão apenas pela administração.
drop policy if exists "vibe help read published or admin" on public.help_articles;
create policy "vibe help read published or admin" on public.help_articles for select to anon, authenticated
using (is_published or (select public.is_vibe_admin()));
drop policy if exists "vibe help admin manage" on public.help_articles;
create policy "vibe help admin manage" on public.help_articles for all to authenticated
using ((select public.is_vibe_admin()))
with check ((select public.is_vibe_admin()));

-- Avisos automáticos: cliente lê e marca como lido apenas os seus avisos.
drop policy if exists "vibe notifications read own or admin" on public.client_notifications;
create policy "vibe notifications read own or admin" on public.client_notifications for select to authenticated
using (client_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe notifications insert admin" on public.client_notifications;
create policy "vibe notifications insert admin" on public.client_notifications for insert to authenticated
with check ((select public.is_vibe_admin()));
drop policy if exists "vibe notifications update own or admin" on public.client_notifications;
create policy "vibe notifications update own or admin" on public.client_notifications for update to authenticated
using (client_id = (select auth.uid()) or (select public.is_vibe_admin()))
with check (client_id = (select auth.uid()) or (select public.is_vibe_admin()));
drop policy if exists "vibe notifications delete admin" on public.client_notifications;
create policy "vibe notifications delete admin" on public.client_notifications for delete to authenticated
using ((select public.is_vibe_admin()));

-- Automatizações simples, sem APIs externas: eventos de estado geram aviso e registo de atividade.
create or replace function public.process_vibe_automation_event()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_event text;
  v_client_id uuid;
  v_title text;
  v_status text;
  v_message text;
  v_rule record;
begin
  if tg_table_name = 'projects' then
    if new.status is not distinct from old.status then return new; end if;
    v_event := 'project_status_changed';
    v_client_id := new.client_id;
    v_title := new.title;
    v_status := new.status;
  elsif tg_table_name = 'content_posts' then
    if new.status is not distinct from old.status or new.status <> 'Publicado' then return new; end if;
    v_event := 'content_published';
    v_client_id := new.client_id;
    v_title := new.title;
    v_status := new.status;
  elsif tg_table_name = 'internal_tasks' then
    if new.status is not distinct from old.status or new.status <> 'Concluída' then return new; end if;
    v_event := 'task_completed';
    v_client_id := new.client_id;
    v_title := new.title;
    v_status := new.status;
  else
    return new;
  end if;

  if v_client_id is null then return new; end if;

  for v_rule in
    select title, message_template
    from public.automation_rules
    where event_type = v_event and is_enabled = true
  loop
    v_message := replace(v_rule.message_template, '{title}', coalesce(v_title, ''));
    v_message := replace(v_message, '{status}', coalesce(v_status, ''));
    insert into public.client_notifications(client_id,title,message,event_type)
    values (v_client_id, v_rule.title, v_message, v_event);

    insert into public.activity_logs(actor_id,client_id,event,details,event_type,description)
    values (
      (select auth.uid()), v_client_id, 'Automatização', v_message, v_event, v_message
    );
  end loop;

  return new;
end;
$function$;

revoke all on function public.process_vibe_automation_event() from public, anon, authenticated;
drop trigger if exists vibe_automation_project_status on public.projects;
create trigger vibe_automation_project_status
after update of status on public.projects
for each row execute function public.process_vibe_automation_event();
drop trigger if exists vibe_automation_content_published on public.content_posts;
create trigger vibe_automation_content_published
after update of status on public.content_posts
for each row execute function public.process_vibe_automation_event();
drop trigger if exists vibe_automation_task_completed on public.internal_tasks;
create trigger vibe_automation_task_completed
after update of status on public.internal_tasks
for each row execute function public.process_vibe_automation_event();

insert into public.automation_rules(title,event_type,message_template,is_enabled) values
  ('Atualização de projeto','project_status_changed','O estado do projeto «{title}» foi atualizado para «{status}».',true),
  ('Novo conteúdo publicado','content_published','O conteúdo «{title}» já foi publicado.',true),
  ('Tarefa concluída','task_completed','A tarefa «{title}» foi concluída.',true)
on conflict (event_type) do nothing;

insert into public.content_templates(title,category,description,body,is_published) values
('Briefing de projeto','Briefing','Estrutura para recolher os dados essenciais de um novo projeto.','PROJETO / MARCA\n\n1. Nome do projeto:\n2. Objetivo principal:\n3. Público-alvo:\n4. Serviços pretendidos:\n5. Referências e inspirações:\n6. Prazo pretendido:\n7. Materiais disponíveis:\n8. Observações adicionais:\n',true),
('Calendário editorial mensal','Conteúdo','Modelo base para planear conteúdos de um mês.','CALENDÁRIO EDITORIAL\n\nData | Plataforma | Formato | Tema | Objetivo | Estado\n\nSemana 1:\nSemana 2:\nSemana 3:\nSemana 4:\n\nNotas e resultados:\n',true),
('Checklist de entrega','Checklist','Lista de verificação para preparar uma entrega.','CHECKLIST DE ENTREGA\n\n[ ] Ficheiros finais revistos\n[ ] Nomes dos ficheiros claros\n[ ] Versões aprovadas\n[ ] Materiais organizados por pasta\n[ ] Links testados\n[ ] Cliente notificado\n\nNotas:\n',true)
on conflict do nothing;

insert into public.help_articles(slug,title,category,summary,body,is_published,sort_order) values
('pedir-um-projeto','Como pedir um projeto','Projetos','Aprende a enviar um pedido de projeto ou subprojeto.','1. Abre a secção Projetos no teu Espaço de Trabalho.\n2. Escolhe «Criar projeto» ou «Criar subprojeto».\n3. Preenche o formulário com o título, serviço e descrição.\n4. Envia o pedido e acompanha o estado na mesma secção.\n\nA administração analisa o pedido e atualiza o estado quando tomar uma decisão.',true,10),
('acompanhar-entregas','Como acompanhar entregas','Entregas e ficheiros','Consulta materiais e atualizações associados ao teu trabalho.','Abre o Centro de Ficheiros para consultar os documentos disponibilizados à tua conta. Quando existirem materiais ligados a um projeto, também podes consultá-los na área desse projeto.\n\nAs notificações do portal informam-te quando houver novas atualizações.',true,20),
('aprovar-conteudos','Como aprovar conteúdos','Conteúdos','Responde aos conteúdos que a Vibe envia para aprovação.','Abre a secção Aprovações ou Conteúdos. Escolhe «Aprovar» quando estiver tudo correto ou «Pedir alterações» quando precisares de ajustes. A tua resposta fica registada para a administração.',true,30),
('organizar-ficheiros','Como utilizar o Centro de Ficheiros','Ficheiros','Organiza ficheiros e pastas do teu espaço.','No Centro de Ficheiros podes abrir pastas, carregar documentos e navegar entre diretórios. Os ficheiros e as pastas da tua conta são privados e não são partilhados com outros clientes.',true,40),
('falar-com-a-vibe','Como contactar a Vibe Digital','Conta e suporte','Encontra as formas de falar com a equipa.','Podes utilizar o Chat dentro do Espaço de Trabalho ou a ligação «Falar com a Vibe» no painel. Também podes consultar o email de suporte apresentado no portal.',true,50)
on conflict (slug) do nothing;

-- Realtime para os avisos automáticos do cliente.
do $publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'client_notifications'
     ) then
    alter publication supabase_realtime add table public.client_notifications;
  end if;
end;
$publication$;
