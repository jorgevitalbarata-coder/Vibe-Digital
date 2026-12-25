-- Security hardening: restrict direct EXECUTE grants on trigger-only SECURITY DEFINER functions.
-- Trigger functions continue to run through their attached triggers.
REVOKE EXECUTE ON FUNCTION public.capture_project_decision_audit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_idea_bank_activity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_idea_bank_comment() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_idea_bank_vote() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_project_decision_links() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_audit_license_exception() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_audit_license_file() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_audit_license_project_link() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_audit_result_version() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_feedback_audit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_feedback_version_audit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_notify_feedback_mentions() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_validate_feedback_mentions() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_write_license_audit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vibe_write_result_audit() FROM PUBLIC, anon, authenticated;

-- Authenticated RPCs retain their intended role/ownership checks.
REVOKE EXECUTE ON FUNCTION public.authorize_project_launch(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.authorize_project_launch(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.client_update_launch_item(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_update_launch_item(uuid,text,text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_vibe_license_alerts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_vibe_license_alerts() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.reopen_vibe_visual_feedback_pin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reopen_vibe_visual_feedback_pin(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.resolve_vibe_visual_feedback_pin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_vibe_visual_feedback_pin(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_project_launch_approval(uuid,boolean,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_project_launch_approval(uuid,boolean,text,text) TO authenticated;
