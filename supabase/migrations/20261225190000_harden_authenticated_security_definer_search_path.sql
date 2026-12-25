-- Harden SECURITY DEFINER RPCs against search_path object shadowing.
-- All table and non-built-in function references in these routines are schema-qualified.
alter function public.authorize_project_launch(uuid) set search_path = '';
alter function public.client_update_launch_item(uuid, text, text) set search_path = '';
alter function public.generate_vibe_license_alerts() set search_path = '';
alter function public.reopen_vibe_visual_feedback_pin(uuid) set search_path = '';
alter function public.resolve_vibe_visual_feedback_pin(uuid) set search_path = '';
alter function public.submit_project_launch_approval(uuid, boolean, text, text) set search_path = '';
