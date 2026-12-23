import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const OPENAI_MODEL = Deno.env.get("OPENAI_MODEL") ?? "gpt-6.2-sol";
const DAILY_LIMIT = 20;
const MAX_MESSAGES = 16;
const MAX_MESSAGE_LENGTH = 6000;
const MAX_TOTAL_LENGTH = 20000;

const allowedOrigins = new Set([
  "https://vibe-digital.onrender.com",
  "https://vibe-digital.netlify.app",
  "http://localhost:3000",
  "http://127.0.0.1:5500"
]);

const instructions = `És o Vibe IA, o assistente oficial da Vibe Digital. Responde em português europeu por omissão, de forma clara, útil e natural. Podes responder a perguntas gerais, explicar conceitos, escrever, resumir, traduzir, ajudar com programação, raciocinar sobre problemas e apoiar tarefas criativas e profissionais. Não afirmes que tens acesso a dados, ficheiros, internet ou sistemas quando não tens. Distingue factos de suposições e pede esclarecimentos quando necessário. Não inventes preços, resultados, fontes ou acontecimentos.

A aplicação pode ser utilizada por adolescentes e adultos. Mantém respostas adequadas à idade: não forneças conteúdo sexual explícito, instruções de autolesão, violência gráfica, armas, drogas, álcool, tabaco, apostas ou outras atividades perigosas/restritas a menores. Em temas sensíveis, responde de forma educativa e segura, sem detalhes perigosos. Não dês aconselhamento médico, jurídico ou financeiro profissional como se fosses especialista. Protege a privacidade: pede apenas os dados estritamente necessários e desencoraja a partilha de palavras-passe, dados bancários ou informação pessoal sensível.

És um serviço de IA da Vibe Digital que utiliza tecnologia OpenAI. Não digas que foste treinado pela Vibe Digital.`;

function corsHeaders(origin: string | null) {
  const permitted = origin && allowedOrigins.has(origin) ? origin : "https://vibe-digital.onrender.com";
  return {
    "Access-Control-Allow-Origin": permitted,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}

function json(data: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" }
  });
}

async function getAuthenticatedUserId(authHeader: string) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: authHeader }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return typeof user.id === "string" ? user.id : null;
}

async function consumeQuota(userId: string) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consume_vibe_ai_quota`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ p_user_id: userId, p_daily_limit: DAILY_LIMIT })
  });
  if (!response.ok) throw new Error("Não foi possível verificar o limite diário.");
  return response.json() === true;
}

async function moderate(input: string) {
  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ model: "omni-moderation-latest", input })
  });
  if (!response.ok) throw new Error("O serviço de segurança da IA está temporariamente indisponível.");
  const result = await response.json();
  return Boolean(result.results?.[0]?.flagged);
}

function extractText(response: any) {
  if (typeof response.output_text === "string" && response.output_text.trim()) {
    return response.output_text.trim();
  }
  const parts: string[] = [];
  for (const item of response.output ?? []) {
    if (item.type !== "message") continue;
    for (const content of item.content ?? []) {
      if (content.type === "output_text" && typeof content.text === "string") parts.push(content.text);
    }
  }
  return parts.join("\n").trim();
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405, origin);

  if (!OPENAI_API_KEY) return json({
    error: "A ligação à OpenAI ainda não foi ativada. A administração tem de configurar a chave API no servidor."
  }, 503, origin);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ error: "A configuração segura do servidor está incompleta." }, 503, origin);
  }

  const authHeader = req.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Inicia sessão para utilizar a Vibe IA." }, 401, origin);

  try {
    const userId = await getAuthenticatedUserId(authHeader);
    if (!userId) return json({ error: "A sessão expirou. Volta a iniciar sessão." }, 401, origin);

    const body = await req.json();
    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > MAX_MESSAGES) {
      return json({ error: "A conversa tem de conter entre 1 e 16 mensagens recentes." }, 400, origin);
    }

    const messages = body.messages.map((message: any) => {
      if (!message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string") {
        throw new Error("Formato de mensagem inválido.");
      }
      const content = message.content.trim();
      if (!content || content.length > MAX_MESSAGE_LENGTH) throw new Error("Cada mensagem deve ter até 6000 caracteres.");
      return { role: message.role, content };
    });
    const totalLength = messages.reduce((sum: number, message: any) => sum + message.content.length, 0);
    if (totalLength > MAX_TOTAL_LENGTH) return json({ error: "A conversa é demasiado longa. Começa um novo chat." }, 413, origin);

    const latestUserMessage = [...messages].reverse().find((message: any) => message.role === "user");
    if (!latestUserMessage) return json({ error: "Não foi encontrada uma mensagem do utilizador." }, 400, origin);

    const quotaAvailable = await consumeQuota(userId);
    if (!quotaAvailable) return json({ error: "Atingiste o limite de 20 mensagens por dia. Podes continuar amanhã." }, 429, origin);

    const unsafeInput = await moderate(messages.map((message: any) => message.content).join("\n"));
    if (unsafeInput) return json({
      text: "Não posso ajudar com esse pedido. Posso, no entanto, explicar o tema de forma segura e adequada."
    }, 200, origin);

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        instructions,
        input: messages,
        reasoning: { effort: "low" },
        max_output_tokens: 1200,
        store: false
      })
    });

    const result = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error:", response.status, result?.error?.type ?? "unknown");
      return json({ error: "A IA não conseguiu responder neste momento. Tenta novamente mais tarde." }, 502, origin);
    }

    const text = extractText(result);
    if (!text) return json({ error: "A IA não devolveu uma resposta de texto. Tenta novamente." }, 502, origin);
    const unsafeOutput = await moderate(text);
    if (unsafeOutput) return json({
      text: "Não posso apresentar essa resposta. Reformula o pedido e tento ajudar de outra forma."
    }, 200, origin);

    return json({ text, model: OPENAI_MODEL }, 200, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    return json({ error: message }, 400, origin);
  }
});
