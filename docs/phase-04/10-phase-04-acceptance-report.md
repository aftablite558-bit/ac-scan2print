# AC Scan2Print — Phase 04: Acceptance & Deployment Readiness Report

**Document ID:** `P4-ACC-10`  
**Phase:** PHASE 04 — Database & Backend Foundation & Encrypted PDF Intake  
**Phase Gate Status:** **LOCALLY COMPLETE — REMOTE SYNC (`0005`, EDGE FUNCTIONS, FRONTEND BUILD) & LIVE VERIFICATION PENDING**

---

## 1. Implementation & Verification Status Matrix

| Deliverable | Locally Implemented | Locally Tested | Committed to GitHub | Applied to Remote Supabase | Verified in Production | Notes |
|---|---|---|---|---|---|---|
| `/supabase/config.toml` | Complete | Verified (`databaseSchema.test.ts`) | Prior Phase 04 commit | Prior buckets/functions active | Pending re-verify | 3 private buckets (`public = false`), `verify_jwt = false` on 8 Edge Functions |
| Ordered SQL Migrations (`0001`–`0005`) | Complete | Verified (`databaseSchema.test.ts`) | `0001`–`0004` pushed; `0005` **PENDING** | `0001`–`0004` deployed; `0005` **PENDING** | **PENDING** (`0005`) | `0005` sets `require_malware_scan DEFAULT FALSE`, adds `NOT_SCANNED`, commits `EXPIRED` draft transitions, scopes `idempotency_key`, locks `service_role` execute |
| Forced RLS & Private Storage Lock (`0003`) | Complete | Verified (static RLS & restrictive policy assertions) | Yes | Yes (`0003`) | Pending post-`0005` | `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 17 tables + `AS RESTRICTIVE` `storage.objects` lock |
| SQL Functions & Triggers (`0004` + `0005`) | Complete | Verified (SQL assertions + mirrored TypeScript tests) | `0004` yes; `0005` **PENDING** | `0004` yes; `0005` **PENDING** | **PENDING** | `submit_print_order_tx` commits `EXPIRED` + `deletion_status = 'PENDING'` + history without rollback |
| Shared Domain Logic (`/supabase/functions/_shared/`) | Complete | Verified (`edgeFunctions.test.ts` + strict `tsc`) | **PENDING** | **PENDING** (`v4+` deploy) | **PENDING** | No-AV truthful `'NOT_SCANNED'` policy, `410 DRAFT_EXPIRED`, RS256 UID + `email_verified`, `MAINTENANCE_WORKER_SECRET` + `dryRun` |
| 8 Edge Function Entrypoints (`/supabase/functions/*/index.ts`) | Complete | Handler layer tested end-to-end (`edgeFunctions.test.ts`) | Prior v3 yes; updates **PENDING** | Prior v3 yes; updates **PENDING** | **PENDING** | Live Deno deploy (`supabase functions deploy`) awaits Supabase CLI + secrets |
| Browser Encrypted PDF Support (`/src/lib/pdfProcessor.ts`, `/quick-print`) | Complete | Verified (`encryptedPdf.test.ts` + headless Chromium) | **PENDING** | N/A (Firebase Hosting) | **PENDING** | Password detection, wrong-password retry, PDF.js + `pdf-lib` decrypt, `<canvas>` preview, exact `CEIL(pages/2)` quote, encrypted buffer zero-wipe, zero password transmission |
| Phase 03 Shell & `P1-DEC-08` Preservation | Complete | Verified (`18` Phase 03 tests + Chromium visual check) | Preserved | Preserved | Firebase Hosting (`scan2print-ac`) | 23 non-upload routes & WebGL `/` unchanged; `printers` table starts empty |

---

## 2. Exact Remote Deployment Steps (Owner Execution Required)

Once synchronized to the authenticated Git repository with Supabase & Firebase credentials:

1. **Authenticate & link Supabase project:**
   ```bash
   supabase login
   supabase link --project-ref <YOUR_SUPABASE_PROJECT_REF>
   ```
2. **Apply pending migration `0005`:**
   ```bash
   supabase db push
   ```
3. **Verify the single Super Admin identity (`admin_identities`):**
   Ensure exactly one active row (`firebase_uid`, `email`, `is_super_admin = TRUE`, `is_active = TRUE`) is present (never commit real personal emails/UIDs to git).
4. **Configure required Supabase Edge Function Secrets (including `MAINTENANCE_WORKER_SECRET`):**
   ```bash
   supabase secrets set \
     SUPABASE_URL="https://<YOUR_PROJECT_REF>.supabase.co" \
     SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
     MAINTENANCE_WORKER_SECRET="<YOUR_DEDICATED_WORKER_SECRET>" \
     TURNSTILE_SECRET_KEY="<YOUR_CLOUDFLARE_TURNSTILE_SECRET_KEY>" \
     FIREBASE_PROJECT_ID="aman-computer-scan2print" \
     PUBLIC_SITE_URL="https://scan2print-ac.web.app"
   ```
5. **Deploy all 8 updated Edge Functions:**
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
6. **Commit & push to `main` (triggers Firebase Hosting deployment for `/quick-print` + `dist/`):**
   ```bash
   git add -A && git commit -m "Phase 04: no-AV policy, 0005 transactional expiry fix, encrypted PDF support" && git push origin main
   ```
7. **Schedule `maintenance-cleanup` worker:**
   Invoke `POST /functions/v1/maintenance-cleanup` every 1 minute with `Authorization: Bearer <MAINTENANCE_WORKER_SECRET>`.

---

## 3. Remaining External Deferrals (By Explicit Phase Scope)

1. **`P1-DEC-08` Physical Hardware Verification:** Remains **DEFERRED** until Phase 08 hardware discovery; zero printer models, QZ versions, or completion signals invented.
2. **`P1-DEC-10` Shop Contact Fields & `P1-DEC-07` Sheet Rates:** Shop address/hours/phone/Maps URL remain `NULL` in `shop_settings` (Phase 06), and `pricing_rules` rates await Super Admin configuration via Phase 05 `/admin/pricing`.

---

## 4. Phase Boundary Compliance Statement

- **No Antivirus Engine:** Per final owner decision, no ClamAV service, antivirus server, or malware API exists; `require_malware_scan` defaults to `FALSE` and unscanned documents remain truthfully `'NOT_SCANNED'`.
- **Zero Payment Scope:** No payment tables, columns, status values, or endpoints exist.
- **One Super Admin Only:** Single-admin constraint enforced at schema (`ux_single_active_super_admin`), UID-only JWT verification, and immutable audit log layers.
