-- Impedir permissões automáticas para anon e authenticated em novas tabelas criadas pelo role postgres no schema public.
alter default privileges in schema public revoke all on tables from anon, authenticated;
