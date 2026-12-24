-- Recomendação por ligação: associa pedidos de contacto autenticados ao código partilhado.
alter table public.contact_requests
  add column if not exists referral_code text;

create or replace function public.normalize_vibe_contact_referral_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_referrer uuid;
begin
  if new.referral_code is null or btrim(new.referral_code) = '' then
    new.referral_code := null;
    return new;
  end if;

  new.referral_code := upper(btrim(new.referral_code));
  select rc.client_id into v_referrer
  from public.referral_codes rc
  where rc.code = new.referral_code
  limit 1;

  if v_referrer is null or v_referrer = new.client_id then
    new.referral_code := null;
  end if;
  return new;
end;
$function$;

create or replace function public.capture_vibe_contact_referral()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_referrer uuid;
  v_details text;
begin
  if new.referral_code is null then
    return new;
  end if;

  select rc.client_id into v_referrer
  from public.referral_codes rc
  where rc.code = new.referral_code
  limit 1;

  if v_referrer is null or v_referrer = new.client_id then
    return new;
  end if;

  if not exists (
    select 1 from public.referral_leads rl
    where rl.referrer_id = v_referrer
      and lower(rl.referred_email) = lower(new.email)
  ) then
    v_details := concat_ws(E'\n',
      case when nullif(new.business,'') is not null then 'Marca: ' || new.business end,
      case when nullif(new.service,'') is not null then 'Serviço: ' || new.service end,
      nullif(new.message,'')
    );
    insert into public.referral_leads(
      referrer_id, referral_code, referred_name, referred_email, details, status
    ) values (
      v_referrer, new.referral_code, new.name, new.email, coalesce(v_details,''), 'Pendente'
    );
  end if;
  return new;
end;
$function$;

revoke all on function public.normalize_vibe_contact_referral_code() from public, anon, authenticated;
revoke all on function public.capture_vibe_contact_referral() from public, anon, authenticated;
drop trigger if exists vibe_normalize_contact_referral_code on public.contact_requests;
create trigger vibe_normalize_contact_referral_code
before insert on public.contact_requests
for each row execute function public.normalize_vibe_contact_referral_code();
drop trigger if exists vibe_capture_contact_referral on public.contact_requests;
create trigger vibe_capture_contact_referral
after insert on public.contact_requests
for each row execute function public.capture_vibe_contact_referral();

-- Publicação Realtime para os módulos que precisam de atualização entre dispositivos.
do $publication$
declare
  v_table text;
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime') then
    foreach v_table in array array[
      'internal_tasks','onboarding_steps','content_templates','business_goals',
      'automation_rules','referral_codes','referral_leads','help_articles','client_notifications'
    ] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname='supabase_realtime' and schemaname='public' and tablename=v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I',v_table);
      end if;
    end loop;
  end if;
end;
$publication$;