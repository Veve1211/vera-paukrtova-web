<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All site texts, projects, experience, skills and links live in `src/content/site.ts`, in Czech only; components import `content` from there and only render it, so content edits never touch layout code.
- The site is Czech only: there is no English version and no language switching.
- Fields not yet known (e-mail, CV PDF, GitHub, periods, years) stay `null` and the UI hides or softens them — never fill them with invented values.
- The site has no database. Its only server code is the contact endpoint `/api/kontakt` (Vercel, owner's decision 2026-12-08): it checks Cloudflare Turnstile and mails the message through Resend; keys live only in Vercel Environment Variables. Without `VITE_TURNSTILE_SITE_KEY` the form falls back to FormSubmit.
