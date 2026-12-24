drop policy if exists "vibe help read published or admin" on public.help_articles;

drop policy if exists "vibe help public read published" on public.help_articles;
create policy "vibe help public read published"
on public.help_articles
for select
to anon
using (is_published);

drop policy if exists "vibe help authenticated read published or admin" on public.help_articles;
create policy "vibe help authenticated read published or admin"
on public.help_articles
for select
to authenticated
using (is_published or (select public.is_vibe_admin()));