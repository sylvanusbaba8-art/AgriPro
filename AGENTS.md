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
- Data access goes through the browser client with RLS; per-agency access is enforced in the database (can_access_agence / can_manage_agence), so UI filters are convenience only.
- Paid/remaining amounts and dossier status are maintained by database triggers on remboursements/dossiers; never write montant_paye from the app.
- The overdue status is recomputed client-side from date_echeance (src/lib/finance.ts) because the stored status goes stale as days pass.
- The overdue view and its exports share the same filtered list from selectOverdue and the global agency/credit-officer scope, so exported rows match the displayed selection.
- Bulk payments reuse the shared parsers and matcher; only confirmed rows accumulate in previews, and one atomic reimbursement insert updates balances through database triggers to avoid partial batches.
- Contact parsing and type filtering share src/lib/contacts.ts; nullable type_dossier overrides automatic detection so manual choices persist without changing import columns or raw phone data.
- Import templates bundle the static CSV as raw text and prepare Excel before clicks; deliver-file uses mobile file sharing or delayed-revocation Blob downloads to preserve user activation without fetching across preview access gates.

- Role-derived UI permissions share src/lib/access.ts; database RLS remains authoritative, and account assignments use assign_user_access atomically to prevent partial grants.
- Duplicate payment checks share src/lib/duplicates.ts (pure) and duplicate-check.ts (fresh DB read, window from the app_settings singleton) for individual and bulk entry; a hit requires two confirmations, it never blocks outright.
- Follow-up reports use selectFollowups on useDossiers' scoped campaign list; screen and browser print share those rows and totals so access boundaries and inclusive visit dates stay identical.
- Group members are separate dossier-owned rows accessed through the browser client and dossier-scoped RLS; parent-row locking triggers cap summed credit shares and guard dossier total reductions, without modifying reimbursement accounting or import columns.
- Member field follow-ups use enregistrer_suivi_membres for atomic snapshots and parent stock totals; retain global entry for individuals and groups without members so existing histories and report totals stay compatible.
