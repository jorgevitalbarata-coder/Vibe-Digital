create policy "activity delete admin only"
on public.activity_logs
for delete
to authenticated
using ((select public.is_vibe_admin()));
