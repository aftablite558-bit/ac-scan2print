# AC Scan2Print — Phase 04: Security Findings & Remediation Log

**Document ID:** `P4-SEC-14`  
**Phase:** PHASE 04 — Database & Backend Foundation & Encrypted PDF Intake  
**Audit Scope:** Migrations `0001`–`0005`, Edge Functions (`_shared/` + 8 entrypoints), Storage RLS, Firebase Admin Auth, Browser PDF Decryption, Dependencies (`bun audit`).

---

## 1. Security Findings Discovered & Remediated in Workspace

| ID | Area | Severity | Finding Before Fix | Final Remediation Applied | Current Verification Status |
|---|---|---|---|---|---|
| **SEC-01** | Malware Status Integrity & No-AV Policy (`handlers.ts`, `types.ts`, `0005`) | **Critical** | `validate-uploaded-document` accepted client `malwareScanOutcome` and hardcoded `'CLEAN'` with no AV engine. | Removed client `malwareScanOutcome`; unscanned uploads record truthful `'NOT_SCANNED'` status (never `'CLEAN'`). Per final owner decision (**no ClamAV / no external AV server**), `shop_settings.require_malware_scan` defaults to `FALSE` (`0005` + `DEFAULT_SHOP_SETTINGS`) so valid `'NOT_SCANNED'` files submit cleanly while strict MIME, magic-byte, size, page-count, corruption, and raw-`/Encrypt` checks remain enforced. | **Fixed & tested locally (`32/32` tests)**; remote `0005` + Edge Function deploy pending. |
| **SEC-02** | Firebase Admin Auth (`security.ts`) | **High** | `verifyFirebaseAdminJwt` allowed email fallback and skipped `claims.email_verified === true`. | Removed email fallback (`entry.firebase_uid === claims.sub` strictly); rejected `claims.email_verified !== true` with `403`; failed closed if `firebaseProjectId` missing. | **Fixed & verified (`edgeFunctions.test.ts`)**; awaiting Edge deploy. |
| **SEC-03** | Maintenance Worker Auth (`handlers.ts`, `supabaseAdapter.ts`) | **High** | `maintenance-cleanup` accepted `SUPABASE_SERVICE_ROLE_KEY` directly over HTTP and lacked read-only `dryRun`. | Enforced dedicated `MAINTENANCE_WORKER_SECRET` (`constantTimeEquals`), rejected `SUPABASE_SERVICE_ROLE_KEY`, added non-mutating `dryRun: true`. | **Fixed & verified (`edgeFunctions.test.ts`)**; awaiting Edge deploy + secret setup. |
| **SEC-04** | Multi-File Quota & Spoofed IP (`handlers.ts`, `security.ts`) | **Medium** | `handleCreateDraftUpload` trusted leftmost `X-Forwarded-For` and switched `subjectHash` mid-draft. | `resolveTrustedClientIp` (`cf-connecting-ip` -> `x-real-ip` -> rightmost `x-forwarded-for`); unified daily quota key `ip:<ip>`; verified actual uploaded byte length <= declared `byte_size`. | **Fixed & verified (`edgeFunctions.test.ts`)**. |
| **SEC-05** | State Replay on Quote/Validate (`handlers.ts`) | **Medium** | Stale `draftSessionToken` could replay `calculate-quote` / `validate-uploaded-document` on submitted orders. | Enforced editable-state allowlist and `isDraftExpired` guards (`409 DRAFT_LOCKED_OR_EXPIRED`). | **Fixed & verified (`edgeFunctions.test.ts`)**. |
| **SEC-06** | Immediate Purge Manifest Sync (`handlers.ts`) | **Low** | Immediate rejection purge left `deletion_manifest_items` stuck in `'PENDING'`. | `purgeRejectedDocument` records `outcome = 'DELETED'` + `verified_absent_at` upon verified removal. | **Fixed & verified (`edgeFunctions.test.ts`)**. |
| **SEC-07** | Cross-Order Idempotency & Rollback on Expired Drafts (`0005`, `handlers.ts`) | **Medium** | `submit_print_order_tx` matched `idempotency_key` globally without verifying `v_existing.id = p_order_id`, and `RAISE EXCEPTION` rolled back `status = 'EXPIRED'` updates. | Migration `0005` enforces `v_existing.id = p_order_id` AND commits `status = 'EXPIRED'`, `deletion_status = 'PENDING'`, and `order_status_history` cleanly without `RAISE EXCEPTION`, returning `'EXPIRED'` so `handleSubmitPrintOrder` responds HTTP `410 DRAFT_EXPIRED`. | **Fixed in SQL `0005` & verified (`databaseSchema.test.ts`, `edgeFunctions.test.ts`)**; pending `supabase db push`. |
| **SEC-08** | Encrypted PDF Password & Raw Buffer Hygiene (`pdfProcessor.ts`, `quickPrintUpload.ts`, `monitoring.ts`) | **High** | Risk of leaking user PDF passwords or sending raw `/Encrypt` bytes to Storage. | Decrypts strictly in browser memory using PDF.js + `pdf-lib`; zeros original encrypted `Uint8Array` (`wipeUint8Array`); asserts `0 /Encrypt` (`assertBytesReadyForPrivateStorageUpload`) before HTTPS upload; scrubs password fields in `monitoring.ts`; never writes passwords to DB, logs, Sentry, URLs, `localStorage`, or `sessionStorage`. | **Fixed & verified (`encryptedPdf.test.ts` + Chromium browser test)**. |

---

## 2. Residual Architectural Controls & Dependency Notes

1. **Malware & Structural Intake Guard:**
   - No external antivirus engine (ClamAV/API) is used. Structural validation (`PDF` magic bytes `%PDF-`, MIME allowlist `application/pdf`, `image/jpeg`, `image/png`, `15 MiB` file limit, `30 MiB` order limit, `100` pages max, zero raw `/Encrypt` dictionary on server upload, and `deletion_manifest_items` lifecycle cleanup) enforces upload safety.
   - Because `print-uploads-raw` and `print-ready` are private (`public = false`) and unencrypted outputs are processed via browser PDF.js rasterization -> clean `pdf-lib` PDF bytes, server files are never executed and follow strict retention (`2h` draft expiry, verified deletion).
2. **Signed Upload URL TTL:**
   - Supabase Storage `createSignedUploadUrl` issues a 2-hour storage token on Supabase Cloud while API validation locks expired drafts immediately via `draft_expires_at` (`410 DRAFT_EXPIRED`).
3. **Dependency Audit (`bun audit`):**
   - Verified `pdfjs-dist` and `pdf-lib` added for browser decryption. Any transitive advisories in existing packages should be reviewed in scheduled maintenance outside Phase 04 feature changes.
