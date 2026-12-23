
create index if not exists monthly_plan_payments_recorded_by_idx on public.monthly_plan_payments(recorded_by);
create index if not exists monthly_plan_responses_client_id_idx on public.monthly_plan_responses(client_id);
create index if not exists monthly_plan_subscriptions_created_by_idx on public.monthly_plan_subscriptions(created_by);
create index if not exists monthly_plan_subscriptions_plan_request_id_idx on public.monthly_plan_subscriptions(plan_request_id);
create index if not exists monthly_plan_subscriptions_project_id_idx on public.monthly_plan_subscriptions(project_id);
create index if not exists notification_delivery_logs_client_id_idx on public.notification_delivery_logs(client_id);
create index if not exists notification_delivery_logs_notification_id_idx on public.notification_delivery_logs(notification_id);
create index if not exists project_timeline_actor_id_idx on public.project_timeline(actor_id);
