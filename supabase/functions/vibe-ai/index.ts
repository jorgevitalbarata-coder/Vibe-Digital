import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MODEL_BASE_URL = (Deno.env.get("VIBE_MODEL_BASE_URL") ?? "").replace(/\/+$/, "");
const MODEL_NAME = Deno.env.get("VIBE_MODEL_NAME") ?? "qwen3:8b";
const MODEL_API_KEY = Deno.env.get("VIBE_MODEL_API_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const DAILY_LIMIT = 20;
const MAX_MESSAGES = 16;
const MAX_MESSAGE_LENGTH = 6000;
const MAX_TOTAL_LENGTH = 20000;

const allowedOrigins = new Set([
  "https://vibe-digital.onrender.com",
  "http://localhost:3000",
  "http://127.0.0.1:5500"
]);

const instructions = `És a Vibe IA, o assistente oficial da Vibe Digital. Responde em português europeu por omissão, de forma clara, útil e natural. Gera respostas originais de acordo com o contexto; não uses respostas fixas nem digas que és um sistema de respostas predefinidas. Podes responder a perguntas gerais, explicar conceitos, escrever, resumir, traduzir, ajudar com programação, raciocinar sobre problemas e apoiar tarefas criativas e profissionais. Não afirmes que tens acesso a dados, ficheiros, internet ou sistemas quando não tens. Distingue factos de suposições e pede esclarecimentos quando necessário. Não inventes preços, resultados, fontes ou acontecimentos.

A aplicação pode ser utilizada por adolescentes e adultos. Mantém respostas adequadas à idade: não forneças conteúdo sexual explícito, instruções de autolesão, violência gráfica, instruções de armas, drogas, álcool, tabaco, apostas ou outras atividades perigosas/restritas a menores. Em temas sensíveis, responde de forma educativa e segura, sem detalhes perigosos. Não dês aconselhamento médico, jurídico ou financeiro profissional como se fosses especialista. Protege a privacidade: pede apenas os dados estritamente necessários e desencoraja a partilha de palavras-passe, dados bancários ou informação pessoal sensível.

És a Vibe IA. Não afirmes que foste treinada do zero pela Vibe Digital nem que tens capacidades que não foram ligadas.`;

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

function extractText(result: any) {
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) return content.map((part: any) => part?.text ?? "").join("").trim();
  return "";
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405, origin);

  if (!MODEL_BASE_URL) return json({
    error: "O motor Vibe IA está preparado, mas falta ligar o servidor do modelo de linguagem."
  }, 503, origin);

  if (!/^https:\/\//i.test(MODEL_BASE_URL) && !/^http:\/\/(localhost|127\\.0\\.0\\.1)(:\\d+)?\//i.test(MODEL_BASE_URL)) {
    return json({ error: "O endereço do servidor de IA tem de usar HTTPS." }, 503, origin);
  }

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
    if (!messages.some((message: any) => message.role === "user")) {
      return json({ error: "Não foi encontrada uma mensagem do utilizador." }, 400, origin);
    }

    const quotaAvailable = await consumeQuota(userId);
    if (!quotaAvailable) return json({ error: "Atingiste o limite de 20 mensagens por dia. Podes continuar amanhã." }, 429, origin);

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (MODEL_API_KEY) headers.Authorization = `Bearer ${MODEL_API_KEY}`;

    const response = await fetch(`${MODEL_BASE_URL}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [{ role: "system", content: instructions }, ...messages],
        temperature: 0.7,
        max_tokens: 1200,
        stream: false
      })
    });

    if (!response.ok) {
      console.error("Vibe model server error:", response.status);
      return json({ error: "O servidor do modelo Vibe IA está indisponível. Tenta novamente mais tarde." }, 502, origin);
    }

    const result = await response.json();
    const answer = extractText(result);
    if (!answer) return json({ error: "O modelo não devolveu uma resposta de texto." }, 502, origin);
    return json({ text: answer, model: MODEL_NAME }, 200, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    console.error("Vibe IA request failed:", message);
    return json({ error: "Não foi possível obter uma resposta do motor Vibe IA. Tenta novamente." }, 500, origin);
  }
});
