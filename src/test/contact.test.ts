import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkContact } from "@/lib/contact";
import { handleContact, resetContactRateLimit, type ContactEnv } from "@/lib/contact-server";

const env: ContactEnv = {
  resendApiKey: "re_test",
  turnstileSecret: "ts_test",
  to: "vera@example.cz",
  from: "Web <web@example.cz>",
};
const good = {
  email: "klient@example.cz",
  message: "Dobrý den, potřebuji web pro svou poradenskou firmu.",
  turnstile: "token",
};

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://verapaukrtova.cz/api/kontakt", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

function fakeFetch(turnstileOk = true, resendOk = true) {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
    const u = String(url);
    if (u.includes("turnstile")) return Response.json({ success: turnstileOk });
    if (u.includes("resend")) return new Response("{}", { status: resendOk ? 200 : 500 });
    throw new Error(`unexpected ${u}`);
  });
}

beforeEach(() => resetContactRateLimit());

describe("checkContact", () => {
  it("accepts a real message", () => {
    expect(checkContact(good).ok).toBe(true);
  });

  it.each([
    [{ ...good, email: "nope" }, "email"],
    [{ ...good, message: "ahoj" }, "short"],
    [{ ...good, message: "asdfghjklqwertzuiopasdf" }, "short"],
    [{ ...good, message: "1234567890 1234567890 !!" }, "short"],
    [{ ...good, message: `Dobrý den ${"a".repeat(4000)}` }, "long"],
  ])("rejects %o as %s", (input, error) => {
    expect(checkContact(input)).toEqual({ ok: false, error });
  });
});

describe("handleContact", () => {
  it("answers 503 until the Vercel variables are set", async () => {
    const res = await handleContact(post(good), {}, fakeFetch());
    expect(res.status).toBe(503);
  });

  it("verifies Turnstile and mails the message as plain text with reply-to", async () => {
    const f = fakeFetch();
    const res = await handleContact(post(good), env, f);
    expect(res.status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
    const mail = JSON.parse(String(f.mock.calls[1]?.[1]?.body)) as Record<string, unknown>;
    expect(mail).toMatchObject({ to: ["vera@example.cz"], reply_to: good.email });
    expect(mail["html"]).toBeUndefined();
    expect(String(mail["text"])).toContain(good.message);
  });

  it("silently drops a filled honeypot", async () => {
    const f = fakeFetch();
    const res = await handleContact(post({ ...good, website: "spam.example" }), env, f);
    expect(res.status).toBe(200);
    expect(f).not.toHaveBeenCalled();
  });

  it("rejects a failed or missing robot check", async () => {
    expect((await handleContact(post(good), env, fakeFetch(false))).status).toBe(400);
    expect((await handleContact(post({ ...good, turnstile: "" }), env, fakeFetch())).status).toBe(
      400,
    );
  });

  it("rejects nonsense, other content types, broken and oversized bodies", async () => {
    const f = fakeFetch();
    expect((await handleContact(post({ ...good, message: "asdf" }), env, f)).status).toBe(400);
    expect((await handleContact(post("not json"), env, f)).status).toBe(400);
    expect((await handleContact(post(good, { "content-type": "text/plain" }), env, f)).status).toBe(
      415,
    );
    expect(
      (await handleContact(post({ ...good, message: "x".repeat(20_000) }), env, f)).status,
    ).toBe(413);
    expect(f).not.toHaveBeenCalled();
  });

  it("reports a failed delivery", async () => {
    expect((await handleContact(post(good), env, fakeFetch(true, false))).status).toBe(502);
  });

  it("limits a burst from one address", async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++)
      statuses.push((await handleContact(post(good), env, fakeFetch(), 1_000)).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });
});
