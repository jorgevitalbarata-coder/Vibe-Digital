-- Published content remains readable to signed-in clients.
-- Administrators retain full access through the separate ALL policies.
drop policy if exists "vibe templates read published or admin" on public.content_templates;
create policy "vibe templates read published or admin"
  on public.content_templates
  for select to authenticated
  using (is_published = true);

drop policy if exists "vibe help authenticated read published or admin" on public.help_articles;
create policy "vibe help authenticated read published or admin"
  on public.help_articles
  for select to authenticated
  using (is_published = true);
