drop policy if exists "chat participants send messages" on public.chat_messages;
create policy "chat participants send messages" on public.chat_messages
for insert to authenticated with check (
 sender_id=(select auth.uid()) and (
  (sender_role='client' and client_id=(select auth.uid()))
  or (sender_role='admin' and (select public.is_vibe_admin()))
 )
);

drop policy if exists "clients create own plan requests" on public.client_plan_requests;
create policy "clients create own plan requests" on public.client_plan_requests
for insert to authenticated with check (
 (select auth.uid()) is not null
 and client_id=(select auth.uid())
 and status='Pendente'
 and plan_code=any(array['essencial','crescimento','medida'])
);

drop policy if exists "client responds to own monthly plan offer" on public.monthly_plan_responses;
create policy "client responds to own monthly plan offer" on public.monthly_plan_responses
for insert to authenticated with check (
 (select auth.uid()) is not null
 and client_id=(select auth.uid())
 and exists(
  select 1 from public.monthly_plan_subscriptions s
  where s.id=monthly_plan_responses.subscription_id
   and s.client_id=(select auth.uid())
   and s.status='Proposta enviada'
   and s.monthly_price is not null
   and s.proposal_version=monthly_plan_responses.proposal_version
 )
);

drop policy if exists "clients submit own project requests" on public.project_requests;
create policy "clients submit own project requests" on public.project_requests
for insert to authenticated with check (
 (select auth.uid()) is not null
 and client_id=(select auth.uid())
 and decision_status='Pendente'
 and decided_by is null
 and (
  (request_type='Projeto novo' and parent_project_id is null)
  or
  (request_type='Subprojeto' and parent_project_id is not null and exists(
   select 1 from public.projects p
   where p.id=project_requests.parent_project_id and p.client_id=(select auth.uid())
  ))
 )
);
