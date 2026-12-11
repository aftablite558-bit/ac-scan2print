# AC Scan2Print — Phase 04: Official Closure & Acceptance Gate Report

**Document ID:** `P4-CLOSE-17`  
**Phase:** PHASE 04 — Database & Backend Foundation & Encrypted PDF Intake  
**Official Phase 04 Status:** **LOCALLY COMPLETE — PENDING GITHUB COMMIT, SUPABASE DEPLOY (`0005` + EDGE `v4+`), AND PRODUCTION VERIFICATION**  
**Overall Local Completion:** **100% Code & Tests Complete** | **Remote Sync/Deploy/Prod Verification:** **Pending Owner Execution** | **Hardware (`P1-DEC-08`):** **Deferred to Phase 08**

---

## 1. Calculation Basis (100-Point Local vs Remote Breakdown)

| # | Criterion | Implemented Locally | Tested Locally | Remote Deploy / Prod Verify | Notes |
|---|---|---|---|---|---|
| 1 | Core Schema, Enums, Constraints & Triggers (`0001`, `0002`, `0004`, `0005`) | **100%** | **PASS** | `0001`–`0004` deployed; `0005` **PENDING** | `0005` sets `require_malware_scan DEFAULT FALSE`, scopes `idempotency_key`, locks `service_role` execute, and commits `EXPIRED` + `deletion_status = 'PENDING'` cleanly without rollback. |
| 2 | Forced RLS & Private Storage Buckets (`0003`, `config.toml`) | **100%** | **PASS** | Prior deployed; re-verify post-`0005` | `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 17 tables; 3 private buckets (`15 MiB`); `AS RESTRICTIVE` storage RLS. |
| 3 | Guest Upload Security & Browser Encrypted PDF Support (`Area A`) | **100%** | **PASS** (`encryptedPdf.test.ts` + Chromium) | Frontend + Edge `v4+` **PENDING** | Password detection, wrong-password retry, PDF.js + `pdf-lib` decrypt, `<canvas>` preview, zero second prompt, encrypted buffer zero-wipe, `0 /Encrypt` HTTPS upload verification, zero password storage/transmission. |
| 4 | Final Malware Policy — No Antivirus (`Area B`) | **100%** | **PASS** (`edgeFunctions.test.ts`, `databaseSchema.test.ts`) | `0005` + Edge `v4+` **PENDING** | Per owner decision: no ClamAV, AV server, or malware API; `require_malware_scan` defaults to `FALSE`; valid unscanned uploads truthfully persist as `'NOT_SCANNED'` (never `'CLEAN'`); structural MIME/magic/size/page/raw-`/Encrypt` checks enforced. |
| 5 | Quote & Pricing Engine (`Area C`) | **100%** | **PASS** | Edge `v4+` **PENDING** | Exact integer paise, `CEIL(pages/2)` Duplex (`3 pages * 2 copies @ 125p = 500p`), immutable snapshot, unavailable pricing rejection, quote replay block (`409`). |
| 6 | Order Submission, Expiry Commit & Token Isolation (`Area D`) | **100%** | **PASS** | `0005` + Edge `v4+` **PENDING** | Atomic RPC commits `EXPIRED` + returns HTTP `410 DRAFT_EXPIRED`, scoped `idempotency_key`, SHA-256 token hashing, pre/post-claim cancel rules, sanitized DTOs. |
| 7 | Firebase Admin JWT & UID Security (`Area E`) | **100%** | **PASS** | Edge `v4+` **PENDING** | RS256 JWKS verification, `email_verified === true`, and strict UID-only match verified (`401`/`403`/`200`). |
| 8 | Maintenance Worker Secret, Non-Proof QZ & Dry-Run (`Area F`) | **100%** | **PASS** | Edge `v4+` **PENDING** | Dedicated `MAINTENANCE_WORKER_SECRET`, `?dryRun=true` read-only check, `qz_ack_only = true` -> `NEEDS_RECONCILIATION` with zero object deletion. |
| 9 | Automated Verification & Build Quality | **100%** | **32 / 32 PASS** | CI deploy pending push | `bun run test` (`32/32`), Prettier, ESLint, TS typecheck, Edge strict `tsc`, Vite build, and Chromium `/quick-print` check all PASS. |
| 10 | Hardware & Shop Profile Deferrals (`Area G`) | **100% Preserved** | **PASS** | Deferred (`P1-DEC-07/08/10`) | Zero fake printers, capabilities, rates, or contact data invented. |

---

## 2. Explicit 5-Layer Status Summary

1. **Implemented Locally:** **COMPLETE (`100%`)** — SQL `0005`, `_shared/` Edge logic, `src/lib/pdfProcessor.ts`, `src/lib/pdfBrowserWorker.ts`, `src/lib/quickPrintUpload.ts`, `src/components/portal/EncryptedPdfUnlockWorkspace.tsx`, `tests/`, and `/docs/phase-04/`.
2. **Tested Locally:** **COMPLETE (`100%`)** — `32 / 32` automated tests pass (including real cryptographic RC4-40 PDF decryption), formatting/lint/typecheck/build pass, and headless Chromium desktop + mobile checks on `/quick-print` pass.
3. **Committed to GitHub:** **PENDING** — No `.git` exists in this container; synchronize workspace files to the authenticated Git repository and push to `main`.
4. **Deployed to Supabase:** **PENDING** — Run `supabase db push` (`202612110005_phase04_security_and_scan_hardening.sql`), configure `MAINTENANCE_WORKER_SECRET`, and run `supabase functions deploy` for all 8 Edge Functions.
5. **Verified in Production:** **PENDING** — Run post-deploy read-only + `dryRun=true` checks (`public-config`, invalid `calculate-quote`, `validate-uploaded-document` returning `'NOT_SCANNED'`, expired draft returning `410 DRAFT_EXPIRED` with `EXPIRED` persisted, `admin-operations`, `maintenance-cleanup?dryRun=true`) and verify `https://scan2print-ac.web.app/quick-print` live after `main` CI deploy.
