# Vibe Digital — versão Android

A Vibe Digital pode ser instalada no Android como uma aplicação web (PWA), sem Play Store e sem instalar um APK.

## Como instalar

1. Abre o site publicado da Vibe Digital no Google Chrome do telemóvel Android.
2. Carrega em **Instalar Vibe Digital**, quando o botão aparecer.
3. Confirma a instalação.
4. A aplicação fica disponível no ecrã inicial e abre em modo de aplicação.

Se o botão não aparecer, abre o menu **⋮** do Chrome e escolhe **Instalar aplicação** ou **Adicionar ao ecrã principal**.

## O que fica disponível

- Site e serviços da Vibe Digital.
- Registo e início de sessão.
- Área reservada de clientes e administração.
- Formulário de contacto ligado ao Supabase.
- Ícone e janela próprios, sem a barra normal do navegador.

## Ligação à Internet

É necessária ligação à Internet para autenticação, envio de formulários, ficheiros e carregamento de dados do Supabase. O modo offline guarda apenas a estrutura base do site para permitir abrir a aplicação; não guarda nem altera dados privados do cliente.

## Atualizações

Quando o site é atualizado e o telemóvel volta a ter Internet, a aplicação recebe os novos ficheiros através do service worker.

## APK

Esta configuração cria a versão Android instalável através do Chrome (PWA). Não gera um ficheiro APK nem publica a aplicação na Google Play.
