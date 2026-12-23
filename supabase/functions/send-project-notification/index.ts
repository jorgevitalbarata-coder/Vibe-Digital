import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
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
  if (!authorization || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return json({ error: "Authentication or function configuration missing" }, 401);
  }

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401);

  let input: { action?: string; notification_id?: string; client_id?: string; project_id?: string; file_path?: string };
  try { input = await req.json(); }
  catch { return json({ error: "Invalid JSON body" }, 400); }

  if (input.action === "status") {
    return json({
      pushConfigured: Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY),
      emailConfigured: Boolean(RESEND_API_KEY && EMAIL_FROM),
    });
  }

  const { data: isAdmin, error: adminCheckError } = await userClient.rpc("is_vibe_admin");
  if (adminCheckError || isAdmin !== true) return json({ error: "Administrator access required" }, 403);
  if (!SUPABASE_SERVICE_ROLE_KEY) return json({ error: "Server secret key is not configured" }, 503);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let notificationQuery = admin.from("project_notifications")
    .select("id,client_id,project_id,file_path,file_name,project_title,message");
  if (input.notification_id) {
    notificationQuery = notificationQuery.eq("id", input.notification_id);
  } else {
    const clientId = input.client_id || "";
    const projectId = input.project_id || "";
    const filePath = input.file_path || "";
    if (!clientId || !projectId || !filePath ||
        !filePath.startsWith(clientId + "/" + projectId + "/")) {
      return json({ error: "Invalid notification reference" }, 400);
    }
    notificationQuery = notificationQuery.eq("client_id", clientId)
      .eq("project_id", projectId).eq("file_path", filePath);
  }
  const { data: notification, error: notificationError } = await notificationQuery
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (notificationError) {
    console.error("Could not load notification:", notificationError.message);
    return json({ error: "Could not load notification" }, 500);
  }
  if (!notification) return json({ error: "Notification not found" }, 404);

  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("email,full_name").eq("id", notification.client_id).maybeSingle();
  if (profileError) {
    console.error("Could not load client profile:", profileError.message);
    return json({ error: "Could not load client profile" }, 500);
  }

  const notificationPath = String(notification.file_path || "");
  const isPlan = notificationPath.startsWith("__plan__/");
  const isEvent = notificationPath.startsWith("__event__/");
  const targetUrl = isPlan
    ? APP_URL.replace(/view=notifications/, "view=plans")
    : APP_URL;
  const title = isPlan ? "Atualização do teu plano · Vibe Digital"
    : isEvent ? "Atualização do projeto · Vibe Digital"
    : "Nova entrega · Vibe Digital";
  const body = String(notification.message || notification.file_name || "Tens uma nova atualização na Vibe Digital.");
  const result: Record<string, unknown> = {
    push: VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY ? "pending" : "not_configured",
    email: RESEND_API_KEY && EMAIL_FROM ? "pending" : "not_configured",
  };

  const logChannel = async (channel: "push" | "email", status: string, providerReference = "", errorCode = "") => {
    const allowed = ["sent", "error", "not_configured", "no_subscription", "no_email"];
    await admin.from("notification_delivery_logs").insert({
      notification_id: notification.id,
      client_id: notification.client_id,
      channel,
      status: allowed.includes(status) ? status : "error",
      provider_reference: providerReference.slice(0, 300),
      error_code: errorCode.slice(0, 80),
    });
  };

  if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    try {
      webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      const { data: subscriptions, error: subscriptionsError } = await admin.from("push_subscriptions")
        .select("id,endpoint,subscription").eq("user_id", notification.client_id);
      if (subscriptionsError) throw subscriptionsError;
      let sent = 0, expired = 0, failed = 0;
      for (const item of subscriptions || []) {
        try {
          await webpush.sendNotification(item.subscription, JSON.stringify({
            title, body, url: targetUrl, tag: "vibe-notification-" + notification.id,
          }), { TTL: 3600 });
          sent++;
        } catch (error) {
          const statusCode = (error as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", item.id);
            expired++;
          } else {
            failed++;
            console.error("Push delivery failed:", statusCode || "unknown");
          }
        }
      }
      const pushStatus = sent ? "sent" : (subscriptions?.length ? "error" : "no_subscription");
      result.push = { status: pushStatus, sent, expired, failed };
      await logChannel("push", pushStatus, "", failed ? "partial_failure" : "");
    } catch (error) {
      console.error("Push delivery error:", error instanceof Error ? error.message : "unknown");
      result.push = { status: "error" };
      await logChannel("push", "error", "", "push_send_failed");
    }
  } else {
    await logChannel("push", "not_configured");
  }

  const email = String(profile?.email || "").trim();
  if (RESEND_API_KEY && EMAIL_FROM && email) {
    try {
      const projectOrPlan = String(notification.project_title || "a tua área de cliente");
      const heading = isPlan ? "Tens uma atualização do teu plano"
        : isEvent ? "O teu projeto teve uma atualização"
        : "Tens uma nova entrega";
      const html = '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172b45">' +
        '<h2 style="color:#071d3a">' + escapeHtml(heading) + '</h2>' +
        '<p><strong>' + escapeHtml(projectOrPlan) + '</strong></p>' +
        '<p>' + escapeHtml(body) + '</p>' +
        '<p><a href="' + escapeHtml(targetUrl) + '" style="display:inline-block;padding:12px 18px;background:#087bf0;color:#fff;text-decoration:none;border-radius:8px">Abrir Vibe Digital</a></p>' +
        '<p style="font-size:12px;color:#75859a">Vibe Digital</p></div>';
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: EMAIL_FROM, to: [email],
          subject: heading + " — Vibe Digital",
          html,
          text: heading + ". " + projectOrPlan + ". " + body + " " + targetUrl,
        }),
      });
      if (!response.ok) {
        const responseText = await response.text();
        console.error("Email provider returned an error:", response.status, responseText.slice(0, 300));
        result.email = { status: "error", code: response.status };
        await logChannel("email", "error", "", String(response.status));
      } else {
        const responseData = await response.json().catch(() => ({}));
        result.email = { status: "sent", id: responseData.id || null };
        await logChannel("email", "sent", String(responseData.id || ""));
      }
    } catch (error) {
      console.error("Email delivery failed:", error instanceof Error ? error.message : "unknown");
      result.email = { status: "error" };
      await logChannel("email", "error", "", "email_send_failed");
    }
  } else if (!email) {
    result.email = "no_email";
    await logChannel("email", "no_email");
  } else {
    await logChannel("email", "not_configured");
  }

  return json({ ok: true, notification_id: notification.id, delivery: result });
});
