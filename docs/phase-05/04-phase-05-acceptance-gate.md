# AC Scan2Print — Phase 05: Acceptance Gate Report

**Document ID:** `P5-GATE-04`  
**Phase:** `PHASE 05 — Authentication and Authorization`  
**Gate Verdict:** **LOCAL ACCEPTANCE PASSED — PRODUCTION DEPLOYMENT & LIVE AUTH SMOKE TEST DEFERRED FOR OWNER APPROVAL**

---

## 1. Measurable Acceptance Criteria Evaluation

| # | Scope Gate Criterion (`P5-SCOPE-00` §9) | Local Verification Status | Evidence |
|---|---|---|---|
| **1** | Unauthenticated, expired (`> 28,800s`), revoked, or non-Super-Admin access to `/admin` or any `/admin/*` route never renders `AdminShell` and routes to `/admin/login`. | **PASS** | `AdminAuthGuard.tsx`, `tests/adminAuth.test.ts`, Chromium `/admin` & `/admin/orders` redirect checks (`sidebarCount: 0`). |
| **2** | `/admin/login` renders Email, Password, `44×44px` Show/Hide Password toggle, and `Sign In` button inside Material C glass styling with **zero** Forgot Password or user signup controls. | **PASS** | `AdminLoginPage.tsx`, static scan in `tests/adminAuth.test.ts`, desktop (`1440×900`) & mobile (`390×844`) Chromium inspections. |
| **3** | `verifyFirebaseAdminJwt` accepts `28,800s`, rejects `28,801s`, rejects future `auth_time`, rejects refreshed tokens older than `28,800s`, and rejects `auth_time <= floor(tokens_valid_after)` (`TOKEN_REVOKED`). | **PASS** | `security.ts` + boundary unit tests in `tests/edgeFunctions.test.ts` & `tests/adminAuth.test.ts`. |
| **4** | `verify_admin_session` (`login`), `record_admin_logout`, and `revoke_admin_sessions` execute atomically in PostgreSQL transactions (`record_admin_login_tx`, `revoke_admin_tokens_tx`, `SET search_path = ''`, `service_role`-only, `last_login_at` updated only on interactive login). | **PASS** | `supabase/migrations/202612110006_phase05_admin_auth_session_hardening.sql`, `tests/databaseSchema.test.ts`, rollback atomicity tests in `tests/edgeFunctions.test.ts`. |
| **5** | Clicking `Sign Out` invokes `record_admin_logout`; on failure, UI never reports server revocation succeeded and distinguishes `Retry Server Sign Out` vs `Sign Out Locally Only`; on `200`, signs out locally and invalidates prior tokens. | **PASS** | `adminAuthLogic.ts`, `adminAuth.tsx`, `AdminShell.tsx`, failure & confirmed sign-out tests in `tests/adminAuth.test.ts`. |
| **6** | Formatting, TypeScript, ESLint, Edge `_shared` strict `tsc`, automated tests (`41/41`), production `vite build`, and Chromium browser verification pass with zero console errors or Phases 01–04 regressions. | **PASS** | All local verification commands passed after the final edits. |

---

## 2. Production Readiness Preconditions (Remaining Manual Steps)

Production resources (`kzbhlnwjbaasiplkkorf`, `aman-computer-scan2print`, `https://scan2print-ac.web.app`, and GitHub `ac-scan2print`) were intentionally left untouched. Once approved for deployment:
1. Push migration `0006` and redeploy `admin-operations` Edge Function to Supabase project `kzbhlnwjbaasiplkkorf`.
2. Ensure Firebase Email/Password sign-in is enabled and the verified Super Admin UID is seeded in `public.admin_identities`.
3. Deploy the built frontend to Firebase Hosting (`scan2print-ac.web.app`) and run an end-to-end live sign-in / sign-out / `403` smoke verification with real Super Admin credentials.
