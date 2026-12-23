drop policy if exists "Visitors submit quote requests" on public.public_quote_requests;
create policy "Visitors submit quote requests" on public.public_quote_requests
for insert to anon,authenticated with check (
 length(trim(name)) between 2 and 120 and
 length(trim(email)) between 5 and 254 and
 length(trim(service)) between 2 and 120 and
 length(trim(details)) between 10 and 4000
);
