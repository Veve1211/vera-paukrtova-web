import { checkContact, type ContactRaw } from "./contact";

/** Server settings (Vercel Environment Variables). Without them the endpoint answers 503. */
export type ContactEnv = {
  resendApiKey?: string | undefined;
  turnstileSecret?: string | undefined;
  to?: string | undefined;
  from?: string | undefined;
};

export function contactEnvFromProcess(): ContactEnv {
  return {
    resendApiKey: process.env["RESEND_API_KEY"],
    turnstileSecret: process.env["TURNSTILE_SECRET_KEY"],
    to: process.env["CONTACT_TO_EMAIL"],
    from: process.env["CONTACT_FROM_EMAIL"],
  };
}

const SUBJECT = "Nová zpráva z webu Věry Paukrtové";
const BODY_MAX_BYTES = 16_000;

// Best-effort limit per server instance (serverless instances do not share memory);
// Turnstile is the main protection, this only slows down a burst from one address.
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const recent = new Map<string, number[]>();

export function resetContactRateLimit() {
  recent.clear();
}

function rateLimited(key: string, now: number): boolean {
  const times = (recent.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) {
    recent.set(key, times);
    return true;
  }
  times.push(now);
  recent.set(key, times);
  if (recent.size > 5_000) recent.clear();
  return false;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

/** Receives the contact form, checks it and mails it to Věra through Resend. */
export async function handleContact(
  request: Request,
  env: ContactEnv,
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
): Promise<Response> {
  if (!env.resendApiKey || !env.turnstileSecret || !env.to || !env.from) {
    return json(503, { ok: false, error: "not-configured" });
  }
  if (!(request.headers.get("content-type") ?? "").startsWith("application/json")) {
    return json(415, { ok: false, error: "type" });
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).length > BODY_MAX_BYTES) {
    return json(413, { ok: false, error: "long" });
  }
  let raw: ContactRaw;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null) throw new Error("not an object");
    raw = parsed as ContactRaw;
  } catch {
    return json(400, { ok: false, error: "format" });
  }

  // Honeypot: people never see this field, bots fill it. Pretend success, send nothing.
  if (typeof raw.website === "string" && raw.website !== "") return json(200, { ok: true });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip, now)) return json(429, { ok: false, error: "rate" });

  const check = checkContact(raw);
  if (!check.ok) return json(400, { ok: false, error: check.error });

  const token = typeof raw.turnstile === "string" ? raw.turnstile : "";
  if (!token) return json(400, { ok: false, error: "robot" });
  try {
    const verify = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: env.turnstileSecret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = (await verify.json()) as { success?: boolean };
    if (result.success !== true) return json(400, { ok: false, error: "robot" });
  } catch {
    return json(502, { ok: false, error: "send" });
  }

  try {
    const sent = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.resendApiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: env.from,
        to: [env.to],
        reply_to: check.data.email,
        subject: SUBJECT,
        text: `Od: ${check.data.email}\n\n${check.data.message}`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!sent.ok) return json(502, { ok: false, error: "send" });
  } catch {
    return json(502, { ok: false, error: "send" });
  }
  return json(200, { ok: true });
}
