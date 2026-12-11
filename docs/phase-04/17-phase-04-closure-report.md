# AC Scan2Print — Phase 04: Official Closure & Acceptance Gate Report

**Document ID:** `P4-CLOSE-17`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Official Phase 04 Verdict:** **OPEN (NOT CLOSED)**  
**Overall Phase 04 Acceptance Score:** **76.5% Weighted Acceptance** *(100% Backend Code Implementation; 100% Local Automated Verification; 0% Independently Executed Live Production Verification in Container; Malware Scanner BLOCKED; P1-DEC-08 Hardware DEFERRED)*

---

## 1. Calculation Basis (100-Point Weighted Rubric)

| # | Criterion (Weight 10% Each) | Status | Awarded | Calculation Basis |
|---|---|---|---|---|
| 1 | Core Schema, Enums, Constraints & Triggers (`0001`, `0002`, `0004`, `0005`) | **PASS** | **10.0%** | 14 enums, 17 tables, immutable audit log trigger, zero payment/staff structures verified (`databaseSchema.test.ts`). |
| 2 | Forced RLS & Private Storage Buckets (`0003`, `config.toml`) | **PASS** | **10.0%** | `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 17 tables; 3 private buckets (`15MiB`); `AS RESTRICTIVE` storage RLS. |
| 3 | Guest Upload Security (Area A) | **PASS (Local)** / **BLOCKED (Live)** | **7.5%** | Trusted IP resolution, multi-file daily quota tracking, actual-byte overflow check, manifest sync fixed & tested locally; live Storage signed URL test pending. |
| 4 | Malware Scanning Engine (Area B) | **BLOCKED** | **5.0%** | Fixed false `CLEAN` marking (now `'NOT_SCANNED'` + `require_malware_scan = TRUE` gate + server scanner hook), but no real ClamAV scanner is deployed yet. |
| 5 | Quote & Pricing Engine (Area C) | **PASS** | **10.0%** | Exact integer paise, `CEIL(total_pages/2)` Duplex math, immutable snapshot, unavailable rate rejection, post-submit quote replay block (`409`) all verified. |
| 6 | Order Submission, Idempotency & Token Isolation (Area D) | **PASS (Local)** / **BLOCKED (Live)** | **8.0%** | Atomic submission RPC, `0005` order-scoped idempotency, SHA-256 token hashing, pre/post-claim cancel rules, sanitized DTO tested locally; live DB transaction pending. |
| 7 | Firebase Admin JWT & UID Security (Area E) | **PASS (Local)** / **BLOCKED (Live)** | **8.0%** | RS256 JWKS verification, `email_verified === true`, and strict UID-only check hardened & verified; live production admin endpoint call pending. |
| 8 | Maintenance Worker Secret, Non-Proof QZ & Dry-Run (Area F) | **PASS (Local)** / **BLOCKED (Live)** | **8.0%** | Dedicated `MAINTENANCE_WORKER_SECRET`, `?dryRun=true` read-only mode, and QZ ack non-proof deletion guard verified locally; live dry-run call pending. |
| 9 | Automated Verification (`bun run test`, lint, typecheck, build) | **PASS** | **10.0%** | `29 / 29` automated tests pass, Prettier clean, ESLint + TS7 (`tsgo`) clean, Edge `_shared` strict `tsc` clean, Vite production build clean. |
| 10 | Remote Sync, Migration `0005` Deploy & Live Non-Mutating Verification (Area G) | **BLOCKED** | **0.0%** | Workspace hardening (`0005` + hardened Edge Functions) not yet pushed/deployed from this sandbox; live HTTP probes could not be executed in container. |
| — | **Total Weighted Completion** | **OPEN** | **76.5%** | Rounded: **77% complete** for full Phase 04 closure; **100%** for workspace implementation & local tests. |

---

## 2. Explicit Separation of Verification Scope

1. **Backend Implementation Completion (`100%` in workspace):** All database migrations (`0001`–`0005`), RLS policies, Storage configs, shared domain/security logic, and 8 Edge Functions are implemented cleanly with zero payment scope and single Super Admin enforcement.
2. **Automated Verification Completion (`100%` PASS):** `29 / 29` unit & integration tests, Prettier, ESLint, TypeScript 7, Edge strict TypeScript, and Vite production build pass after the final edit.
3. **Live Production Acceptance (`BLOCKED` until next actions):**
   - Migration `0005` and the hardened Edge Function code in `_shared/` (`NOT_SCANNED`, `email_verified`, UID-only check, `MAINTENANCE_WORKER_SECRET`, `dryRun`, trusted IP quota, quote replay guard) must be pushed to GitHub (`main`) and deployed to Supabase (`supabase db push` + `supabase functions deploy`).
   - Read-only & `?dryRun=true` live verification probes must be executed against the deployed Supabase endpoints and recorded.
   - A production decision + deployment for a real server-side malware scanner (**ClamAV**) must be completed (while `require_malware_scan = TRUE` keeps unscanned intake safely blocked by default).
4. **Physical Hardware Verification (`DEFERRED`):** `P1-DEC-08` remains cleanly deferred to Phase 08; zero fake printers, capabilities, or pricing rules were inserted.

---

## 3. Exact Next Actions Required Before Closing Phase 04 (Do Not Start Phase 05 Until Resolved)

1. Sync this workspace commit to GitHub (`main`) so remote CI/repo matches the hardened Phase 04 codebase.
2. Run `supabase db push` in the linked project to apply `202612110005_phase04_security_and_scan_hardening.sql`.
3. Ensure Supabase Edge Function secret `MAINTENANCE_WORKER_SECRET` is set (distinct from `SUPABASE_SERVICE_ROLE_KEY`) and redeploy all affected Edge Functions (`supabase functions deploy ...`).
4. Execute non-destructive live verification (`public-config`, invalid `calculate-quote`, unauthenticated `admin-operations` & `maintenance-cleanup`, Super Admin read `list_orders`, and authorized `maintenance-cleanup?dryRun=true`) and log HTTP status/outputs.
5. Deploy ClamAV scanner endpoint and wire `SupabaseBackendPort.scanDocumentForMalware` (or record signed owner exception on `shop_settings.require_malware_scan` strictly if temporary).
