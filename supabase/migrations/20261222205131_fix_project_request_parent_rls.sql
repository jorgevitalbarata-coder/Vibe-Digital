
drop policy if exists "clients submit own project requests" on public.project_requests;
create policy "clients submit own project requests"
  on public.project_requests for insert to authenticated
  with check (
    auth.uid() is not null
    and not public.is_vibe_admin()
    and project_requests.client_id = auth.uid()
    and project_requests.decision_status = 'Pendente'
    and project_requests.decided_by is null
    and (
      (project_requests.request_type = 'Projeto novo' and project_requests.parent_project_id is null)
      or
      (
        project_requests.request_type = 'Subprojeto'
        and project_requests.parent_project_id is not null
        and exists (
          select 1
          from public.projects p
          where p.id = project_requests.parent_project_id
            and p.client_id = auth.uid()
        )
      )
    )
  );
