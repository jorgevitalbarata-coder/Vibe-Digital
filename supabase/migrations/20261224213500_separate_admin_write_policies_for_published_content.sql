-- Give SELECT access through one policy per table, while retaining admin-only writes.
drop policy if exists "vibe templates admin manage" on public.content_templates;
create policy "vibe templates admin insert" on public.content_templates
  for insert to authenticated with check ((select public.is_vibe_admin()));
create policy "vibe templates admin update" on public.content_templates
  for update to authenticated using ((select public.is_vibe_admin()))
  with check ((select public.is_vibe_admin()));
create policy "vibe templates admin delete" on public.content_templates
  for delete to authenticated using ((select public.is_vibe_admin()));

drop policy if exists "vibe help admin manage" on public.help_articles;
create policy "vibe help admin insert" on public.help_articles
  for insert to authenticated with check ((select public.is_vibe_admin()));
create policy "vibe help admin update" on public.help_articles
  for update to authenticated using ((select public.is_vibe_admin()))
  with check ((select public.is_vibe_admin()));
create policy "vibe help admin delete" on public.help_articles
  for delete to authenticated using ((select public.is_vibe_admin()));
