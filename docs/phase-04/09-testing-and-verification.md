# AC Scan2Print — Phase 04: Testing & Verification Report

**Document ID:** `P4-TEST-09`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Test Suites:** `/tests/*.test.ts`

---

## 1. Local Automated Test & Static Verification Summary

All local checks ran and passed against the final Phase 04 codebase using Bun + `tsx --test` + TypeScript 7 (`tsgo`) + ESLint + Prettier:

| Check / Suite | Command | Scope Verified | Local Result |
|---|---|---|---|
| **Database Schema & RLS Tests** | `bun run test` (`tests/databaseSchema.test.ts` — 4 tests) | Ordered migrations `0001`–`0005`, balanced `$$` blocks and parentheses, 17 tables, `ux_single_active_super_admin`, locked Phase 01 limits (`15MB`/`30MB`/`100MB`/`[1,5,15,60,240]`/`180d`/`48h`/`120m`), zero payment/staff identifiers, `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 17 tables, restrictive private storage RLS, `require_malware_scan BOOLEAN NOT NULL DEFAULT FALSE`, committed `EXPIRED` draft branch without rollback, `service_role`-only RPC grants | **4 / 4 PASS** |
| **Backend Domain Logic Tests** | `bun run test` (`tests/backendLogic.test.ts` — 4 tests) | `CEIL(total_pages/2)` Duplex math, exact integer paise (no rupee rounding), magic-byte `%PDF-`/`FF D8 FF`/`89 50 4E 47` inspection, unprocessed raw `/Encrypt` & MIME mismatch rejection, aggregate & daily guest quotas, opaque storage keys, routing refusal on `COLOUR->BW` and `UNKNOWN` capabilities, QZ ack non-proof (`isPhysicalCompletionConfirmed`), `0` auto-retry on uncertain outcomes vs max `2` on `FAILED`, pre/post-claim cancel rules, `[1,5,15,60,240]` deletion backoff, verified absence purge gate | **4 / 4 PASS** |
| **Edge Function Integration Tests** | `bun run test` (`tests/edgeFunctions.test.ts` — 4 tests) | Full guest flow (`public-config` printer omission, Turnstile fail `403` vs pass `200`, draft ownership isolation `401`, server validation under no-AV `NOT_SCANNED` policy, `calculate-quote`, idempotent `submit-print-order`, token lookup & post-submit sanitized DTO, pre-dispatch cancel `CANCELLED`), committed `EXPIRED` draft submission (`410 DRAFT_EXPIRED`) + purge, Super Admin RS256 Firebase JWT JWKS (`401`/`403`/`200` + audit log), and `maintenance-cleanup` (`MAINTENANCE_WORKER_SECRET` + `dryRun` + QZ ack non-proof) | **4 / 4 PASS** |
| **Encrypted PDF Support Tests** | `bun run test` (`tests/encryptedPdf.test.ts` — 2 tests) | Real RC4 cryptographic PDF detection, wrong-password error & retry, browser-side PDF.js unlock, exact page count (`3`), `CEIL(pages/2)` Duplex quote (`500` paise), decrypted-only bytes (`0 /Encrypt`), encrypted temp buffer wipe, zero password trace in HTTPS/logs/storage | **2 / 2 PASS** |
| **Phase 03 Regression Suites** | `bun run test` (`tests/env.test.ts`, `firebase.test.ts`, `hostingConfig.test.ts`, `monitoring.test.ts`, `routeConfig.test.ts`, `spatialCapabilities.test.ts` — 18 tests) | Frontend env validation, Firebase Auth client initialization, Firebase Hosting config (`scan2print-ac`), Sentry PII/password scrubbing, route config, WebGL boundary safety | **18 / 18 PASS** |
| **Browser UI Verification (`/quick-print`)** | Headless Chromium (`playwright-cli` on `http://localhost:3000/quick-print`) | Encrypted PDF upload -> password prompt -> wrong password alert -> correct password unlock -> `<canvas>` page preview & pagination (`Page 2 / 3`) with zero second prompt, `Unencrypted` transfer state, `localStorage`/`sessionStorage` empty, zero console errors | **PASS (Chromium verified)** |
| **Edge `_shared` Strict Typecheck** | `npx tsc --ignoreConfig --noEmit --strict --target ES2022 --module ESNext --moduleResolution bundler --allowImportingTsExtensions --skipLibCheck supabase/functions/_shared/*.ts` | Type-safety across `types.ts`, `pricing.ts`, `validation.ts`, `routing.ts`, `lifecycle.ts`, `security.ts`, `handlers.ts` | **PASS (0 errors)** |
| **Formatting, Lint, Typecheck & Build** | `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run build` | Prettier formatting, ESLint, frontend TS 7 typecheck, Vite production build | **PASS (32 / 32 total tests PASS)** |

---

## 2. Explicit Scope Distinction: Local vs Remote Supabase Verification

Because Supabase CLI (`supabase`), Deno runtime (`deno`), `psql`, and remote Supabase secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`) are not provisioned inside the local build container:

- **Locally Implemented & Tested:** SQL migrations (`0001`–`0005`), RLS policies, private Storage definitions, pure shared TypeScript modules, HTTP Edge Function handlers, Deno adapter code, browser encrypted PDF processor (`pdfProcessor.ts` + `EncryptedPdfUnlockWorkspace.tsx`), and all 32 unit/integration tests + headless Chromium encrypted PDF journey.
- **Remotely Applied & Verified (PENDING):**
  - Live execution of `202612110001`–`202612110004` against a target remote Supabase PostgreSQL database (`supabase db push`).
  - Live Deno runtime execution (`supabase functions serve` / deployed Edge Functions) with real Supabase Storage signed URLs and live Cloudflare Turnstile `siteverify`.
  - Live `psql` / SQL execution tests directly against remote PostgreSQL `anon` vs `service_role` JWT contexts.
