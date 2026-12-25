-- Optimize RLS identity lookups without changing policy access conditions.
-- Wrap auth.uid() in scalar subqueries to avoid evaluating it once per row.
DO $vibe_rls_opt$
DECLARE
  r record;
  using_expr text;
  check_expr text;
  statement text;
BEGIN
  FOR r IN
    SELECT n.nspname, c.relname, p.polname,
           pg_get_expr(p.polqual, p.polrelid) AS using_expr,
           pg_get_expr(p.polwithcheck, p.polrelid) AS check_expr
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND (c.relname, p.polname) IN (
      ('idea_bank','idea bank read own or admin'),
      ('idea_bank','idea bank insert own or admin'),
      ('idea_bank','idea bank update admin or owner draft'),
      ('idea_bank_references','idea bank refs read'),
      ('client_brand_profiles','brand profiles visible to owner and admin'),
      ('vibe_visual_feedback_sessions','vibe_visual_sessions_client_read'),
      ('vibe_visual_feedback_sessions','vibe_visual_sessions_client_create'),
      ('client_reference_items','reference items read own or admin'),
      ('project_decisions','admin only insert project decisions'),
      ('client_reference_items','reference items insert own or admin'),
      ('client_reference_items','reference items update own or admin'),
      ('client_reference_items','reference items delete own or admin'),
      ('client_briefings','briefings read own or admin'),
      ('client_briefings','briefings insert own or admin'),
      ('project_launch_checklists','launch_checklists_client_read'),
      ('client_briefings','briefings delete admin or own received'),
      ('project_launch_checklist_items','launch_items_client_read'),
      ('project_launch_checklist_activity','launch_activity_client_read'),
      ('project_launch_checklist_activity','launch_activity_client_comment'),
      ('idea_bank_references','idea bank refs insert'),
      ('idea_bank_references','idea bank refs delete admin or creator'),
      ('idea_bank_votes','idea bank votes read'),
      ('idea_bank_votes','idea bank votes insert'),
      ('idea_bank_votes','idea bank votes delete own'),
      ('idea_bank_comments','idea bank comments read'),
      ('idea_bank_comments','idea bank comments insert'),
      ('idea_bank_activity','idea bank activity read own'),
      ('vibe_visual_feedback_versions','vibe_visual_versions_client_read'),
      ('vibe_visual_feedback_versions','vibe_visual_versions_client_create'),
      ('vibe_visual_feedback_pins','vibe_visual_pins_client_read'),
      ('vibe_visual_feedback_comments','vibe_visual_comments_client_read'),
      ('vibe_visual_feedback_notifications','vibe_visual_notifications_own'),
      ('vibe_visual_feedback_notifications','vibe_visual_notifications_update_own'),
      ('vibe_visual_feedback_activity','vibe_visual_activity_read'),
      ('vibe_result_archives','vibe_result_archives_client_read'),
      ('vibe_result_versions','vibe_result_versions_client_read'),
      ('vibe_visual_feedback_comments','vibe_visual_comments_client_create'),
      ('vibe_visual_feedback_pins','vibe_visual_pins_client_create')
      )
  LOOP
    using_expr := CASE WHEN r.using_expr IS NULL THEN NULL
      ELSE replace(r.using_expr, 'auth.uid()', '(SELECT auth.uid())') END;
    check_expr := CASE WHEN r.check_expr IS NULL THEN NULL
      ELSE replace(r.check_expr, 'auth.uid()', '(SELECT auth.uid())') END;

    IF using_expr IS DISTINCT FROM r.using_expr
       OR check_expr IS DISTINCT FROM r.check_expr THEN
      statement := format('ALTER POLICY %I ON %I.%I',
                          r.polname, r.nspname, r.relname);
      IF using_expr IS NOT NULL THEN
        statement := statement || format(' USING (%s)', using_expr);
      END IF;
      IF check_expr IS NOT NULL THEN
        statement := statement || format(' WITH CHECK (%s)', check_expr);
      END IF;
      EXECUTE statement;
    END IF;
  END LOOP;
END
$vibe_rls_opt$;
