# Configurar a Área Reservada da Vibe Digital

A interface está em `portal.html`. A autenticação e os dados privados usam Supabase.

## 1. Criar o projeto
Cria um projeto Supabase dedicado à Vibe Digital (separado de outros projetos). Não uses a chave `service_role` no site.

## 2. Criar as tabelas e regras
No Supabase, abre **SQL Editor**, cria uma nova query, copia todo o conteúdo de `supabase/vibe-schema.sql` e executa.

O esquema cria perfis, projetos, conteúdos e aprovações. As políticas RLS fazem a separação dos dados. A conta `jorge.vital.barata@gmail.com` é reconhecida como administradora pelo email autenticado no servidor.

## 3. Ligar o site ao Supabase
No painel do Supabase, abre **Project Settings → API** e copia:
- Project URL
- anon/public key

Coloca os dois valores em `portal-config.js`:
```js
window.VIBE_SUPABASE_URL = "https://TEU-PROJETO.supabase.co";
window.VIBE_SUPABASE_ANON_KEY = "A_TUA_CHAVE_ANON_PUBLIC";
```
A chave anon/public pode estar no frontend quando as políticas RLS estão corretamente ativas. Nunca coloques a chave `service_role` neste ficheiro.

## 4. Criar as contas
Abre `portal.html`, cria a conta de administrador com `jorge.vital.barata@gmail.com` e confirma o email se a confirmação estiver ativa no Supabase. Os restantes utilizadores criam as próprias contas e entram na área de cliente.

## 5. Testar antes de publicar
- Entra com a conta de administrador e confirma que aparece o painel de administração.
- Cria uma conta de teste com outro email e confirma que só aparece a área de cliente.
- Confirma que o cliente não consegue consultar os projetos de outra conta.

**Importante:** até preencheres a configuração Supabase e executares o SQL, a interface está preparada mas o registo, início de sessão e dados ainda não funcionam. O site público e o formulário de contacto continuam separados desta área.
