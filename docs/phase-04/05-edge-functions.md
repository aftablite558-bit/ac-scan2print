# AC Scan2Print — Phase 04: Supabase Edge Functions Reference

**Document ID:** `P4-EDGE-05`  
**Sources:** `/supabase/functions/*/index.ts` and `/supabase/functions/_shared/handlers.ts`

---

## 1. Implemented Edge Functions (8 Functions)

| Function Name | Method(s) | Caller Auth / Guard | Core Responsibilities |
|---|---|---|---|
| `public-config` | `GET` | Public (sanitized DTO) | Returns shop readiness (`maintenanceMode`), format/size/page/copy limits, dynamic active options, and active integer-paise rate table without exposing printer names or secrets. |
| `create-draft-upload` | `POST` | Cloudflare Turnstile (server-side) + guest quota + draft token hash | Verifies Turnstile token with `TURNSTILE_SECRET_KEY`, checks daily guest quota, creates/reuses `DRAFT` order, inserts `order_documents` + `deletion_manifest_items`, and returns short-lived signed upload URL for `print-uploads-raw`. |
| `validate-uploaded-document` | `POST` | `draftSessionToken` (SHA-256 verified against `print_orders`) | Downloads uploaded object via `service_role`, verifies magic bytes, PDF encryption, page count, aggregate limits, and malware scan status; deletes rejected objects immediately. |
| `calculate-quote` | `POST` | `draftSessionToken` | Computes exact integer paise quote (`CEIL(total_pages/2) * copies * rate` for Duplex) from active `pricing_rules`, checks routing availability, and updates order quote snapshot. |
| `submit-print-order` | `POST` | `draftSessionToken` + `idempotencyKey` | Calls `submit_print_order_tx` atomically to revalidate documents/limits, snapshot quote, assign compatible printer (`QUEUED`) or flag `ROUTING_BLOCKED` / `PRINTER_OFFLINE`, record optional guest name/phone, and issue high-entropy `publicToken`. |
| `get-order-status` | `GET`, `POST` | High-entropy `publicToken` (SHA-256 lookup) | Returns sanitized `CustomerOrderStatusDTO` (timeline, separate `collectionStatus` & `deletionStatus`, quote reference) and handles pre-dispatch customer `cancel` while blocking post-claim cancellation (`409`). |
| `admin-operations` | `POST` | Firebase Auth RS256 JWKS + `admin_identities` single Super Admin allowlist | Executes audited Super Admin reads (`list_orders`, `list_deletion_exceptions`, `list_printers_and_rules`) and mutations (`upsert_pricing_rule`, `update_shop_settings`, `reconcile_uncertain_job`, `mark_order_collected`). |
| `maintenance-cleanup` | `POST` | Constant-time `SUPABASE_SERVICE_ROLE_KEY` bearer check | Expires >2h abandoned drafts, transitions >5m stuck jobs to `NEEDS_RECONCILIATION` (`0` auto-retries), purges verified cancelled/expired/confirmed-printed manifest objects, handles `[1m..240m]` deletion retries, flags >48h unresolved orders, and purges expired `180d` metadata. |

---

## 2. Backend Secrets Boundary

All private credentials remain strictly inside Supabase Edge Function Secrets (never in `.env.example`, frontend code, or `VITE_*` variables):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TURNSTILE_SECRET_KEY`
- `FIREBASE_PROJECT_ID` (`aman-computer-scan2print`)
- `PUBLIC_SITE_URL` (`https://scan2print-ac.web.app`)
