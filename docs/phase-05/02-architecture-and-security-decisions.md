# AC Scan2Print — Phase 05: Architecture & Security Decisions

**Document ID:** `P5-ARCH-02`  
**Phase:** `PHASE 05 — Authentication and Authorization`  
**Authority:** `docs/phase-05/00-phase-05-scope-and-acceptance.md`

---

## 1. Locked Product & Security Rules

1. **Single Super Admin Only (`Staff Disabled`):**
   - No customer registration, staff roles, or Forgot Password flows exist anywhere in the codebase (`sendPasswordResetEmail`, `createUserWithEmailAndPassword`, and `Forgot Password` links are strictly absent and verified by automated static scans).
   - Credential recovery for the shop owner occurs solely out-of-band via Firebase Console.

2. **Fixed 8-Hour (`28,800`-Second) Maximum Session Window:**
   - Evaluated identically on client (`evaluateAdminSessionTiming`) and server (`verifyFirebaseAdminJwt`) using the integer Firebase ID token `auth_time` claim:
     - `auth_time > nowSeconds` (`ageSeconds < 0`) -> **Rejected** (`401 AUTH_TIME_IN_FUTURE`).
     - `0 <= ageSeconds <= 28,800` -> **Valid** (`28,800s` is accepted; `0s` remaining on client).
     - `ageSeconds >= 28,801` -> **Expired** (`401 SESSION_EXPIRED`).
   - Standard Firebase ID-token auto-refresh (~1h `exp` renewal) rotates `iat` and `exp` while preserving the original interactive login `auth_time`. Refreshing a token therefore **cannot** extend an 8-hour session past `auth_time + 28,800`.
   - Zero `shop_settings` columns or configurable duration UI controls were added.

---

## 2. Deterministic Whole-Second Token Revocation Precision

### Problem
Firebase JWT `auth_time` claims have integer-second resolution (`Math.floor(epochMs / 1000)`), whereas PostgreSQL `TIMESTAMPTZ` values store microsecond precision.
- Using `auth_time < floor(tokens_valid_after)` allows a token issued at `S.100` (`auth_time = S`) to survive a logout committed at `S.600`.
- Storing un-truncated microsecond timestamps (`S.600`) introduces rounding ambiguity across ISO string serialization and fresh interactive logins occurring inside second `S`.

### Implemented Design
1. **Whole-Second Truncation in PostgreSQL (`0006`):**
   - `public.revoke_admin_tokens_tx` assigns `v_watermark := pg_catalog.date_trunc('second', pg_catalog.now())` (`.000Z`).
2. **Strict Integer Inequality on Backend (`security.ts`):**
   - Server parses `tokens_valid_after` (`watermarkSec = Math.floor(Date.parse(tokens_valid_after) / 1000)`) and rejects whenever `claims.auth_time <= watermarkSec` (`401 TOKEN_REVOKED`).
   - Any token issued before or during the revocation second `S` (`auth_time <= S`) is guaranteed rejected.
3. **In-Tab Rollover Guard on Frontend (`adminAuthLogic.ts` & `adminAuth.tsx`):**
   - After confirmed `record_admin_logout` (`tokensValidAfterEpochSec = S`), `AdminAuthProvider` waits across the `< 1,000 ms` rollover boundary (`(S + 1) * 1000 + 25 ms`) before executing an interactive `signInWithEmailAndPassword`, ensuring fresh interactive logins land on `auth_time >= S + 1 > S`.
   - External concurrent sign-ins within the same second fail closed (`401 TOKEN_REVOKED`).

---

## 3. Architectural Limitation vs. Firebase Admin SDK Revocation

AC Scan2Print Edge Functions validate Firebase ID tokens statelessly using Google's public Secure Token JWKS (`https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`) rather than embedding GCP service-account private keys to invoke Firebase Admin SDK `verifyIdToken(token, true)` / Identity Toolkit `accounts:lookup`:
- **Consequence:** Revoking refresh tokens exclusively inside Firebase Console (or via an out-of-band Firebase Admin SDK script) stops new ID-token refreshes, **but previously minted Firebase ID tokens remain valid until their <= 1-hour `exp` expires** unless `tokens_valid_after` is also advanced via `record_admin_logout` or `revoke_admin_sessions` in AC Scan2Print.
- **Mitigation:** All interactive sign-outs and session revocations within AC Scan2Print immediately advance `public.admin_identities.tokens_valid_after` in PostgreSQL inside an atomic transaction, blocking same-second and subsequent replay of already-minted ID tokens without waiting up to 1 hour.

---

## 4. Transactional Atomicity & Function Search Path Hardening

- **Atomic RPCs (`0006`):**
  - `record_admin_login_tx` updates `last_login_at` and writes `ADMIN_LOGIN` into `admin_audit_logs` in a single PostgreSQL transaction exclusively when `p_is_interactive_login = TRUE` (`trigger === 'login'`). Routine session resumes (`trigger === 'resume'`) never overwrite `last_login_at` or spam audit logs.
  - `revoke_admin_tokens_tx` updates `tokens_valid_after` and writes `ADMIN_LOGOUT` or `REVOKE_ADMIN_SESSIONS` in a single PostgreSQL transaction. Failure in either operation rolls back both mutations cleanly and returns an HTTP `500` JSON error (`handleAdminOperations`).
- **`SECURITY DEFINER` Hardening:**
  - Both RPCs declare `SET search_path = ''`, qualify every relation, function, and type (`public.*`, `pg_catalog.*`), and apply `REVOKE ALL ... FROM PUBLIC, anon, authenticated` + `GRANT EXECUTE ... TO service_role`.

---

## 5. Honest Frontend Logout & Fail-Closed Guard Behavior

- **Fail-Closed Route Guard (`AdminAuthGuard`):** Unauthenticated, loading, expired, revoked, forbidden (`403`), and missing-config (`config_error`) states never render `AdminShell` or any child `/admin/*` UI. Non-authorized states immediately clear local Firebase state (on `401`/`403`) and redirect to `/admin/login`.
- **Honest Two-Phase Logout (`executeAdminLogout`):**
  1. Calls `POST /functions/v1/admin-operations` (`operation: "record_admin_logout"`) **before** clearing local Firebase Auth.
  2. Only calls local Firebase `signOut()` and displays confirmation on `200 { loggedOut: true }` (or `401`/`403` when the session was already expired/revoked on the server).
  3. On network error, timeout, or `5xx` transaction failure, local session state stays flagged in `server_revocation_failed`, displaying a prominent `role="alert"` banner with **Retry Server Sign Out** and an explicit **Sign Out Locally Only** button warning that server-side revocation was not completed.
