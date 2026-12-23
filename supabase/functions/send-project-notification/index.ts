import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
function defaultApiKey(jsonVariable: string, legacyVariable: string): string {
  try {
    const values = JSON.parse(Deno.env.get(jsonVariable) || "{}");
    const key = values.default || Object.values(values)[0];
    if (typeof key === "string" && key) return key;
  } catch {
    // Compatibilidade com projetos que ainda só disponibilizam as chaves antigas.
  }
  return Deno.env.get(legacyVariable) || "";
}
const SUPABASE_ANON_KEY = defaultApiKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const SUPABASE_SERVICE_ROLE_KEY = defaultApiKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:jorge.vital.barata@gmail.com";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") || "";
const APP_URL = Deno.env.get("APP_URL") || "https://vibe-digital.onrender.com/portal.html?view=notifications";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char] || char));

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization) return json({ error: "Authentication required" }, 401);

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401);

  let input: { action?: string; client_id?: string; project_id?: string; file_path?: string };
  try {
    input = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  // Os clientes autenticados podem consultar apenas se os canais estão configurados.
  if (input.action === "status") {
    return json({
      pushConfigured: Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY),
      emailConfigured: Boolean(RESEND_API_KEY && EMAIL_FROM),
    });
  }

  const { data: isAdmin, error: adminCheckError } = await userClient.rpc("is_vibe_admin");
  if (adminCheckError || isAdmin !== true) {
    return json({ error: "Only the Vibe Digital administrator can send delivery notifications" }, 403);
  }

  const clientId = input.client_id || "";
  const projectId = input.project_id || "";
  const filePath = input.file_path || "";
  if (!clientId || !projectId || !filePath ||
      !filePath.startsWith(clientId + "/" + projectId + "/")) {
    return json({ error: "Invalid delivery reference" }, 400);
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: notification, error: notificationError } = await admin
    .from("project_notifications")
    .select("id,client_id,project_id,file_path,file_name,project_title,message")
    .eq("client_id", clientId)
    .eq("project_id", projectId)
    .eq("file_path", filePath)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (notificationError) {
    console.error("Could not load delivery notification:", notificationError.message);
    return json({ error: "Could not load delivery notification" }, 500);
  }
  if (!notification) return json({ error: "Delivery notification not found" }, 404);

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("email,full_name")
    .eq("id", clientId)
    .maybeSingle();

  if (profileError) {
    console.error("Could not load client profile:", profileError.message);
    return json({ error: "Could not load client profile" }, 500);
  }

  const result: Record<string, unknown> = {
    push: VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY ? "pending" : "not_configured",
    email: RESEND_API_KEY && EMAIL_FROM ? "pending" : "not_configured",
  };

  const payload = JSON.stringify({
    title: "Nova entrega · Vibe Digital",
    body: notification.project_title + " — " + notification.file_name,
    url: "/portal.html?view=notifications",
    tag: "vibe-delivery-" + notification.id,
  });

  if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    try {
      webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      const { data: subscriptions, error: subscriptionsError } = await admin
        .from("push_subscriptions")
        .select("id,endpoint,subscription")
        .eq("user_id", clientId);

      if (subscriptionsError) throw subscriptionsError;
      let sent = 0;
      let expired = 0;

      for (const item of subscriptions || []) {
        try {
          await webpush.sendNotification(item.subscription, payload, { TTL: 3600 });
          sent++;
        } catch (error) {
          const statusCode = (error as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", item.id);
            expired++;
          } else {
            console.error("Push delivery failed:", statusCode || "unknown");
          }
        }
      }
      result.push = { status: "sent", sent, expired };
    } catch (error) {
      console.error("Push delivery error:", error instanceof Error ? error.message : "unknown");
      result.push = { status: "error" };
    }
  }

  const email = String(profile?.email || "").trim();
  if (RESEND_API_KEY && EMAIL_FROM && email) {
    try {
      const projectTitle = String(notification.project_title || "o teu projeto");
      const fileName = String(notification.file_name || "novo ficheiro");
      const html = '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172b45">' +
        '<h2 style="color:#071d3a">Tens uma nova entrega</h2>' +
        '<p>Foi disponibilizado um novo ficheiro no teu projeto <strong>' + escapeHtml(projectTitle) + '</strong>.</p>' +
        '<p>Ficheiro: <strong>' + escapeHtml(fileName) + '</strong></p>' +
        '<p><a href="' + escapeHtml(APP_URL) + '" style="display:inline-block;padding:12px 18px;background:#087bf0;color:#fff;text-decoration:none;border-radius:8px">Abrir área de cliente</a></p>' +
        '<p style="font-size:12px;color:#75859a">Vibe Digital</p></div>';
      const textBody = "Tens uma nova entrega na Vibe Digital. Projeto: " + projectTitle +
        ". Ficheiro: " + fileName + ". Abre a tua área de cliente: " + APP_URL;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: [email],
          subject: "Nova entrega no teu projeto — Vibe Digital",
          html,
          text: textBody,
        }),
      });
      if (!response.ok) {
        const responseText = await response.text();
        console.error("Email provider returned an error:", response.status, responseText.slice(0, 500));
        result.email = { status: "error", code: response.status };
      } else {
        const responseData = await response.json().catch(() => ({}));
        result.email = { status: "sent", id: responseData.id || null };
      }
    } catch (error) {
      console.error("Email delivery failed:", error instanceof Error ? error.message : "unknown");
      result.email = { status: "error" };
    }
  } else if (!email) {
    result.email = "no_client_email";
  }

  return json({ ok: true, delivery: result });
});
