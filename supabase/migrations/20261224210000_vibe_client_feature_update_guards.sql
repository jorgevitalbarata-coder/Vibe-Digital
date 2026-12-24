create or replace function public.guard_vibe_client_feature_updates()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if (select public.is_vibe_admin()) then
    return new;
  end if;

  if tg_table_name = 'onboarding_steps' then
    if (to_jsonb(new) - 'is_completed' - 'completed_at' - 'updated_at')
       is distinct from
       (to_jsonb(old) - 'is_completed' - 'completed_at' - 'updated_at') then
      raise exception 'Só podes alterar o estado de conclusão das tuas etapas de onboarding.';
    end if;
  elsif tg_table_name = 'client_notifications' then
    if (to_jsonb(new) - 'is_read')
       is distinct from
       (to_jsonb(old) - 'is_read') then
      raise exception 'Só podes marcar as tuas notificações como lidas.';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function public.guard_vibe_client_feature_updates() from public, anon, authenticated;
drop trigger if exists vibe_guard_onboarding_client_update on public.onboarding_steps;
create trigger vibe_guard_onboarding_client_update
before update on public.onboarding_steps
for each row execute function public.guard_vibe_client_feature_updates();

drop trigger if exists vibe_guard_notification_client_update on public.client_notifications;
create trigger vibe_guard_notification_client_update
before update on public.client_notifications
for each row execute function public.guard_vibe_client_feature_updates();