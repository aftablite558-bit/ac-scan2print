# AC Scan2Print — Phase 04: Live Endpoint & Automated Verification Ledger

**Document ID:** `P4-VERIFY-15`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Production URL:** `https://scan2print-ac.web.app`  
**Local Automated Suite:** **29 / 29 PASS** | **Live Production Endpoints:** **BLOCKED (Not Executable From Container)**

---

## 1. Local Automated Verification Evidence (Executed 2026-12-11)

All local checks ran directly in `/app/applet` after the final Phase 04 hardening edits:

| Command | Result | Scope Covered |
|---|---|---|
| `bun run format:check` | **PASS** | Prettier formatting across migrations, Edge Functions, tests, and docs |
| `bun run lint` (`eslint . && tsc --noEmit`) | **PASS** (`0` errors) | Repository ESLint + TypeScript 7 (`tsgo`) validation |
| `bun run typecheck` | **PASS** (`0` errors) | Strict TS check across frontend and unit/integration test suites |
| `npx tsc --ignoreConfig --noEmit --strict --target ES2022 --module ESNext --moduleResolution bundler --allowImportingTsExtensions --skipLibCheck supabase/functions/_shared/{types,pricing,validation,routing,lifecycle,security,handlers}.ts` | **PASS** (`0` errors) | Strict Edge Function shared domain/handler/security typecheck |
| `bun run test` | **29 / 29 PASS** (`1870ms`) | 18 Phase 03 regression tests + 4 DB schema/RLS/0005 tests + 4 domain logic tests + 3 end-to-end Edge Function security/flow tests |
| `bun run build` | **PASS** | Vite production frontend bundle build (`dist/`) |

---

## 2. Live Production Endpoint Status (Strict Evidence Separation)

Per audit policy (*never claim production verification without runtime evidence*):

| Endpoint / Target | Owner-Reported Prior State | Verified Directly From Current Container? | Status | Non-Destructive Live Verification Procedure (Post-Deploy of `0005` & Hardened Functions) |
|---|---|---|---|---|
| `GET /functions/v1/public-config` | Reported HTTP `200` | **No** (no `VITE_SUPABASE_URL` / network targets configured here) | **BLOCKED (Needs live probe)** | Read-only `GET`; verify `200`, `maintenanceMode`, limits, zero printer names. |
| `POST /functions/v1/calculate-quote` (invalid payload) | Reported HTTP `400` | **No** | **BLOCKED (Needs live probe)** | Read-only malformed JSON `POST` -> verify `400 INVALID_REQUEST` (zero DB writes). |
| `POST /functions/v1/create-draft-upload` | Deployed v3 | **No** | **BLOCKED (Needs isolated E2E)** | Requires valid Turnstile token in isolated staging/dev test; cancel draft afterward so zero orders persist. |
| `POST /functions/v1/validate-uploaded-document` | Deployed v3 (predates `NOT_SCANNED` fix) | **No** | **BLOCKED (Requires redeploy)** | Must deploy hardened `handlers.ts` + migration `0005`; verify `malware_scan_status = 'NOT_SCANNED'` when unconfigured. |
| `POST /functions/v1/submit-print-order` | Deployed v3 (predates `0005`) | **No** | **BLOCKED (Requires redeploy)** | Verify un-scanned upload is rejected (`422`) while `require_malware_scan = TRUE`. |
| `GET/POST /functions/v1/get-order-status` | Deployed v3 | **No** | **BLOCKED (Needs live probe)** | Invalid short token -> `401`; non-existent 32-char token -> `404` (zero DB writes). |
| `POST /functions/v1/admin-operations` | Deployed v3 (predates UID-only + `email_verified` fix in repo) | **No** | **BLOCKED (Requires redeploy)** | Unauthenticated `POST` -> `401`; unverified email / wrong UID -> `403`; Super Admin `list_orders` -> `200`. |
| `POST /functions/v1/maintenance-cleanup` | Deployed v3 (predates `?dryRun=true` fix) | **No** | **BLOCKED (Requires redeploy)** | Wrong secret -> `401`; authorized `POST ?dryRun=true` -> `200`, `dryRun: true`, zero mutations. |
| GitHub Actions CI & `9ee25b5` | Reported pushed & passed on `main` | **No** (`.git` absent in container) | **OWNER-REPORTED / SYNC NEEDED** | Push workspace hardening fixes (`0005`, `_shared/`, `tests/`, `docs/`) to GitHub `main` and redeploy Edge Functions (`v4`). |

---

## 3. Safe Production Verification Strategy (Zero Orphan Data)

1. Run read-only checks first: `public-config` (`GET`), invalid `calculate-quote` (`POST {}`), invalid `get-order-status` (`?token=invalid`), unauthenticated `admin-operations` (`POST`), unauthenticated `maintenance-cleanup` (`POST`), and authorized `maintenance-cleanup?dryRun=true` (`POST`).
2. Never run destructive cleanup (`dryRun: false`) against test probes until `dryRun: true` output is reviewed and confirmed `deletedObjects: 0` / expected `0` unexpected mutations.
3. For any isolated full-cycle test, test on a dedicated staging Supabase project—never pollute the production database without immediate rollback/cleanup (`CANCELLED` -> verified purge -> test row removal if needed).
