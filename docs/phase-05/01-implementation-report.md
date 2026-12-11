# AC Scan2Print — Phase 05: Implementation Report

**Document ID:** `P5-IMPL-01`  
**Phase:** `PHASE 05 — Authentication and Authorization`  
**Status:** **Implemented Locally (Pending Owner Deployment Approval)**  
**Project Identifiers:** Repository `ac-scan2print` | Hosting `https://scan2print-ac.web.app` | Firebase `aman-computer-scan2print` | Supabase `kzbhlnwjbaasiplkkorf`

---

## 1. Executive Summary

Phase 05 secures `/admin` and all 11 `/admin/*` Admin Portal routes as well as privileged `admin-operations` backend APIs strictly for the single Super Admin account configured in `public.admin_identities` and Firebase Authentication. All database, Edge Function, frontend authentication, route-guard, UI, and automated test deliverables were implemented and verified locally without deploying to Supabase, Firebase Hosting, or pushing to GitHub.

---

## 2. Implemented Deliverables by Layer

### 2.1 Database Migration `0006`
- **File:** `/supabase/migrations/202612110006_phase05_admin_auth_session_hardening.sql`
- Adds nullable `tokens_valid_after TIMESTAMPTZ` column to `public.admin_identities`.
- Creates `public.record_admin_login_tx(p_admin_id UUID, p_is_interactive_login BOOLEAN DEFAULT FALSE, p_note TEXT DEFAULT NULL)`:
  - Uses `SECURITY DEFINER`, `SET search_path = ''`, and fully schema-qualified `public.*` / `pg_catalog.*` references.
  - Locks the single active Super Admin row (`FOR UPDATE`).
  - Only when `p_is_interactive_login = TRUE` (interactive login), atomically sets `last_login_at` / `updated_at` and appends an `ADMIN_LOGIN` row into `public.admin_audit_logs`.
  - When `p_is_interactive_login = FALSE` (session resume / token refresh), returns the verified record without mutating `last_login_at` or emitting duplicate `ADMIN_LOGIN` rows.
- Creates `public.revoke_admin_tokens_tx(p_admin_id UUID, p_action TEXT, p_reason TEXT DEFAULT NULL)`:
  - Uses `SECURITY DEFINER`, `SET search_path = ''`, and fully schema-qualified `public.*` / `pg_catalog.*` references.
  - Restricts `p_action` to `('ADMIN_LOGOUT', 'REVOKE_ADMIN_SESSIONS')`.
  - Sets `v_watermark := pg_catalog.date_trunc('second', pg_catalog.now())` and atomically persists `public.admin_identities.tokens_valid_after` + the corresponding `public.admin_audit_logs` record inside one PostgreSQL transaction.
- Revokes function execution from `PUBLIC`, `anon`, and `authenticated`, granting `EXECUTE` exclusively to `service_role`.

### 2.2 Backend Edge Functions & Port Layer
- **`/supabase/functions/_shared/types.ts`:**
  - Exports `ADMIN_MAX_SESSION_SECONDS = 28_800`, extended `AdminIdentityRecord` (`display_name`, `last_login_at`, `tokens_valid_after`), and `AdminSessionDTO`.
- **`/supabase/functions/_shared/security.ts`:**
  - Hardens `verifyFirebaseAdminJwt` with Google JWKS RS256 signature verification, strict project `aud`/`iss` validation, finite positive integer `claims.auth_time` checks (`MISSING_AUTH_TIME`, `INVALID_AUTH_TIME`), rejection of future `auth_time` (`AUTH_TIME_IN_FUTURE`), fixed 8-hour `28,800s` limit (`SESSION_EXPIRED` at `28,801s`), allowlist + `email_verified === true` check (`FORBIDDEN_NOT_SUPER_ADMIN` carrying `deniedUid`), and whole-second watermark revocation check (`claims.auth_time <= Math.floor(Date.parse(tokens_valid_after) / 1000)` -> `401 TOKEN_REVOKED`).
- **`/supabase/functions/_shared/handlers.ts` & `/supabase/functions/_shared/supabaseAdapter.ts`:**
  - Extends `BackendPort` and `SupabaseBackendPort` with atomic RPC wrappers `recordAdminLoginTx` and `revokeAdminTokensTx`.
  - Logs `ADMIN_ACCESS_DENIED` on `403 FORBIDDEN_NOT_SUPER_ADMIN` denials (best-effort audit append without breaking `403` error delivery).
  - Implements `verify_admin_session` (`trigger?: 'login' | 'resume'`), `record_admin_logout`, and `revoke_admin_sessions` operations inside `handleAdminOperations`, propagating specific `AdminAuthErrorCode` codes and returning CORS-wrapped HTTP `500` JSON on transaction rollback.

### 2.3 Frontend Authentication, Guards, and UI
- **`/src/lib/firebase.ts`:**
  - Adds `getOrInitializeFirebaseApp`, `getFirebaseAuthClient`, `signInSuperAdminWithPassword`, `signOutFirebaseClient`, and `subscribeToFirebaseIdToken` (`firebase/auth`), strictly omitting `sendPasswordResetEmail` and user signup helpers.
- **`/src/lib/adminAuthLogic.ts`:**
  - Pure, unit-testable boundary and workflow engine: `evaluateAdminSessionTiming`, `decodeJwtAuthTimeSeconds`, `computeSameSecondRolloverDelayMs`, `sanitizeAdminRedirectTarget`, `resolveAdminGuardDecision`, `formatRemainingSessionDuration`, `verifyAdminSessionWithBackend`, `executeAdminLogout`, and `executeLocalOnlyAdminSignOut`.
- **`/src/lib/useAdminAuth.ts` & `/src/lib/adminAuth.tsx`:**
  - React context (`AdminAuthProvider` + `useAdminAuth`) managing `onIdTokenChanged`, 1-second session countdown and hard 8-hour auto-expiry, same-second post-logout rollover guard, immediate Firebase local `signOut()` on server `401`/`403`, and honest logout error state (`server_revocation_failed` vs `logged_out_confirmed` vs `logged_out_local_only`).
- **`/src/pages/AdminLoginPage.tsx`:**
  - Material C Deep Smoked Glass (`/admin/login`) with `<h1>Super Admin Sign In</h1>`, explicit Super-Admin-only notice, Email and Password fields with `<label>` bindings, `44×44px` Show/Hide Password button, accessible `role="alert"` inline feedback, 8-hour expiry notice, zero Forgot Password link, and zero WebGL canvas mounting.
- **`/src/components/admin/AdminAuthGuard.tsx`, `/src/layouts/AdminShell.tsx`, `/src/App.tsx`, `/src/pages/ShellPlaceholderPage.tsx`:**
  - Protects `/admin` and all 11 `/admin/*` routes under `<AdminAuthGuard>` (rendering `Verifying Super Admin session…` while `'loading'` and redirecting non-`'authorized'` states to `/admin/login`).
  - Wires `AdminShell` topbar with `Super Admin · <email>`, live tabular-nums session countdown, `Sign Out` button, and a non-deceptive `Retry Server Sign Out` / `Sign Out Locally Only` alert banner if `record_admin_logout` fails.
  - Removes the temporary Phase 03 `/admin` dashboard preview button from placeholder views.

---

## 3. Complete Changed & Created Files Manifest

| Action | File Path |
|---|---|
| Created | `/supabase/migrations/202612110006_phase05_admin_auth_session_hardening.sql` |
| Modified | `/supabase/functions/_shared/types.ts` |
| Modified | `/supabase/functions/_shared/security.ts` |
| Modified | `/supabase/functions/_shared/handlers.ts` |
| Modified | `/supabase/functions/_shared/supabaseAdapter.ts` |
| Modified | `/src/lib/firebase.ts` |
| Created | `/src/lib/adminAuthLogic.ts` |
| Created | `/src/lib/useAdminAuth.ts` |
| Created | `/src/lib/adminAuth.tsx` |
| Created | `/src/pages/AdminLoginPage.tsx` |
| Created | `/src/components/admin/AdminAuthGuard.tsx` |
| Modified | `/src/layouts/AdminShell.tsx` |
| Modified | `/src/App.tsx` |
| Modified | `/src/pages/ShellPlaceholderPage.tsx` |
| Modified | `/tests/databaseSchema.test.ts` |
| Modified | `/tests/edgeFunctions.test.ts` |
| Created | `/tests/adminAuth.test.ts` |
| Updated | `/docs/phase-05/00-phase-05-scope-and-acceptance.md` |
| Created | `/docs/phase-05/01-implementation-report.md` |
| Created | `/docs/phase-05/02-architecture-and-security-decisions.md` |
| Created | `/docs/phase-05/03-testing-and-verification.md` |
| Created | `/docs/phase-05/04-phase-05-acceptance-gate.md` |

---

## 4. Pending Deployment Actions (Intentionally Not Executed)

Per Phase 05 execution constraints, no remote deployments were performed. After separate owner approval and live Firebase Super Admin provisioning:
1. Apply migration `0006` to Supabase project `kzbhlnwjbaasiplkkorf` (`supabase db push`).
2. Redeploy updated `admin-operations` Edge Function (`supabase functions deploy admin-operations`).
3. Ensure Email/Password auth and the single verified Super Admin UID row exist in Firebase Auth & `public.admin_identities`.
4. Build and deploy updated frontend assets to Firebase Hosting (`bun run build && firebase deploy --only hosting`).
5. Push verified changes to `ac-scan2print`.
