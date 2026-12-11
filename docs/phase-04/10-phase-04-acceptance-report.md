# AC Scan2Print — Phase 04: Acceptance & Deployment Readiness Report

**Document ID:** `P4-ACC-10`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Phase Gate Status:** **LOCALLY COMPLETE — REMOTE SUPABASE APPLICATION & LIVE VERIFICATION PENDING**

---

## 1. Implementation & Verification Status Matrix

| Deliverable | Locally Implemented | Locally Tested | Applied to Remote Supabase | Remotely Verified | Notes |
|---|---|---|---|---|---|
| `/supabase/config.toml` | Complete | Verified (`databaseSchema.test.ts`) | **PENDING** | **PENDING** | 3 private buckets (`public = false`), `verify_jwt = false` on 8 Edge Functions |
| Ordered SQL Migrations (`0001`–`0004`) | Complete | Verified (4 tests in `databaseSchema.test.ts`) | **PENDING** | **PENDING** | 14 enums, 17 tables, single Super Admin constraint, zero payment/staff structures |
| Forced RLS & Private Storage Lock (`0003`) | Complete | Verified (static RLS & restrictive policy assertions) | **PENDING** | **PENDING** | `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 17 tables + `AS RESTRICTIVE` `storage.objects` lock |
| SQL Functions & Triggers (`0004`) | Complete | Verified (SQL assertions + mirrored TypeScript tests) | **PENDING** | **PENDING** | `submit_print_order_tx`, `calculate_print_quote_paise`, `mark_stale_leases_for_reconciliation_tx`, `trg_immutable_admin_audit_logs` |
| Shared Domain Logic (`/supabase/functions/_shared/`) | Complete | Verified (6 backend/integration tests + strict `tsc`) | N/A (deployed inside functions) | **PENDING** | Pricing, validation, routing, lifecycle, RS256/Turnstile security, HTTP handlers, `SupabaseBackendPort` |
| 8 Edge Function Entrypoints (`/supabase/functions/*/index.ts`) | Complete | Handler layer tested end-to-end (`edgeFunctions.test.ts`) | **PENDING** | **PENDING** | Live Deno deploy (`supabase functions deploy`) awaits Supabase CLI + project secrets |
| Phase 03 Frontend Preservation | Complete (untouched) | 18/18 Phase 03 tests + lint + typecheck + Vite build PASS | N/A (Firebase Hosting) | Firebase Hosting (`scan2print-ac`) | No Phase 05+ UI added; `.env.example` unchanged |
| Phase 01 `P1-DEC-08` Preservation | Complete | Verified (zero fabricated printer hardware/models/signals) | **PENDING** (Phase 08 discovery) | **PENDING** | `printers` table starts empty (`UNKNOWN`/`NOT_VERIFIED` capability defaults) |

---

## 2. Exact Remote Supabase Deployment Steps (Owner Execution Required)

Once the Supabase project is created/linked and secret credentials are configured, run these commands in order:

1. **Authenticate & link project:**
   ```bash
   supabase login
   supabase link --project-ref <YOUR_SUPABASE_PROJECT_REF>
   ```
2. **Apply ordered Phase 04 database & storage migrations (`0001`–`0004`):**
   ```bash
   supabase db push
   ```
3. **Seed the single Super Admin identity (`admin_identities`):**
   Insert exactly one active row (`firebase_uid`, `email`, `is_super_admin = TRUE`, `is_active = TRUE`) using the SQL Editor or secure seed script (never commit real personal emails/UIDs to the repository).
4. **Configure required Supabase Edge Function Secrets:**
   ```bash
   supabase secrets set \
     SUPABASE_URL="https://<YOUR_PROJECT_REF>.supabase.co" \
     SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
     TURNSTILE_SECRET_KEY="<YOUR_CLOUDFLARE_TURNSTILE_SECRET_KEY>" \
     FIREBASE_PROJECT_ID="aman-computer-scan2print" \
     PUBLIC_SITE_URL="https://scan2print-ac.web.app"
   ```
5. **Deploy all 8 Edge Functions:**
   ```bash
   supabase functions deploy public-config
   supabase functions deploy create-draft-upload
   supabase functions deploy validate-uploaded-document
   supabase functions deploy calculate-quote
   supabase functions deploy submit-print-order
   supabase functions deploy get-order-status
   supabase functions deploy admin-operations
   supabase functions deploy maintenance-cleanup
   ```
6. **Schedule `maintenance-cleanup` worker:**
   Configure a Supabase Cron / `pg_cron` (`pg_net`) schedule invoking `POST /functions/v1/maintenance-cleanup` every 1 minute with `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`.
7. **Populate public client environment variables for upcoming Phase 05/07 integration:**
   Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` and deployment secrets (strictly public/anon values only; never `SUPABASE_SERVICE_ROLE_KEY`).

---

## 3. Remaining External Blockers

1. **Remote Supabase Project Credentials & CLI Environment:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `TURNSTILE_SECRET_KEY` are required outside this container to run `supabase db push` and `supabase functions deploy`.
2. **Single Super Admin Identity Seed:** Exact `firebase_uid` and owner email for `admin_identities` must be inserted on the remote DB before Phase 05 Admin login testing.
3. **`P1-DEC-08` Physical Hardware Verification:** Remains **PENDING** (deferred by owner instruction until Phase 08 hardware discovery; zero printer models, QZ versions, or completion signals invented).
4. **`P1-DEC-10` Shop Contact Fields & `P1-DEC-07` Sheet Rates:** Shop address/hours/phone/Maps URL remain `NULL` in `shop_settings` (Phase 06), and `pricing_rules` rates await Super Admin configuration via Phase 05 `/admin/pricing`.

---

## 4. Phase Boundary Compliance Statement

- **Phase 04 Only:** Zero Phase 05 (Admin Auth UI), Phase 06 (Public Website), Phase 07 (Customer Portal UI), or Phase 08 (QZ Tray / Local Print Bridge / Windows EXE) code was implemented.
- **Zero Payment Scope:** No payment tables, columns, status values, or endpoints exist.
- **One Super Admin Only:** Single-admin constraint enforced at schema, JWT verification, and audit log layers.
