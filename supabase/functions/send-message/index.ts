import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-rate-ip",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VALID_CATEGORIES = new Set(["ask", "roast", "feedback", "contact"]);
const MAX_PER_HOUR = 25;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyTurnstile(token: string, secret: string): Promise<boolean> {
  const form = new URLSearchParams({ secret, response: token });
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: form,
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { success?: boolean };
  return data.success === true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  if (typeof payload.hp === "string" && payload.hp.trim() !== "") {
    return json({ error: "Invalid request." }, 400);
  }

  const category = typeof payload.category === "string" ? payload.category : "";
  if (!VALID_CATEGORIES.has(category)) {
    return json({ error: "Invalid category." }, 400);
  }

  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const maxLen = category === "contact" ? 1000 : 300;
  if (!body || body.length > maxLen) {
    return json({ error: `Message must be between 1 and ${maxLen} characters.` }, 400);
  }

  const token = typeof payload.token === "string" ? payload.token.trim() : "";
  if (!token) {
    return json({ error: "Please complete the verification check." }, 400);
  }

  const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!turnstileSecret || !supabaseUrl || !serviceRoleKey) {
    console.error("Missing env vars", {
      hasTurnstile: Boolean(turnstileSecret),
      hasUrl: Boolean(supabaseUrl),
      hasServiceRole: Boolean(serviceRoleKey),
    });
    return json({ error: "Server configuration is incomplete." }, 500);
  }

  const verified = await verifyTurnstile(token, turnstileSecret);
  if (!verified) {
    return json({ error: "Verification failed. Please try again." }, 403);
  }

  const clientIp =
    req.headers.get("x-rate-ip") ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const salt = Deno.env.get("RATE_LIMIT_SALT") || serviceRoleKey.slice(0, 16);
  const ipHash = await sha256Hex(`${clientIp}:${salt}`);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const recipientHandle =
    typeof payload.recipient_handle === "string"
      ? payload.recipient_handle.trim().toLowerCase().replace(/^@/, "")
      : "";

  let recipientId: string | null = null;
  if (recipientHandle) {
    if (!/^[a-z0-9_]{3,24}$/.test(recipientHandle)) {
      return json({ error: "Invalid recipient handle." }, 400);
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, is_paused, blocked_words")
      .eq("handle", recipientHandle)
      .maybeSingle();
    if (!profile) {
      return json({ error: "User not found." }, 404);
    }
    if (profile.is_paused) {
      return json({ error: "This user has paused receiving messages." }, 403);
    }
    if (Array.isArray(profile.blocked_words) && profile.blocked_words.length > 0) {
      const lowerText = `${body} ${payload.name || ""} ${payload.subject || ""}`.toLowerCase();
      const hit = profile.blocked_words.some((w) => {
        const clean = String(w || "").trim().toLowerCase();
        return clean.length > 0 && lowerText.includes(clean);
      });
      if (hit) {
        return json({ error: "Your message contains a blocked word." }, 400);
      }
    }
    recipientId = profile.id;
  } else {
    // Check Aneesh's AAA pause, per-tab toggle, and moderation settings before saving.
    const { data: aaaCfg } = await supabase
      .from("aaa_settings")
      .select("is_paused, pause_message, enabled_tabs")
      .eq("id", 1)
      .maybeSingle();

    if (aaaCfg?.is_paused) {
      return json(
        { error: aaaCfg.pause_message || "Messages are paused right now. Please check back later." },
        403,
      );
    }
    if (aaaCfg?.enabled_tabs && aaaCfg.enabled_tabs[category] === false) {
      return json({ error: "This message tab is currently turned off." }, 403);
    }

    const { data: modCfg } = await supabase
      .from("aaa_moderation")
      .select("blocked_words, auto_delete_days")
      .eq("id", 1)
      .maybeSingle();

    if (Array.isArray(modCfg?.blocked_words) && modCfg.blocked_words.length > 0) {
      const lowerText = `${body} ${payload.name || ""} ${payload.subject || ""}`.toLowerCase();
      const hit = modCfg.blocked_words.some((w) => {
        const clean = String(w || "").trim().toLowerCase();
        return clean.length > 0 && lowerText.includes(clean);
      });
      if (hit) {
        return json({ error: "Your message contains a blocked word." }, 400);
      }
    }

    if (typeof modCfg?.auto_delete_days === "number" && modCfg.auto_delete_days >= 1) {
      const cutoff = new Date(Date.now() - modCfg.auto_delete_days * 86400_000).toISOString();
      await supabase.from("messages").delete().is("recipient_id", null).lt("created_at", cutoff);
    }
  }

  const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();

  // Prune expired rate-limit entries so hashes are never kept past the window.
  await supabase.from("rate_limits").delete().lt("created_at", oneHourAgo);

  const { count, error: countErr } = await supabase
    .from("rate_limits")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", oneHourAgo);

  if (countErr) {
    return json({ error: "Could not process request." }, 500);
  }

  if ((count ?? 0) >= MAX_PER_HOUR) {
    return json(
      { error: "You’ve sent a few messages already. Please try again in an hour." },
      429,
    );
  }

  await supabase.from("rate_limits").insert({ ip_hash: ipHash });

  const isContact = category === "contact";
  const name = isContact && typeof payload.name === "string" ? payload.name.trim() || null : null;
  const email = isContact && typeof payload.email === "string" ? payload.email.trim() || null : null;
  const subject =
    isContact && typeof payload.subject === "string" ? payload.subject.trim() || null : null;

  if (email && !/^\S+@\S+\.\S+$/.test(email)) {
    return json({ error: "That email doesn’t look right." }, 400);
  }

  const { error: insertErr } = await supabase.from("messages").insert({
    category,
    body,
    name,
    email,
    subject,
    recipient_id: recipientId,
  });

  if (insertErr) {
    return json({ error: "Could not save message." }, 500);
  }

  // Best-effort Web Push notification to recipient's (or owner's) subscribed devices.
  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY");
  if (vapidPublic && vapidPrivate) {
    try {
      webpush.setVapidDetails(
        Deno.env.get("VAPID_SUBJECT") || "mailto:work.anishdallakoti@gmail.com",
        vapidPublic,
        vapidPrivate,
      );
      const subQuery = supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth");
      const { data: subs } = recipientId
        ? await subQuery.eq("user_id", recipientId)
        : await subQuery.eq("user_id", "8c147751-4657-43c5-abaa-df168df951f5");
      if (subs && subs.length > 0) {
        const pushPayload = JSON.stringify({
          title: recipientHandle ? `New ${category} for @${recipientHandle}` : `New ${category} message`,
          body: body.length > 120 ? body.slice(0, 117) + "…" : body,
          url: recipientId ? "/Askanything/" : "/admin/",
        });
        await Promise.all(
          subs.map(async (sub) => {
            try {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: { p256dh: sub.p256dh, auth: sub.auth },
                },
                pushPayload,
              );
            } catch (err: unknown) {
              const statusCode = (err as { statusCode?: number })?.statusCode;
              if (statusCode === 404 || statusCode === 410) {
                await supabase.from("push_subscriptions").delete().eq("id", sub.id);
              }
            }
          }),
        );
      }
    } catch (err) {
      console.error("Push notification error", err);
    }
  }

  return json({ ok: true }, 201);
});
