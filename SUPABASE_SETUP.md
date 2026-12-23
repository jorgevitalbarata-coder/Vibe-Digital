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

A conta de administração é validada pelo identificador interno da conta autenticada, através da função `public.is_vibe_admin()` no Supabase. A autorização não depende de um email ou nome editável no perfil. Os restantes utilizadores usam a área de cliente.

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


## Notificações push e email de entregas

A tabela `push_subscriptions` foi criada com RLS: cada cliente só pode gerir as subscrições da própria conta. A Edge Function `send-project-notification` está publicada e exige uma sessão válida; também confirma no servidor que o pedido vem da conta administradora. Ao enviar um ficheiro para um projeto, o portal chama esta função para tentar enviar uma notificação push e, quando o serviço de email estiver configurado, um email ao cliente.

Para ativar os avisos push, abre Supabase Dashboard → **Edge Function Secrets** e adiciona:

- `VAPID_PUBLIC_KEY`: a mesma chave pública que está em `portal-config.js`.
- `VAPID_PRIVATE_KEY`: chave privada fornecida separadamente ao administrador. Mantém-na apenas nos secrets do Supabase; nunca a coloques no GitHub nem em ficheiros públicos.

O cliente tem depois de abrir a área reservada, entrar em **Notificações** e carregar em **Ativar alertas no telemóvel** em cada dispositivo. O navegador tem de suportar Web Push e o site tem de estar em HTTPS.

### Emails automáticos aos clientes

O envio de emails usa a API de email transacional Resend, através da Edge Function, sem expor a chave no navegador. Para ativar, cria uma chave Resend e verifica um domínio/endereço remetente, e adiciona também nos **Edge Function Secrets**:

- `RESEND_API_KEY`: chave privada da conta Resend.
- `EMAIL_FROM`: remetente aprovado pelo Resend, por exemplo `Vibe Digital <notificacoes@teudominio>`.
- `APP_URL` (opcional): URL público da área reservada; por omissão é `https://vibe-digital.onrender.com/portal.html?view=notifications`.

Sem `RESEND_API_KEY` e `EMAIL_FROM`, os emails automáticos aos clientes ficam inativos; as notificações internas continuam a funcionar e os push funcionam separadamente. A chave Resend deve ficar apenas nos secrets do Supabase. Nunca a coloques em `portal-config.js`, no HTML ou no GitHub.

A Edge Function usa as variáveis de API disponibilizadas pelo próprio Supabase e não exige colocar a chave `service_role` no frontend.


## Permissões e rotina antiga da Agenda

As tabelas públicas da aplicação têm RLS ativo. A função `anon` não tem permissões de tabela; os utilizadores autenticados recebem apenas as operações necessárias a cada área. Ao criares tabelas novas, ativa RLS e concede explicitamente apenas as permissões necessárias.

A antiga Edge Function `send-reminders`, herdada da Agenda, foi desativada. O projeto Vibe Digital não utiliza as tabelas `agenda_items` nem o sistema de lembretes da Agenda.


## Histórico de migrações

Os **38 ficheiros de migração** em `supabase/migrations/` foram recuperados do histórico real `supabase_migrations.schema_migrations` do projeto Supabase. Os nomes e as versões correspondem aos registos remotos. As primeiras migrações são históricas da antiga Agenda; mantêm-se no GitHub para preservar a sequência original, mas a estrutura atual da Vibe Digital já não contém as tabelas da Agenda.

Para trabalhar na base de dados já ligada, confirma primeiro a ligação com `supabase link` e consulta `supabase migration list`. Não uses `supabase migration repair` para esconder diferenças. Só executa `supabase db push` quando a lista local e remota estiver sincronizada e souberes que há uma migração nova por aplicar.

Para criar uma instalação limpa da Vibe Digital, usa `supabase/vibe-schema.sql` como fotografia do esquema final, em vez de executar manualmente as antigas migrações da Agenda. Depois, publica as Edge Functions e configura os secrets necessários.

As novas tabelas criadas pelas migrações através do role `postgres` deixam de atribuir permissões por defeito a `anon` e `authenticated`. Continua a ser necessário definir RLS e conceder explicitamente as permissões mínimas de cada tabela.


## Pré-visualização de cliente

A administração tem o botão **Ver como cliente**. A pré-visualização troca apenas a interface e filtra os dados para a conta escolhida; a sessão Supabase continua a ser a sessão real do administrador. É um modo de leitura: não permite criar pedidos, enviar mensagens como cliente, aprovar conteúdos ou alterar a conta do cliente.

## Cronologia e planos mensais

- `project_timeline` regista criação de projeto, alterações de estado, arquivamento, reposição e atualizações publicadas pela administração.
- `monthly_plan_subscriptions` guarda propostas negociáveis, preço mensal acordado, condições, estado, início, renovação e estado de pagamento.
- `monthly_plan_responses` guarda a resposta do cliente a cada versão de uma proposta.
- `monthly_plan_payments` mantém o histórico de pagamentos registados manualmente. Não existe cobrança automática por cartão.
- Os planos vencidos passam a «Em atraso» quando a administração abre/atualiza o painel. Isto não é um agendador em segundo plano.

## Notificações

As notificações dentro do portal são independentes do email e do push. A Edge Function `send-project-notification` valida a sessão e a função de administração, envia os canais configurados e regista os resultados em `notification_delivery_logs`.

Para ativar os canais externos, configura nos **Supabase → Edge Functions → Secrets** (sem colocar estes valores no GitHub ou no frontend):
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (por exemplo, um endereço de contacto válido)
- `RESEND_API_KEY`
- `EMAIL_FROM` (remetente num domínio verificado no Resend)
- `APP_URL` (opcional; URL público do portal)

A chave VAPID pública usada pelo navegador fica em `portal-config.js`; a chave privada permanece apenas nos secrets do Supabase. Depois de guardar os secrets, publica novamente a Edge Function.
**Rotação VAPID:** se a chave privada VAPID anterior já foi partilhada fora do gestor de secrets, gera um novo par. Atualiza a chave pública em `portal-config.js` e nos secrets `VAPID_PUBLIC_KEY`, e guarda a chave privada apenas em `VAPID_PRIVATE_KEY` no Supabase. Nunca coloques a chave privada no GitHub nem a envies por chat.
 O ecrã Administração → Notificações mostra se Push e Email estão configurados e o histórico de tentativas.

A migração `20261223132244_remove_legacy_agenda_schema.sql` remove as tabelas exclusivas da Agenda e os seus campos antigos de perfil. A tabela `push_subscriptions` é mantida porque é usada pelos alertas da Vibe Digital.


## Pré-visualização interativa da própria conta de administração

- O botão **Ver área cliente** abre a interface de cliente associada exclusivamente ao ID da própria conta de administração; não existe seletor de clientes nesta pré-visualização.
- A sessão continua autenticada como administração. O botão **Administração** fica no cabeçalho, junto às notificações, para regressar ao painel.
- As ações de cliente em pré-visualização (pedidos de projeto, pedidos de plano, respostas a propostas e mensagens) só podem gravar registos cujo `client_id` seja igual a `auth.uid()`. As políticas RLS continuam a impedir ações em nome de outros clientes.
- A migração `20261223144000_allow_admin_self_client_preview_actions.sql` aplica estas regras de forma restrita.
- A fotografia Google é obtida dos metadados/identidade Google; contas sem imagem mostram a inicial.
