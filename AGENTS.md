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
<!-- AGENT-MEMORY:BEGIN -->
- Keep manual wa.me openings in a separate immutable history from API sends; opening a conversation is not evidence of sending or delivery.
- Put client-imported server function wrappers in src/lib/*.functions.ts, not src/server; the latter is blocked from the client graph.
- Keep privileged helpers in server-only execution boundaries and load generated admin clients only there, to prevent client bundling of secrets.
- Use shared typed management queries and record tables for activity, loss, alert and report views, so filters and exports reflect the same persisted rows.
- Gate shared operational SELECT policies with is_active_staff(), using the authenticated identity and protected roles plus active profile, to preserve team visibility without admitting unapproved accounts.
<!-- AGENT-MEMORY:END -->
- Resolve username logins server-side (entrarComUsuario) to the profile's real email or the synthetic @maismix.local address, so recovery emails work without exposing emails to the browser.
- Admin-generated reset links store only a SHA-256 hash in senha_redefinicoes (service-role only, 1h, single use), since staff logins use synthetic emails that cannot receive recovery mail.
- Conference status changes go only through SECURITY DEFINER RPCs (iniciar/finalizar/revisar/solicitar/comentar_conferencia) that also write conferencia_eventos and in-app notices, so history and permissions cannot be bypassed from the client.
- Conference photos live in the private `conferencias` bucket under `<user_id>/<conferencia_id>/`; finalizing requires rows joined to real storage objects, so a conference is proven only by stored photos.
- Loss forecasts are computed deterministically in src/lib/previsao.ts from real rows; AI only writes recommendations from that JSON, so numbers stay auditable.
- Every store-owned table carries a NOT NULL store_id set by the a_definir_loja trigger (derived from parent row or minha_loja()) and RLS gated by pode_acessar_loja(); never trust a client-sent store_id, so isolation holds against direct API calls.
- The owner switches stores via selecionar_loja() (profiles.loja_atual_id, null = all); existing pages stay store-scoped through RLS, and cross-store totals come only from the owner-only central_resumo() RPC.
- Lot entries go through registrar_entrada() (ON CONFLICT on store_id+produto_id+data_validade) so equal expiries sum atomically and different expiries stay separate lots.
- Forecast reliability levels come from nivelConfiabilidade() in src/lib/previsao.ts with per-store criteria in lojas.prev_*; estimates only appear from level 2.
- Monitoring access uses owner_monitoramento_autorizado() backed by active is_owner(), without an AAL requirement; enforce it in server reads and RLS so no other role can read sessions or events.
