# AC Scan2Print — Phase 04: Live Endpoint & Automated Verification Ledger

**Document ID:** `P4-VERIFY-15`  
**Phase:** PHASE 04 — Database & Backend Foundation & Encrypted PDF Intake  
**Production URL:** `https://scan2print-ac.web.app`  
**Local Automated Suite:** **32 / 32 PASS** | **Browser Verification (`/quick-print`):** **PASS (Chromium)** | **Live Supabase Endpoints:** **PENDING POST-DEPLOY PROBE**

---

## 1. Local Automated Verification Evidence (Executed 2026-12-11)

All local checks ran directly in `/app/applet` after the final code & migration edits:

| Command / Tool | Result | Scope Covered |
|---|---|---|
| `bun run format:check` | **PASS** | Prettier formatting across migrations, Edge Functions, frontend modules, and tests |
| `bun run lint` (`eslint . && tsc --noEmit`) | **PASS** (`0` errors) | Repository ESLint + TypeScript validation |
| `bun run typecheck` | **PASS** (`0` errors) | Strict TS check across frontend (`pdfProcessor`, `EncryptedPdfUnlockWorkspace`, etc.) and unit/integration suites |
| Strict Edge `_shared` `tsc --noEmit` | **PASS** (`0` errors) | `supabase/functions/_shared/{types,pricing,validation,routing,lifecycle,security,handlers}.ts` |
| `bun run test` | **32 / 32 PASS** | Phase 03 regression (`18`), DB schema/RLS/0005 (`4`), domain logic (`4`), Edge Function no-AV/`410`/security (`3`), real cryptographic RC4-40 encrypted PDF decryption/preview/quote/upload sanitization (`3`) |
| `bun run build` | **PASS** | Vite production frontend bundle build (`dist/`) |
| Headless Chromium (`playwright-cli` on `/quick-print`) | **PASS** | Uploaded real encrypted 3-page RC4 PDF -> password prompt -> wrong-password error + retry -> unlocked `<canvas>` preview -> page 2 navigation without re-prompt -> `"Detected Pages" = 3`, `"Transfer State" = "Unencrypted"`, `localStorage`/`sessionStorage` empty, zero console errors/warnings, desktop + `390x844` mobile checked |

---

## 2. Live Production Endpoint Status (Strict Evidence Separation)

| Endpoint / Target | Prior Reported State | Verified From Current Sandbox? | Current Status | Post-Deploy Verification Check (`0005` + Edge `v4+`) |
|---|---|---|---|---|
| `GET /functions/v1/public-config` | Prior v3 reported `200` | No (no target network secrets here) | **PENDING LIVE PROBE** | Read-only `GET`; verify `200`, `maintenanceMode`, limits, `require_malware_scan: false` behavior, zero printer names. |
| `POST /functions/v1/calculate-quote` (invalid payload) | Prior v3 reported `400` | No | **PENDING LIVE PROBE** | Malformed JSON `POST` -> verify `400 INVALID_REQUEST` (zero DB writes). |
| `POST /functions/v1/create-draft-upload` | Prior v3 deployed | No | **PENDING LIVE PROBE** | Isolated staging/E2E Turnstile test; confirm `ip:<ip>` daily quota & cancel cleanly afterward. |
| `POST /functions/v1/validate-uploaded-document` | Prior v3 deployed (predates `NOT_SCANNED` update) | No | **PENDING REDEPLOY + PROBE** | After deploying `v4+` + `0005`, verify unencrypted PDF returns `malware_scan_status = 'NOT_SCANNED'`, `malwareScanRequired = false`, and raw `/Encrypt` PDF is rejected (`422`). |
| `POST /functions/v1/submit-print-order` | Prior v3 deployed (predates `0005`) | No | **PENDING REDEPLOY + PROBE** | Verify valid `'NOT_SCANNED'` doc submits (`201`/`200`); expired draft commits `status = 'EXPIRED'`, `deletion_status = 'PENDING'` and returns `410 DRAFT_EXPIRED`. |
| `GET/POST /functions/v1/get-order-status` | Prior v3 deployed | No | **PENDING LIVE PROBE** | Invalid short token -> `401`; unknown 32-char token -> `404`. |
| `POST /functions/v1/admin-operations` | Prior v3 deployed (predates strict UID + `email_verified` fix) | No | **PENDING REDEPLOY + PROBE** | Unauthenticated `POST` -> `401`; unverified email / wrong UID -> `403`; Super Admin `list_orders` -> `200`. |
| `POST /functions/v1/maintenance-cleanup` | Prior v3 deployed (predates `?dryRun=true` & dedicated secret) | No | **PENDING REDEPLOY + PROBE** | Service-role key rejected (`401`); authorized `POST ?dryRun=true` with `MAINTENANCE_WORKER_SECRET` -> `200`, `dryRun: true`, zero mutations. |
| Firebase Hosting (`https://scan2print-ac.web.app/quick-print`) | Prior Phase 03 deployed | Local `http://localhost:3000/quick-print` verified | **PENDING PUSH TO `main`** | Push commit to `main` so GitHub Actions deploys `/quick-print` encrypted PDF workspace to `scan2print-ac`. |

---

## 3. Safe Production Verification Rules

1. Run read-only probes (`public-config`, invalid `calculate-quote`, invalid `get-order-status`, unauthenticated `admin-operations` & `maintenance-cleanup`, and authorized `maintenance-cleanup?dryRun=true`) before any state-creating call.
2. Verify `SELECT require_malware_scan FROM public.shop_settings;` returns `false` immediately after `supabase db push` applies `0005`.
3. Never use destructive cleanup (`dryRun: false`) against ad-hoc probes until `dryRun: true` output matches expected expired/cancelled manifests.
