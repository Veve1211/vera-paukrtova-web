# Kontaktní formulář přes Vercel (rozhodnutí Veve 8. 12. 2026)

Proč: FormSubmit 8. 12. vypadl (chyba 521) a zpráva nedorazila. Vlastní odesílání běží na Vercelu,
návštěvník zůstává na stránce a vidí, jestli se zpráva odeslala.

**Stav:** v provozu od 8. 12. 2026. Doména v Resendu ověřená (Verified), Turnstile na ostrém webu
funguje a testovací zpráva dorazila na Seznam. Klíče jsou jen ve Vercelu (Environment Variables).

## Jak to funguje
1. Prohlížeč zkontroluje e-mail a zprávu (aspoň 20 znaků a dvě slova, nejvýš 4000 znaků).
2. Cloudflare Turnstile ověří, že nepíše robot. Skryté pole `website` chytá jednoduché roboty.
3. `/api/kontakt` vše zkontroluje znovu, ověří Turnstile, omezí nápor z jedné adresy
   (5 zpráv za 10 minut) a pošle zprávu přes Resend jako prostý text s „Odpovědět“ na odesílatele.
4. Nic se neukládá; zpráva je jen v e-mailu.

Bez proměnné `VITE_TURNSTILE_SITE_KEY` formulář dál posílá přes FormSubmit, takže změnu jde
sloučit i před nastavením účtů.

## Nastavení (Veve)
1. Resend (resend.com): účet, ověřit doménu `verapaukrtova.cz` (DNS záznamy u registrátora), vytvořit API klíč.
2. Cloudflare Turnstile (dash.cloudflare.com → Turnstile): přidat widget pro `verapaukrtova.cz`,
   zkopírovat Site Key a Secret Key.
3. Vercel → projekt vera-paukrtova → Settings → Environment Variables (Production i Preview):
   - `VITE_TURNSTILE_SITE_KEY` = Site Key (veřejný)
   - `TURNSTILE_SECRET_KEY` = Secret Key
   - `RESEND_API_KEY` = API klíč z Resendu
   - `CONTACT_TO_EMAIL` = kam zprávy chodí (Seznam)
   - `CONTACT_FROM_EMAIL` = např. `Web Věry Paukrtové <formular@verapaukrtova.cz>`
4. Znovu nasadit (Redeploy) – `VITE_` proměnná se čte při sestavení webu.
5. Poslat jednu testovací zprávu z ostrého webu a zkontrolovat Seznam (i spam). Hotovo 8. 12. 2026.

## Když zpráva nedorazí
- Resend → Emails: je tam zpráva a jaký má stav?
- Resend → Domains: je `verapaukrtova.cz` pořád Verified? (DNS záznamy u WEDOS nemazat.)
- Vercel → Settings → Environment Variables: je všech pět proměnných? Po změně vždy Redeploy.
- Cloudflare → Turnstile: je v widgetu povolená doména `verapaukrtova.cz`?
