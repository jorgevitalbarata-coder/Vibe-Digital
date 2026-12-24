-- Keep content publication automations in sync for inserts and status changes.
drop trigger if exists vibe_automation_content_published on public.content_posts;
create trigger vibe_automation_content_published
after insert or update of status on public.content_posts
for each row execute function public.process_vibe_automation_event();
