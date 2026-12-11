# AC Scan2Print — Phase 04: Final Acceptance Audit

**Document ID:** `P4-AUDIT-13`  
**Phase:** PHASE 04 — Database & Backend Foundation & Encrypted PDF Intake  
**Audit Date:** 2026-12-11  
**Gate Verdict:** **LOCALLY ACCEPTED — REMOTE SYNC & PRODUCTION VERIFICATION PENDING**

---

## 1. Separated Gate Pillars (5-Layer Evidence Split)

| Pillar | Status | Score / Coverage | Evidence & Basis |
|---|---|---|---|
| **1. Implemented Locally** | **PASS** | **100%** | `supabase/config.toml`, ordered migrations `0001`–`0005` (`require_malware_scan DEFAULT FALSE`, transactional `EXPIRED` commit, order-scoped idempotency), 8 `_shared` modules, 8 Edge Functions, and browser encrypted PDF unlock/preview/upload support (`src/lib/pdfProcessor.ts`, `src/lib/pdfBrowserWorker.ts`, `src/lib/quickPrintUpload.ts`, `src/components/portal/EncryptedPdfUnlockWorkspace.tsx` on `/quick-print`) are complete. |
| **2. Tested Locally** | **PASS** | **100%** (`32 / 32` tests + Chromium) | `bun run test` (`32 / 32` PASS including real RC4-40 encrypted PDF decryption & upload sanitization tests), `bun run format:check`, `bun run lint`, `bun run typecheck`, strict Edge `_shared` `tsc`, `bun run build`, and headless Chromium `/quick-print` desktop + mobile UI verification all PASS after the final code edit. |
| **3. Committed to GitHub** | **PENDING** | Not committed from sandbox | Container has no `.git` repository; all modified and created files must be committed and pushed from the authenticated Git environment. |
| **4. Deployed to Supabase** | **PENDING (`0005` + updated functions)** | `0001`–`0004` & prior v3 previously reported deployed | Container has no `supabase` CLI or project secrets; migration `0005` (`require_malware_scan DEFAULT FALSE`, transactional `EXPIRED` commit) and updated Edge Functions (`v4+`) remain pending `supabase db push` & `supabase functions deploy`. |
| **5. Verified in Production** | **PENDING** | **0% executed from sandbox** | Read-only + `?dryRun=true` + post-deploy verification probes must execute after pushing `0005`, deploying updated Edge Functions, and shipping the `/quick-print` frontend build. |

---

## 2. Detailed Acceptance Matrix (Areas A–G)

| Area | Criterion | Status | Observed Evidence |
|---|---|---|---|
| **A. Guest Upload Security & Encrypted PDF Support** | Turnstile verification, trusted IP quota, signed upload URLs, magic-byte/MIME/size/page/raw-`/Encrypt` validation, browser-only password decryption, zero password persistence/transmission | **PASS (Local)** / **PENDING (Live)** | Fixed in `security.ts` + `handlers.ts` + `pdfProcessor.ts` + `quickPrintUpload.ts`: prefers `cf-connecting-ip` / `x-real-ip`; tracks `ip:<ip>` daily quotas; validates actual bytes; decrypts protected PDFs strictly in browser memory with PDF.js + `pdf-lib`; zeros encrypted temp buffers (`wipeUint8Array`); verifies `0 /Encrypt` before HTTPS upload; scrubs passwords from logs/Sentry/URLs/storage. |
| **B. Malware Scanning Policy (No Antivirus Engine)** | Honest `'NOT_SCANNED'` status, `require_malware_scan DEFAULT FALSE`, client self-attestation rejected, structural checks enforced | **PASS (Local)** / **PENDING (Deploy `0005`)** | Owner finalized decision NOT to deploy ClamAV or any external AV server/API. `shop_settings.require_malware_scan` defaults to `FALSE` (`0005` + `types.ts`); `validate-uploaded-document` ignores client `malwareScanOutcome` and records `'NOT_SCANNED'` honestly; `submit_print_order_tx` & `calculate_quote` permit `'NOT_SCANNED'` when `require_malware_scan = FALSE` while still blocking `INFECTED`, `FAILED`, raw encrypted, corrupt, oversized, and invalid-MIME PDFs. |
| **C. Quote & Pricing** | Integer-paise math, `CEIL(pages/2)` Duplex, copies, immutable `quote_snapshot`, unavailable pricing rejection, replay protection | **PASS (Local)** / **PENDING (Live)** | Exact integer paise verified in `pricing.ts`, `calculateDecryptedPdfQuote`, and SQL `calculate_print_quote_paise`; odd Duplex (`3 pages * 2 copies @ 125p = 500p`) verified; quote replay on submitted orders returns `409 DRAFT_LOCKED_OR_EXPIRED`. |
| **D. Order Submission, Expiry Commit & Token Isolation** | Atomic submission, committed `EXPIRED` transition (`410`), scoped idempotency, SHA-256 public token hashing, pre/post-claim cancel | **PASS (Local)** / **PENDING (Deploy `0005`)** | `submit_print_order_tx` (`0005`) commits `status = 'EXPIRED'`, `deletion_status = 'PENDING'`, and `order_status_history` **without `RAISE EXCEPTION` rollback**, returning `'EXPIRED'` so `handleSubmitPrintOrder` returns HTTP `410 DRAFT_EXPIRED`; rejects cross-order idempotency collision; hashes public token with SHA-256; hides printer/queue/storage paths from customer DTOs. |
| **E. Firebase Admin Security** | RS256 JWKS signature + `aud`/`iss`/`exp`, `email_verified === true`, UID-only Super Admin match, no service-role leak | **PASS (Local)** / **PENDING (Deploy)** | `verifyFirebaseAdminJwt` enforces `entry.firebase_uid === claims.sub` strictly (no email fallback) and `claims.email_verified === true` (`403` otherwise); tested via real `crypto.subtle` RS256 keys (`401`/`403`/`200`). |
| **F. Maintenance Worker** | Dedicated `MAINTENANCE_WORKER_SECRET`, QZ ack non-proof, safe deletion rules, non-destructive `dryRun` mode | **PASS (Local)** / **PENDING (Deploy)** | `MAINTENANCE_WORKER_SECRET` via `constantTimeEquals`; `SUPABASE_SERVICE_ROLE_KEY` rejected if passed as worker secret; `?dryRun=true` verified read-only; `qz_ack_only = true` moves to `NEEDS_RECONCILIATION` with zero object deletion. |
| **G. Production Configuration & Deferrals** | `shop_settings`, `printers`, `pricing_rules`, private buckets, Firebase Hosting (`scan2print-ac`) | **PASS (Config)** / **DEFERRED (`P1-DEC-07/08/10`)** | 3 private buckets (`public = false`, `15 MiB` max); `printers` empty (`UNKNOWN`/`NOT_VERIFIED`); contact fields `NULL`; `pricing_rules` set in Phase 05. |
