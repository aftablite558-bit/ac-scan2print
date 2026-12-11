# AC Scan2Print — Phase 04: Final Acceptance Audit

**Document ID:** `P4-AUDIT-13`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Audit Date:** 2026-12-11  
**Gate Verdict:** **OPEN (NOT CLOSED)** — Backend implementation & local automated checks **PASS**; Malware Scanner & Live Production Verification in target runtime remain **BLOCKED**; Hardware (`P1-DEC-08`) & Shop Profile (`P1-DEC-10`) remain **DEFERRED**.

---

## 1. Separated Gate Pillars (Section 7 Compliance)

| Pillar | Status | Score / Coverage | Evidence & Basis |
|---|---|---|---|
| **1. Backend Implementation Completion** | **PASS (with pending remote sync)** | **100%** (Code in workspace) | `supabase/config.toml`, 5 ordered migrations (`0001`–`0005`), 8 `_shared` modules, and 8 Deno Edge Function entrypoints exist and pass strict checks. Hardened `0005` + updated Edge Function code in this workspace await deployment/push to remote Supabase/GitHub. |
| **2. Automated Verification Completion** | **PASS** | **100%** (`29 / 29` tests) | `bun run test` (`29 / 29` PASS), `bun run format:check` (PASS), `bun run lint` (PASS), `bun run typecheck` (PASS), `bun run build` (PASS), Edge `_shared` strict `tsc` (PASS). |
| **3. Live Production Acceptance** | **BLOCKED** | **0% independently verified in this runtime** | Container has no `.git`, `supabase` CLI, `deno`, `psql`, or Supabase/Turnstile secrets. Owner-reported external state (`9ee25b5`, 4 migrations deployed, Edge Functions Version 3, `public-config` 200, invalid quote 400) could not be re-executed from this sandbox. ClamAV malware scanning engine is not deployed. |
| **4. Physical Hardware Verification (`P1-DEC-08`)** | **DEFERRED** | **Deferred to Phase 08** | Zero printer hardware models, counts, capabilities, QZ versions, or completion signals invented; `printers` table starts empty with `UNKNOWN`/`NOT_VERIFIED` capability defaults. |

---

## 2. Detailed Acceptance Matrix (Areas A–G)

| Area | Criterion | Status | Observed Evidence & Gap Notes |
|---|---|---|---|
| **A. Guest Upload Security** | Turnstile server verification, trusted IP extraction, signed upload URLs, object ownership, magic-byte/MIME/size/page validation, daily quotas, draft expiry, cleanup manifest | **PASS (Local)** / **BLOCKED (Live)** | Fixed in `security.ts` + `handlers.ts`: prefers `cf-connecting-ip` / `x-real-ip`, applies daily IP quota across multi-file drafts (`ip:<ip>`), validates draft lock/expiry, blocks oversized actual blobs (`fileBytes.byteLength > doc.byte_size`), and marks `deletion_manifest_items` as `DELETED` on immediate validation purge. **Note:** Supabase JS `createSignedUploadUrl` uses a 2h storage JWT TTL on Supabase Cloud (bucket enforces `15MiB` & MIME allowlist). |
| **B. Malware Scanning** | Real server-side antivirus engine vs fake `CLEAN` marking | **BLOCKED** | **No actual ClamAV / AV scanner engine exists in Phase 04.** Remediated code defect in `handlers.ts` & `0005`: removed untrusted client `malwareScanOutcome`, stopped marking unscanned files `CLEAN`, now records `'NOT_SCANNED'` honestly and enforces `require_malware_scan = TRUE` in `submit_print_order_tx` until real ClamAV scanning is deployed (or Admin explicitly overrides via `0005`). |
| **C. Quote & Pricing** | Integer-paise math, `CEIL(pages/2)` Duplex, copies, immutable `quote_snapshot`, unavailable pricing rejection, replay protection | **PASS (Local)** / **BLOCKED (Live)** | Exact integer paise verified in `pricing.ts` & SQL `calculate_print_quote_paise`; odd Duplex (`3 pages * 2 copies @ 125p = 500p`) verified; fractional paise (`155p = ₹1.55`) verified; replay of `calculate-quote` on submitted orders now blocked with `409 DRAFT_LOCKED_OR_EXPIRED`. |
| **D. Order Submission & Tracking** | Atomic submission, scoped idempotency, SHA-256 public token hashing, pre-dispatch vs post-claim cancellation, customer DTO isolation | **PASS (Local)** / **BLOCKED (Live)** | `submit_print_order_tx` updated in `0005` to reject cross-order idempotency key collision (`v_existing.id <> p_order_id`); `publicToken` stored only as SHA-256 hash; customer DTO omits printer IDs, Windows queue names, and storage keys; `CLAIMED`+ jobs block cancel (`409`). |
| **E. Firebase Admin Security** | RS256 JWKS signature + `aud`/`iss`/`exp` verification, `email_verified === true`, UID-only Super Admin match, no service-role leak | **PASS (Local)** / **BLOCKED (Live)** | Hardened `verifyFirebaseAdminJwt` in `security.ts`: removed email-match fallback so `entry.firebase_uid === claims.sub` is strictly required, and enforced `claims.email_verified === true` (`403` otherwise). Verified via real `crypto.subtle` RS256 tests (`401`/`403`/`200`). |
| **F. Maintenance Worker** | Dedicated `MAINTENANCE_WORKER_SECRET`, QZ ack non-proof, safe deletion rules, non-destructive `dryRun` mode | **PASS (Local)** / **BLOCKED (Live)** | Replaced `supabaseServiceRoleKey` auth check with dedicated `MAINTENANCE_WORKER_SECRET` (`constantTimeEquals`), implemented `?dryRun=true` / `{ dryRun: true }` read-only mode, and verified `qz_ack_only = true` jobs move to `NEEDS_RECONCILIATION` with zero object deletion. |
| **G. Production Configuration** | `shop_settings`, `printers`, paper sizes, routing, `pricing_rules`, private Storage buckets, Firebase config | **PASS (Config)** / **DEFERRED (Owner Inputs)** | Locked Phase 01 defaults seeded in `shop_settings`; 0 fake printers/rates/contacts invented (`P1-DEC-07`, `P1-DEC-08`, `P1-DEC-10`); 3 private buckets (`public = false`); Firebase config bound to `aman-computer-scan2print` / `scan2print-ac`. |
