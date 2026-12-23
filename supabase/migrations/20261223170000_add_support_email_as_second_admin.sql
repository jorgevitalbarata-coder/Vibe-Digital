-- Adicionar a conta de suporte como segunda administração sem remover a conta pessoal.
-- A conta original mantém o acesso pelo UUID já autorizado.
create or replace function public.is_vibe_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select
    (select auth.uid()) = 'bafc9688-be59-40ef-984f-59bedc9757aa'::uuid
    or lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'vibedigital.suport@gmail.com';
$function$;

revoke all on function public.is_vibe_admin() from public, anon;
grant execute on function public.is_vibe_admin() to authenticated;
