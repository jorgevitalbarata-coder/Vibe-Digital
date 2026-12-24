create or replace function public.seed_vibe_referral_code_for_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.id in (
    'bafc9688-be59-40ef-984f-59bedc9757aa'::uuid,
    'a4d7c27a-29a5-407c-a502-21c326279115'::uuid
  ) then
    return new;
  end if;

  insert into public.referral_codes(client_id,code)
  values (
    new.id,
    upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))
  )
  on conflict (client_id) do nothing;

  return new;
end;
$function$;

revoke all on function public.seed_vibe_referral_code_for_profile() from public, anon, authenticated;
drop trigger if exists vibe_seed_referral_code_for_profile on public.profiles;
create trigger vibe_seed_referral_code_for_profile
after insert on public.profiles
for each row execute function public.seed_vibe_referral_code_for_profile();

insert into public.referral_codes(client_id,code)
select p.id, upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))
from public.profiles p
where p.id not in (
  'bafc9688-be59-40ef-984f-59bedc9757aa'::uuid,
  'a4d7c27a-29a5-407c-a502-21c326279115'::uuid
)
on conflict (client_id) do nothing;