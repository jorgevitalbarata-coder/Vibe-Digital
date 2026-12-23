# Motor de IA da Vibe Digital

## Arquitetura atual

A interface da Vibe IA chama a Edge Function `vibe-ai` do Supabase. A função valida a sessão, aplica o limite diário por utilizador e encaminha a conversa para um servidor de inferência compatível com a API OpenAI Chat Completions.

A aplicação já não envia pedidos à OpenAI. O modelo é configurável e pode ser alojado pela Vibe Digital num servidor próprio.

## O que falta para gerar respostas

É necessário alojar um modelo de linguagem de código aberto num servidor com memória/CPU/GPU suficientes e disponibilizar um endpoint HTTPS compatível com:

`POST https://TEU-SERVIDOR/v1/chat/completions`

O servidor tem de aceitar mensagens com os papéis `system`, `user` e `assistant` e devolver `choices[0].message.content`.

## Segredos no Supabase

No Dashboard do projeto, abrir Edge Functions → Secrets e configurar:

- `VIBE_MODEL_BASE_URL`: endereço HTTPS base do servidor, sem a parte final `/chat/completions` (por exemplo, `https://ia.exemplo.pt/v1`).
- `VIBE_MODEL_NAME`: identificador exato do modelo instalado no servidor.
- `VIBE_MODEL_API_KEY`: chave privada do servidor, se este exigir autenticação.

Nunca colocar estes valores em `portal.js`, `portal.html`, `portal-config.js`, no browser ou num commit público. Não enviar chaves por mensagens.

As variáveis Supabase existentes são fornecidas pelo ambiente da Edge Function. A função continua a exigir sessão autenticada e mantém o limite de 20 mensagens/dia por utilizador.

## Estado e limitações

- Gateway do modelo: implementado e publicado na Edge Function.
- Integração do frontend: implementada.
- OpenAI: removida do caminho de execução.
- Servidor do modelo: ainda não contratado/configurado.
- Respostas inteligentes reais: ainda não testáveis até existir um endpoint HTTPS ativo.
- Segurança: as instruções do modelo incluem regras de utilização adequada à idade, mas isso não substitui moderação independente, testes de segurança, monitorização e revisão por um adulto responsável antes de disponibilizar o serviço a clientes.

A Vibe IA não é um modelo treinado do zero pela Vibe Digital. É uma aplicação própria que executa um modelo de pesos abertos num servidor configurado para o projeto.
