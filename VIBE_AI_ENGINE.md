# Vibe IA — arquitetura central

> **Estado em 24/12/2026: desativada.** A Vibe IA foi retirada do portal por enquanto. A Edge Function `vibe-ai` responde com HTTP 410 e não chama qualquer modelo nem consome quota. Este documento fica apenas como registo da arquitetura antiga; não configures serviços, chaves ou quotas com base nestas instruções enquanto a funcionalidade não for reativada.

## Funcionamento

A Vibe IA usa um modelo de linguagem alojado num servidor central, chamado pela Supabase Edge Function `vibe-ai`. O navegador não descarrega nem executa o modelo. Assim, a inferência é partilhada pela aplicação e não fica dependente da GPU ou da cache de cada dispositivo.

As respostas são geradas dinamicamente pelo modelo a partir das mensagens e do contexto. Não existe uma biblioteca de respostas prontas nem um sistema de perguntas/respostas fixas. Os botões de sugestões da interface são apenas exemplos de pedidos que o utilizador pode editar ou ignorar.

## Conta e histórico

- As conversas ficam em `vibe_ai_conversations`.
- As mensagens ficam em `vibe_ai_messages`.
- Cada registo pertence ao UUID da conta autenticada.
- Row Level Security (RLS) limita o acesso aos dados ao respetivo proprietário.
- Ao iniciar sessão noutro dispositivo, o histórico é carregado a partir do Supabase.
- As mensagens são guardadas na base de dados; o modelo de inferência é central e não é copiado para a conta.

## Serviço de inferência

A Edge Function `vibe-ai` valida a sessão, aplica o limite diário e encaminha as mensagens para um endpoint compatível com OpenAI Chat Completions.

Secrets necessários no projeto Supabase, apenas depois de existir um serviço de inferência alojado:
- `VIBE_MODEL_BASE_URL`: URL HTTPS base do endpoint, sem o sufixo `/chat/completions`.
- `VIBE_MODEL_NAME`: identificador exato do modelo disponibilizado pelo fornecedor.
- `VIBE_MODEL_API_KEY`: chave privada do fornecedor, se exigida. Nunca colocar esta chave no frontend, no GitHub ou em mensagens.

**Estado atual:** a Edge Function está ativa e preparada, mas o endpoint do modelo ainda não está configurado. Enquanto `VIBE_MODEL_BASE_URL` não existir, a função devolve HTTP 503. Por isso, o histórico por conta está preparado, mas a geração de respostas ainda não fica operacional até ligar o serviço central.

## Limites e segurança

- A função limita a utilização a 20 pedidos por dia por conta.
- Só aceita mensagens recentes de utilizador/assistente, com limites de tamanho.
- O prompt do servidor pede respostas originais e adequadas à idade, sem respostas predefinidas.
- Não se devem guardar chaves privadas no cliente.
- A contratação/configuração de alojamento ou serviços pagos deve ser feita com um responsável, se aplicável.

## Ficheiros

- `portal.js`: interface, invocação da Edge Function e persistência das conversas.
- `portal.html`: interface e histórico de conversas.
- `supabase/functions/vibe-ai/index.ts`: autenticação, quota e encaminhamento para o modelo.
- `supabase/migrations/20261223225452_create_vibe_ai_account_conversations.sql`: esquema do histórico por conta.
