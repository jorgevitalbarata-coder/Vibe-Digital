-- Move onboarding creation to a server-side profile trigger.
drop policy if exists "vibe onboarding insert own or admin" on public.onboarding_steps;
drop policy if exists "vibe onboarding insert admin only" on public.onboarding_steps;
create policy "vibe onboarding insert admin only"
on public.onboarding_steps
for insert
to authenticated
with check ((select public.is_vibe_admin()));

create or replace function public.seed_vibe_onboarding_for_profile()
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

  insert into public.onboarding_steps(client_id,step_key,title,description,sort_order)
  values
    (new.id,'perfil','Confirma os teus dados','Revê o nome, o email e os contactos associados à tua conta.',10),
    (new.id,'marca','Partilha a identidade da marca','Disponibiliza o logótipo, as cores e algumas referências da marca.',20),
    (new.id,'briefing','Define os objetivos','Explica o público, os serviços e os resultados que pretendes alcançar.',30),
    (new.id,'materiais','Disponibiliza materiais','Coloca os ficheiros essenciais no Centro de Ficheiros.',40),
    (new.id,'arranque','Confirma o plano de trabalho','Revê o âmbito do projeto e os próximos passos com a Vibe Digital.',50)
  on conflict (client_id,step_key) do nothing;

  return new;
end;
$function$;

revoke all on function public.seed_vibe_onboarding_for_profile() from public, anon, authenticated;

drop trigger if exists vibe_seed_client_onboarding on public.profiles;
create trigger vibe_seed_client_onboarding
after insert on public.profiles
for each row execute function public.seed_vibe_onboarding_for_profile();

insert into public.onboarding_steps(client_id,step_key,title,description,sort_order)
select p.id,v.step_key,v.title,v.description,v.sort_order
from public.profiles p
cross join (values
 ('perfil','Confirma os teus dados','Revê o nome, o email e os contactos associados à tua conta.',10),
 ('marca','Partilha a identidade da marca','Disponibiliza o logótipo, as cores e algumas referências da marca.',20),
 ('briefing','Define os objetivos','Explica o público, os serviços e os resultados que pretendes alcançar.',30),
 ('materiais','Disponibiliza materiais','Coloca os ficheiros essenciais no Centro de Ficheiros.',40),
 ('arranque','Confirma o plano de trabalho','Revê o âmbito do projeto e os próximos passos com a Vibe Digital.',50)
) as v(step_key,title,description,sort_order)
where p.id not in (
  'bafc9688-be59-40ef-984f-59bedc9757aa'::uuid,
  'a4d7c27a-29a5-407c-a502-21c326279115'::uuid
)
on conflict (client_id,step_key) do nothing;