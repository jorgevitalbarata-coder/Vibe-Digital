-- Administrators must continue to read drafts/hidden records.
-- Clients and anonymous visitors can only read published content.
drop policy if exists "vibe templates read published or admin" on public.content_templates;
create policy "vibe templates read published or admin"
  on public.content_templates
  for select to authenticated
  using (is_published = true or (select public.is_vibe_admin()));

drop policy if exists "vibe help authenticated read published or admin" on public.help_articles;
create policy "vibe help authenticated read published or admin"
  on public.help_articles
  for select to authenticated
  using (is_published = true or (select public.is_vibe_admin()));
