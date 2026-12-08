# Audit 4 webů + plán pro Google, Seznam a dlouhodobý provoz (8. 12. 2026)

Weby: **verapaukrtova.cz** (portfolio), **jiri-paukrt.vercel.app** (web inženýra), **cvecko.cz** (Cvéčko), **cesky-kral.up.railway.app** (Český král).

Jak se měřilo: živé weby přes HTTP (hlavičky, robots.txt, sitemap, přesměrování, 404) a kód všech čtyř repozitářů (CI, závislosti přes `npm audit`). Weby na Vercelu (portfolio a web inženýra) cloudové prostředí neotevře, u nich vycházím z kódu a z měření v `src/content/quality.ts` (listopad 2026). Skóre jsou laboratorní měření, ne data od uživatelů.

## 1. Souhrn

| Web | Stav | Hlavní nález | Priorita |
| --- | --- | --- | --- |
| verapaukrtova.cz | ✅ v pořádku | Výkon na mobilu 86 (nejnižší ze čtyř) | nízká |
| jiri-paukrt.vercel.app | ✅ v pořádku | Chybí vlastní doména; `CLAUDE.md` v repu má starou adresu | střední |
| cvecko.cz | ⚠️ drobnosti | Chybí hlavička HSTS (proto Security Headers A, ne A+); 1 zranitelná závislost (`ws`) | střední |
| cesky-kral.up.railway.app | ⚠️ drobnosti | Ověření Seznamu čeká na vydání; adresa bez vlastní domény; 1 zranitelná závislost (`cross-spawn`, týká se jen Windows) | střední |

Společné pro všechny: **žádný web nemá automatické aktualizace závislostí** (Dependabot) a **žádný ostrý web nehlídá automatická kontrola dostupnosti**. To jsou dvě hlavní věci pro „běží samo“ (kapitola 4).

## 2. Nálezy po webech

### verapaukrtova.cz
- Hlavičky: Security Headers A+, SSL Labs A+ (11/2026).
- PageSpeed: mobil 86 / počítač 99; přístupnost, postupy a SEO 100.
- Google i Seznam: ověřovací značky v kódu; IndexNow se posílá automaticky po každém nasazení (`.github/workflows/indexnow.yml`).
- robots.txt a sitemap v pořádku (2 stránky).
- Doporučení: výkon na mobilu je OK, řešit jen při dalším redesignu (největší díl jsou fotka a písma).

### jiri-paukrt.vercel.app
- Hlavní adresa je od 8. 12. Vercel; kopie na `paukrt.lovable.app` má `canonical` na Vercel, takže Google nebude brát obsah jako duplicitní. ✅
- Sitemap 32 adres (EN i CZ), robots.txt v pořádku, 404 vrací 404, HTTP → HTTPS 301.
- Security Headers A+, SSL Labs A+, PageSpeed 99/98.
- Google i Seznam: značky v kódu.
- Nálezy:
  - Chybí vlastní doména (už v `docs/audit-ukoly.md`). Do té doby je adresa `*.vercel.app` – funguje, ale hůř se pamatuje a při pozdější změně domény se ztratí část nasbírané „historie“ ve vyhledávačích.
  - `CLAUDE.md` v repu `jiri-paukrt-web` uvádí jako adresu `paukrt.lovable.app` a hosting Lovable → přepsat na Vercel, ať se další práce neplete.
  - Poptávkový formulář ukládá do databáze (Supabase přes Lovable). Jednou za měsíc poslat zkušební poptávku.

### cvecko.cz
- Vlastní doména, HTTP → HTTPS 301, 404 v pořádku, sitemap + robots.txt, JSON-LD, CSP s nonce, X-Frame-Options, Referrer-Policy, Permissions-Policy. ✅
- Google i Seznam: meta značky na ostrém webu; nový ověřovací soubor Seznamu v PR [Veve1211/cvecko#78](https://github.com/Veve1211/cvecko/pull/78).
- Nálezy:
  - **Chybí `Strict-Transport-Security` (HSTS).** Oprava na jeden řádek (`max-age=31536000`), zvedne Security Headers na A+.
  - `npm audit`: `ws` (vysoká, DoS) → `npm audit fix`.
  - Denní automatická kontrola (`smoke.yml`) hlídá jen **testovací** web, ne ostrý `cvecko.cz`.
  - Závislost na Claude API: když dojde kredit nebo se změní model, generování přestane fungovat. Nastavit v konzoli Anthropic měsíční limit a upozornění e-mailem.
  - IndexNow se posílá ručně (`npm run indexnow`) – stačí po každém vydání, nebo zautomatizovat jako u portfolia.

### cesky-kral.up.railway.app
- HTTP → HTTPS 301, HSTS, CSP (`frame-ancestors`), 404 v pořádku, sitemap 29 adres, canonical, JSON-LD. ✅
- Testovací web má `X-Robots-Tag: noindex`, takže se do vyhledávání nedostane. ✅
- Ikony z [Veve1211/cesky-kral#103](https://github.com/Veve1211/cesky-kral/pull/103) ověřené na testovacím webu (48, 96, 180 px + náhled pro sdílení 1200×630), test na mobilu, tabletu a počítači bez chyb.
- Google: ověřovací značka na ostrém webu. Seznam: ověřovací soubor v PR [Veve1211/cesky-kral#104](https://github.com/Veve1211/cesky-kral/pull/104).
- Nálezy:
  - Adresa `*.up.railway.app` bez vlastní domény – stejné jako u webu inženýra.
  - `npm audit`: `cross-spawn` (kritická, ale jen na Windows; server běží na Linuxu) → `npm audit fix` při nejbližší údržbě.
  - Databáze PostgreSQL na Railway: zkontrolovat, že má zapnuté zálohy, a jednou za čtvrt roku ověřit, že žebříčky fungují.
  - IndexNow čeká v PR [Veve1211/cesky-kral#101](https://github.com/Veve1211/cesky-kral/pull/101) (odloženo).

## 3. Plán pro Google a Seznam

### Teď (jednorázově)
1. **Seznam Webmaster – Cvéčko a Český král:** po vydání PR #78 a #104 na ostrý web kliknout ve Webmasteru na **Ověřit doménu**. Pak v detailu webu přidat sitemap (`https://cvecko.cz/sitemap.xml`, `https://cesky-kral.up.railway.app/sitemap.xml`).
2. **Seznam Webmaster – portfolio a web inženýra:** zkontrolovat, že jsou v přehledu ověřené (značky v kódu jsou). Pokud ne, stejný postup.
3. **Google Search Console – všechny 4:** u každé vlastnosti zkontrolovat „Ověřeno“, odeslat sitemap (Indexování → Soubory Sitemap) a u úvodní stránky „Kontrola URL → Požádat o indexování“.
4. **Bing Webmaster Tools (volitelné, 5 minut):** import ze Search Console jedním kliknutím; IndexNow pak funguje i pro Bing a Seznam.

### Do 2–4 týdnů
5. V Search Console → Stránky: zkontrolovat, kolik stránek je „Indexováno“ a proč ostatní ne.
6. Ve Webmasteru Seznamu → Pokusné stažení úvodní stránky každého webu (ověří, že ji SeznamBot vidí celou).

### Průběžně
7. Odkazy mezi weby: portfolio už odkazuje na všechny tři projekty – to pomáhá, aby je vyhledávače našly. Přidat odkazy z LinkedInu (Věra i Jiří) a z profilu na GitHubu.
8. Po koupi vlastních domén (web inženýra, případně Český král): přesměrování 301 ze staré adresy, nová vlastnost v Search Console i ve Webmasteru, nová sitemap, změna odkazů v `src/content/site.ts`.

## 4. Plán, ať weby běží dlouhodobě bez zásahu

### A. Automaticky (nastaví Claude, pak nic dělat nemusíš)
| Co | Proč | Kde |
| --- | --- | --- |
| **Dependabot** (1× měsíčně, aktualizace sdružené do jednoho PR, bezpečnostní hned) | Opravy zranitelností přijdou samy jako PR; CI je otestuje | všechna 4 repa |
| **Hlídání ostrých webů** (GitHub Actions 1× denně: úvodní stránka vrací 200, sitemap, platnost HTTPS certifikátu) | Když web spadne, přijde e-mail od GitHubu | portfolio repo, kontroluje všechny 4 |
| HSTS pro Cvéčko | Bezpečnost, A+ | cvecko |
| `npm audit fix` (Cvéčko, Český král) | Uzavře dnešní nálezy | cvecko, cesky-kral |

### B. Jednou za měsíc (10 minut)
- Projít PR od Dependabota: když je CI zelené, sloučit do `dev` (u portfolia do `main`), zkontrolovat testovací web, vydat.
- Vyzkoušet kontaktní formuláře (portfolio, web inženýra) – přijde e-mail?
- Vygenerovat jeden životopis na Cvéčku.

### C. Jednou za čtvrt roku
- Search Console + Webmaster Seznamu: chyby indexování, výkon.
- Railway: vyúčtování, kredit, zálohy databáze Českého krále.
- Anthropic konzole: kredit a limit pro Cvéčko.
- Nové měření kvality (PageSpeed, Security Headers, SSL Labs) → `src/content/quality.ts`.

### D. Jednou za rok (hlídat v kalendáři)
- **Prodloužení domén** `verapaukrtova.cz` a `cvecko.cz` – zapnout automatické prodloužení u registrátora a zkontrolovat platnost karty.
- Platnost platební karty u Vercelu, Railway, Anthropic a Resend.
- Verze Node.js: CI používá Node 22 (podpora končí 30. 4. 2027) → do jara 2027 přejít na Node 24.
- Klíče (Resend, Turnstile, Anthropic): zkontrolovat, že platí; při podezření na únik vyměnit.

### Co může weby zastavit (a co s tím)
| Riziko | Dopad | Ochrana |
| --- | --- | --- |
| Neprodloužená doména | web zmizí | automatické prodloužení + připomínka v kalendáři |
| Neprošla platba (Railway, Vercel) | Cvéčko / Český král se vypnou | platná karta, upozornění e-mailem |
| Došel kredit Claude API | Cvéčko negeneruje | limit + upozornění v konzoli Anthropic |
| Zranitelná knihovna | bezpečnostní riziko | Dependabot + CI |
| Výpadek hostingu | web nedostupný | denní hlídání (bod A) |
