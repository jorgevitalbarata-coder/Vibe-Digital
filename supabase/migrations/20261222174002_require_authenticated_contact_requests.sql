
drop policy if exists "public create contact requests" on public.contact_requests;
drop policy if exists "public can submit contact requests" on public.contact_requests;
drop policy if exists "public submit contact requests" on public.contact_requests;
drop policy if exists "authenticated clients can submit contact requests" on public.contact_requests;
create policy "authenticated clients can submit contact requests"
on public.contact_requests
for insert to authenticated
with check (
  auth.uid() is not null
  and client_id = auth.uid()
  and lower(email) = lower(coalesce(auth.jwt()->>'email',''))
);
