import { useEffect, useRef, useState, type FormEvent } from "react";

import { content, links } from "@/content/site";
import { CONTACT_LIMITS, checkContact } from "@/lib/contact";

const field =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const button =
  "min-h-12 justify-self-start rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60";
const box =
  "grid max-w-xl gap-4 rounded-2xl border border-border bg-card p-5 text-foreground sm:p-6";

/** Public Turnstile site key (Vercel Environment Variable, read at build time). */
const TURNSTILE_SITE_KEY: string = import.meta.env["VITE_TURNSTILE_SITE_KEY"] ?? "";

/**
 * With the Turnstile site key set, the form sends to our own `/api/kontakt` on Vercel.
 * Without it, it keeps posting to FormSubmit (their captcha page is the bot check).
 */
export function ContactForm() {
  const recipient = links.email;
  if (!recipient) return null;
  return TURNSTILE_SITE_KEY ? (
    <OwnContactForm siteKey={TURNSTILE_SITE_KEY} />
  ) : (
    <FormSubmitForm recipient={recipient} />
  );
}

function Fields() {
  const copy = content.contactForm;
  return (
    <>
      <label className="grid gap-1.5 text-sm font-medium">
        {copy.email}
        <input
          className={field}
          type="email"
          name="email"
          autoComplete="email"
          maxLength={CONTACT_LIMITS.emailMax}
          required
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        {copy.message}
        <textarea
          className={field}
          name="message"
          rows={4}
          minLength={CONTACT_LIMITS.messageMin}
          maxLength={CONTACT_LIMITS.messageMax}
          aria-describedby="contact-message-hint"
          required
        />
        <span id="contact-message-hint" className="text-xs font-normal text-muted-foreground">
          {copy.messageHint}
        </span>
      </label>
    </>
  );
}

function FormSubmitForm({ recipient }: { recipient: string }) {
  const copy = content.contactForm;
  return (
    <form action={`https://formsubmit.co/${recipient}`} method="post" className={box}>
      <input type="hidden" name="_subject" value={copy.subject} />
      <input
        type="text"
        name="_honey"
        aria-label="Nevyplňujte"
        autoComplete="off"
        tabIndex={-1}
        hidden
      />
      <Fields />
      <p className="text-sm text-muted-foreground">{copy.dataUse}</p>
      <button type="submit" className={button}>
        {copy.submit}
      </button>
    </form>
  );
}

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SCRIPT}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")),
    );
    script.addEventListener("error", () => reject(new Error("turnstile")));
  });
}

type Status = "idle" | "sending" | "sent" | keyof typeof content.contactForm.errors;

function OwnContactForm({ siteKey }: { siteKey: string }) {
  const copy = content.contactForm;
  const [status, setStatus] = useState<Status>("idle");
  const widgetEl = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const token = useRef("");

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !widgetEl.current) return;
        widgetId.current = turnstile.render(widgetEl.current, {
          sitekey: siteKey,
          language: "cs",
          callback: (value: string) => {
            token.current = value;
          },
          "expired-callback": () => {
            token.current = "";
          },
        });
      })
      .catch(() => {
        if (!cancelled) setStatus("send");
      });
    return () => {
      cancelled = true;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
    };
  }, [siteKey]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;

    const check = checkContact(data);
    if (!check.ok) {
      setStatus(check.error as Status);
      return;
    }
    if (!token.current) {
      setStatus("robot");
      return;
    }

    setStatus("sending");
    try {
      const response = await fetch("/api/kontakt", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...check.data,
          website: data["website"] ?? "",
          turnstile: token.current,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (response.ok && result.ok) {
        form.reset();
        setStatus("sent");
      } else {
        const error = result.error ?? "send";
        setStatus(error in copy.errors ? (error as Status) : "send");
      }
    } catch {
      setStatus("send");
    } finally {
      token.current = "";
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
    }
  }

  const error = status in copy.errors ? copy.errors[status as keyof typeof copy.errors] : null;

  return (
    <form onSubmit={submit} noValidate={false} className={box}>
      {/* Honeypot: hidden from people, bots fill it. */}
      <input
        type="text"
        name="website"
        aria-label="Nevyplňujte"
        autoComplete="off"
        tabIndex={-1}
        hidden
      />
      <Fields />
      <div ref={widgetEl} className="min-h-[65px]" />
      <p className="text-sm text-muted-foreground">{copy.dataUseOwn}</p>
      <button type="submit" className={button} disabled={status === "sending"}>
        {status === "sending" ? copy.sending : copy.submit}
      </button>
      <p role="status" aria-live="polite" className="text-sm">
        {status === "sent" && copy.sent}
        {error && (
          <span className="font-medium">
            {error}
            {status === "send" && links.email && (
              <>
                {": "}
                <a href={`mailto:${links.email}`} className="underline underline-offset-4">
                  {links.email}
                </a>
              </>
            )}
            {status === "send" ? "." : null}
          </span>
        )}
      </p>
    </form>
  );
}
