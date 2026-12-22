# Supabase — Vibe Digital

O projeto Supabase **Vibe-Digital** já está criado e ligado ao portal.

- Região: Paris, França (West EU / `eu-west-3`)
- Project URL: configurado em `portal-config.js`
- Chave pública: configurada em `portal-config.js`
- Autenticação: Supabase Auth
- Segurança: Row Level Security (RLS) nas tabelas da aplicação

## Estrutura instalada

- `profiles`: perfis de utilizador
- `projects`: projetos dos clientes
- `content_posts`: conteúdos e publicações
- `content_approvals`: decisões de aprovação

A conta `jorge.vital.barata@gmail.com` é reconhecida como administradora através do email autenticado no servidor. Os restantes utilizadores usam a área de cliente.

## Segurança

A chave pública pode estar no frontend porque as tabelas têm políticas RLS. Nunca coloques uma chave `service_role` no site.

## Testes recomendados

1. Abrir `portal.html` e iniciar sessão com a conta de administrador.
2. Confirmar que aparece o painel de administração.
3. Criar uma conta de teste com outro email.
4. Confirmar que essa conta só consegue ver os seus próprios projetos e conteúdos.

O esquema SQL original está em `supabase/vibe-schema.sql`. Não é necessário voltar a executá-lo no projeto já configurado.
