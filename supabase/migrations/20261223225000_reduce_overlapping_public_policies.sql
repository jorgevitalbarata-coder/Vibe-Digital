drop policy if exists "Visitors submit quote requests" on public.public_quote_requests;
create policy "Visitors submit quote requests" on public.public_quote_requests
for insert to anon with check (
 length(trim(name)) between 2 and 120
 and length(trim(email)) between 5 and 254
 and length(trim(service)) between 2 and 120
 and length(trim(details)) between 10 and 4000
);

drop policy if exists "Public read published news" on public.public_news;
create policy "Public read published news" on public.public_news
for select to anon using(is_published=true);

drop policy if exists "Public can view published portfolio projects" on public.portfolio_projects;
create policy "Public can view published portfolio projects" on public.portfolio_projects
for select to anon using(is_published=true);
