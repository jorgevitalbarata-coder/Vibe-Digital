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


## Funcionalidades adicionais instaladas

- Pedidos de novos projetos e subprojetos enviados a partir da aba **Projetos** da área de cliente.
- O cliente pode pedir um projeto novo ou um subprojeto associado a um projeto que já possui; os pedidos ficam com estado **Pendente** até decisão administrativa.
- A administração tem a aba **Pedidos de projetos**, onde consulta os dados e pode **Aceitar**, **Colocar em espera** ou **Recusar**. Um projeto só é criado/associado à conta do cliente depois de ser aceite.
- Os clientes só consultam os seus próprios pedidos e projetos. As decisões são exclusivas da administração, através de RLS no Supabase.
- Pedidos do formulário público guardados em `contact_requests` e visíveis no painel de administração.
- Aprovações guardadas em `content_approvals` e atualização do estado da publicação através da função segura `submit_vibe_approval`.
- Histórico de atividade em `activity_logs`, com eventos de projetos, conteúdos, aprovações, pedidos de contacto e envios de ficheiros.
- Armazenamento privado `vibe-client-files`, com acesso limitado ao cliente respetivo e à administração. Limite de 50 MB por ficheiro.
- O formulário público envia para a base de dados e continua a tentar enviar uma cópia por Formspree.
- Área de **Entregas** para a administração selecionar o cliente e o projeto e enviar fotografias, vídeos e documentos até 50 MB por ficheiro.
- Notificações internas ao cliente sempre que a administração envia um ficheiro para um projeto, com ligação direta ao ficheiro e ao projeto.
- Atualização automática do painel através de Supabase Realtime, com atualização de segurança periódica e ao regressar ao separador.
- Gestão de trabalhos **Terminados** e **Arquivados**, com opção de os repor na lista de ativos sem perder os materiais.


A migração destas funcionalidades já foi aplicada no projeto Supabase ativo. Não voltes a executar o SQL no projeto já configurado.


## Autenticação sem confirmação de email e recuperação de palavra-passe

Para permitir que novos clientes entrem imediatamente após o registo, abre Supabase Dashboard → Authentication → Sign In / Providers → Email e desativa **Confirm email**. A aplicação já trata o registo com sessão imediata quando esta opção está desligada. O controlo é uma definição do serviço Auth e não pode ser alterado pelo JavaScript público do site.

A ligação **Esqueceu a palavra-passe?** envia um email de recuperação. O cliente abre o link e define uma nova palavra-passe no próprio portal. O endereço do portal publicado deve estar incluído em Authentication → URL Configuration → Redirect URLs.
