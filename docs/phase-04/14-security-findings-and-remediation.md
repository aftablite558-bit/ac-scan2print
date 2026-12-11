# AC Scan2Print — Phase 04: Security Findings & Remediation Log

**Document ID:** `P4-SEC-14`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Audit Scope:** Migrations `0001`–`0005`, Edge Functions (`_shared/` + 8 entrypoints), Storage RLS, Firebase Admin Auth, Dependencies (`bun audit`).

---

## 1. Security Findings Discovered & Remediated in Workspace

| ID | Area | Severity | Verified Finding Before Fix | Remediation Applied in This Audit | Current Verification Status |
|---|---|---|---|---|---|
| **SEC-01** | Malware Scanning (`handlers.ts`, `0005`) | **Critical** | `validate-uploaded-document` accepted client-supplied `malwareScanOutcome` and hardcoded `malware_scan_status = 'CLEAN'` with **no antivirus engine** present. | Removed client `malwareScanOutcome`; defaulted unscanned files strictly to `'NOT_SCANNED'` (`types.ts`, `handlers.ts`); added server-side `scanDocumentForMalware` hook; created migration `0005` adding `'NOT_SCANNED'` + `shop_settings.require_malware_scan` (`DEFAULT TRUE`) blocking unscanned submission. | **Fixed in code & tested locally**; live ClamAV engine still **BLOCKED** (requires external ClamAV worker). |
| **SEC-02** | Firebase Admin Auth (`security.ts`) | **High** | `verifyFirebaseAdminJwt` allowed email fallback (`entry.email === claims.email`) and did not reject `claims.email_verified !== true`. | Removed email fallback (`entry.firebase_uid === claims.sub` strictly); rejected `claims.email_verified !== true` with `403`; failed closed if `firebaseProjectId` is missing. | **Fixed in code & verified (`edgeFunctions.test.ts`)**; awaiting deploy to Supabase Edge Runtime. |
| **SEC-03** | Maintenance Worker Auth (`handlers.ts`, `supabaseAdapter.ts`) | **High** | `maintenance-cleanup` accepted `SUPABASE_SERVICE_ROLE_KEY` directly over HTTP instead of a dedicated least-privilege worker secret and lacked a dry-run verification mode. | Added `MAINTENANCE_WORKER_SECRET` check (`constantTimeEquals`), rejected `SUPABASE_SERVICE_ROLE_KEY` if sent as worker token, and added non-mutating `dryRun: true` support. | **Fixed in code & verified (`edgeFunctions.test.ts`)**; awaiting deploy & secret update. |
| **SEC-04** | Multi-File Quota & Spoofed IP (`handlers.ts`, `security.ts`) | **Medium** | `handleCreateDraftUpload` trusted leftmost `X-Forwarded-For` and switched `subjectHash` to `${ip}:${draftToken}` on subsequent files, bypassing the IP daily byte quota. | Added `resolveTrustedClientIp` preferring `cf-connecting-ip` -> `x-real-ip` -> rightmost `x-forwarded-for`; unified daily quota key to `ip:<ip>` across all files in draft; added check rejecting actual uploads larger than `doc.byte_size`. | **Fixed in code & verified (`edgeFunctions.test.ts`)**. |
| **SEC-05** | State Replay on Quote/Validate (`handlers.ts`) | **Medium** | `handleCalculateQuote` and `handleValidateUploadedDocument` did not block expired drafts or already-submitted (`QUEUED`+) orders, allowing a stale `draftSessionToken` to overwrite order status back to `QUOTED` / `READY_TO_SUBMIT`. | Enforced editable draft state allowlist and `isDraftExpired` checks in both handlers (`409 DRAFT_LOCKED_OR_EXPIRED`). | **Fixed in code & verified (`edgeFunctions.test.ts`)**. |
| **SEC-06** | Immediate Purge Manifest Sync (`handlers.ts`) | **Low** | When `validate-uploaded-document` deleted rejected blobs immediately, the corresponding `deletion_manifest_items` row stayed `PENDING`. | Updated `purgeRejectedDocument` to verify absence and stamp matching manifest row `outcome = 'DELETED'` + `verified_absent_at`. | **Fixed in code & verified (`edgeFunctions.test.ts`)**. |
| **SEC-07** | Cross-Order Idempotency Collision (`0005`) | **Low** | `submit_print_order_tx` matched `idempotency_key` globally without verifying `v_existing.id = p_order_id`. | Migration `0005` raises an exception if an `idempotency_key` resolves to a different `order_id`. | **Fixed in SQL `0005` & asserted (`databaseSchema.test.ts`)**; pending `supabase db push`. |

---

## 2. Residual Limitations & Dependency Audit

1. **Malware Scanner Integration Recommendation (Area B):**
   - Deploy an isolated **ClamAV** container (`clamd` HTTP/REST sidecar on Fly.io/Render/Cloud Run private network or VPS with `ClamAV` daily `freshclam` signatures) authenticated by an internal HMAC/bearer secret.
   - Update `SupabaseBackendPort.scanDocumentForMalware` to stream the private object bytes from `validate-uploaded-document` to ClamAV before returning `'CLEAN'` or `'INFECTED'`.
   - Do **not** switch `shop_settings.require_malware_scan` to `FALSE` unless the owner explicitly signs off accepting unscanned uploads prior to ClamAV deployment.
2. **Signed Upload URL TTL (Area A):**
   - Supabase Storage `createSignedUploadUrl` uses Supabase Storage's server-side token TTL (default 2 hours), while our API advises `expiresInSeconds: 300`, enforces `15 MiB` + `PDF/JPG/PNG` at bucket level, and locks expired drafts at `validate-uploaded-document` / `submit_print_order_tx`.
3. **Dependency Audit (`bun audit`):**
   - `bun audit` reported 2 transitive advisories (1 high, 1 low) on `@grpc/grpc-js@1.9.16` pulled transitively via `firebase > @firebase/firestore-compat > @firebase/firestore > @grpc/grpc-js`.
   - The application does **not** import or execute Firestore (`src/lib/firebase.ts` imports `firebase/app` and `firebase/analytics` only). Upgrade `firebase` / lockfile overrides in a scheduled dependency maintenance window without altering runtime behavior.
