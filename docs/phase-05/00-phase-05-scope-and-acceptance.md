# AC Scan2Print — Phase 05: Scope Lock & Acceptance Criteria

**Document ID:** `P5-SCOPE-00`  
**Official Phase Title:** `PHASE 05 — Authentication and Authorization`  
**Status:** **APPROVED & LOCALLY IMPLEMENTED — PENDING DEPLOYMENT APPROVAL**  
**Authoritative References:**
- Architecture MD §0, §0.1, §3.3, §5.1, §14, §15 (`PHASE 05 — Authentication and Authorization`), §19, §20.4
- UI/UX MD §9, §11
- Phase 01 `01-prd-and-scope-lock.md`, `07-acceptance-criteria.md`
- Phase 02 `02-responsive-layout-specification.md` (§4.1–§4.2), `04-admin-interface-specification.md` (§3.0), `08-accessibility-checklist.md`
- Phase 03 `04-application-shell.md`, `11-firebase-hosting-migration.md`
- Phase 04 `02-database-schema.md`, `03-rls-security-policies.md`, `05-edge-functions.md`, `14-security-findings-and-remediation.md`
- Target Project Identifiers: Repository `ac-scan2print` | Production URL `https://scan2print-ac.web.app` | Firebase `aman-computer-scan2print` | Supabase `kzbhlnwjbaasiplkkorf`

---

## 1. Objectives

Secure the AC Scan2Print Admin Portal (`/admin` and all 11 `/admin/*` routes) and privileged backend APIs (`admin-operations`) strictly for **one single Super Admin account**:
1. Authenticate the Super Admin on the client using **Firebase Authentication (Email/Password)** without opening public registration or Forgot Password flows.
2. Verify Firebase RS256 ID tokens on the **server** (`admin-operations` Edge Function) against the single active `public.admin_identities` record (`firebase_uid === claims.sub` and `email_verified === true`).
3. Enforce a **fixed 8-hour (`28,800` seconds) maximum session duration** server-side using the JWT `auth_time` claim, matched with deterministic client-side expiry handling and proactive re-authentication prompts.
4. Enforce **server-side token revocation** using a database-backed `tokens_valid_after` watermark in `public.admin_identities` validated against `auth_time`.
5. Protect all `/admin` and `/admin/*` UI routes behind an authorization guard that withholds admin shells until server verification succeeds, and automatically logs login, logout, session revocation, and denied access attempts in `admin_audit_logs`.

---

## 2. Approved Phase 05 Product & Security Decisions

| Decision | Locked Rule |
|---|---|
| **1. Forgot Password** | **DISABLED / HIDDEN.** Do not render a `Forgot Password` link or call `sendPasswordResetEmail` on `/admin/login`. Credential recovery for the single Super Admin is managed strictly out-of-band by the shop owner inside Firebase Console. |
| **2. Revoked Token Checking** | **Database-backed integer-second `tokens_valid_after` revocation watermark + strict `auth_time` validation.** `tokens_valid_after` is stored truncated to whole seconds (`date_trunc('second', NOW())`), and `verifyFirebaseAdminJwt` accepts only `claims.auth_time > watermarkSec` (rejecting any `claims.auth_time <= watermarkSec` with `401 TOKEN_REVOKED`). Combined with client next-second rollover after an in-tab logout, zero old tokens can survive same-second logout while fresh interactive logins after logout avoid sub-second false rejections. |
| **3. Session Duration** | **Fixed 8-hour maximum (`28,800` seconds)** enforced server-side via JWT `auth_time` (`0 <= nowSeconds - claims.auth_time <= 28800`): `28,800s` is **valid**, `28,801s` is **expired**, **future `auth_time` (`nowSeconds - claims.auth_time < 0`) is rejected**, and standard Firebase ID-token refresh (`iat`/`exp` renewal) **never resets `auth_time` or extends the 8-hour session**. Client mirrors this expiry boundary cleanly. **No `shop_settings` columns or UI toggles** are added. |

---

## 3. In-Scope vs. Explicitly Out-of-Scope Work

### 3.1 In Scope (Phase 05 Only)
- **Database Migration `0006`:** Add `tokens_valid_after TIMESTAMPTZ` to `public.admin_identities` plus atomic `SECURITY DEFINER` RPCs (`record_admin_login_tx`, `revoke_admin_tokens_tx`, executable by `service_role` only) guaranteeing transactional commit/rollback of auth identity state updates and `admin_audit_logs` inserts.
- **Backend Auth & Audit Hardening (`/supabase/functions/_shared/`):**
  - Extend `AdminIdentityRecord` and `SupabaseBackendPort` with atomic login & revocation transaction methods (`recordAdminLoginTx`, `revokeAdminTokensTx`).
  - Harden `verifyFirebaseAdminJwt` to require finite integer `claims.auth_time`, reject future `auth_time` (`claims.auth_time > nowSeconds`), enforce the exact 8-hour boundary (`28,800s` valid, `28,801s` expired), and reject `claims.auth_time <= Math.floor(tokens_valid_after_ms / 1000)` (`401 TOKEN_REVOKED`).
  - Add `admin-operations` actions: `verify_admin_session`, `record_admin_logout`, and `revoke_admin_sessions`, each backed by single-transaction state + `admin_audit_logs` persistence, plus `ADMIN_ACCESS_DENIED` logging on `403` authorization failures.
- **Frontend Firebase Auth Client (`/src/lib/firebase.ts`, `/src/lib/adminAuth.ts`):**
  - Initialize `firebase/auth` (`getAuth(app)`), email/password login (`signInWithEmailAndPassword` with same-second post-logout rollover guard), `onIdTokenChanged`, token retrieval, client `authTime` 8h expiry tracking, `signOut`, and zero `sendPasswordResetEmail` / signup usage.
  - Verify every authenticated Firebase session against `POST /functions/v1/admin-operations` (`verify_admin_session`); immediately call Firebase `signOut()` if the server responds `401` or `403`.
  - Enforce honest logout failure handling: **never report server-side revocation as successful if `record_admin_logout` fails**; keep explicit retry / local-only sign-out choice clearly distinguished.
- **Super Admin Login Screen (`/admin/login`):**
  - Material C Deep Smoked Glass login card matching Phase 02 §3.0 & §4.1: `Email` input, `Password` input, `44×44px` `Show / Hide Password` toggle, `Sign In` submit button with loading state, accessible inline errors (`401`, `403 — Access restricted to authorized Super Admin`, expired/revoked session notice, missing backend config state), **zero Forgot Password UI**, and *"Authorized Super Admin access only. Staff accounts are disabled."* notice.
- **Protected Admin Routes & Topbar Sign-Out (`AdminAuthGuard`, `AdminShell`):**
  - Wrap `/admin` and all 11 `/admin/*` routes in `<AdminAuthGuard>` so unauthenticated, loading, expired, or unauthorized states never mount admin route content and cleanly redirect to `/admin/login`.
  - Add verified Super Admin session badge, remaining session indicator/expiry handling, and safe two-phase `Sign Out` flow in `AdminShell` topbar.
- **Tests & Docs:** Automated backend/SQL/frontend boundary & atomicity tests, Chromium browser verification on `/admin/login` & `/admin/*`, and `/docs/phase-05/` reports.

### 3.2 Explicitly Out of Scope
- Operational Admin UIs inside the 11 `/admin/*` routes (`/admin` KPIs, `/admin/orders`, `/admin/customers`, `/admin/files`, `/admin/printers`, `/admin/print-system`, `/admin/pricing`, `/admin/qr-codes`, `/admin/reports`, `/admin/notifications`, `/admin/settings`), which remain protected shell views for Phases 09–14 per `src/routes/routeConfig.ts`.
- Public marketing pages (`/`, `/features`, `/how-it-works`, `/pricing`, `/demo`, `/about`, `/support`, `/contact`) — Phase 06.
- Customer portal workflow UI beyond existing Phase 03/04 `/quick-print` — Phase 07/14.
- Any Staff role, multi-admin accounts, customer registration, UPI/cash/payment UI, ClamAV antivirus, or `shop_settings` session configuration columns.
- Production deployment (`supabase db push`, `supabase functions deploy`, `firebase deploy`, or git push) without separate explicit approval after verification.

---

## 4. Dependencies & Environment Prerequisites

1. **Completed Foundations:** Phases 01–04 complete (`0001`–`0005` schema, `admin_identities`, `admin_audit_logs`, RS256 JWKS verification, `VITE_FIREBASE_*` keys configured in `.env.local`, Material C glass design system, and `ADMIN_ROUTES` / `ADMIN_AUTH_ROUTE` registered).
2. **Client Supabase Config for Live Auth Verification:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public anon key only) must point to `kzbhlnwjbaasiplkkorf` when testing against live `admin-operations`. Client must gracefully surface an explicit configuration error on `/admin/login` if `VITE_SUPABASE_URL` or `VITE_FIREBASE_*` is absent rather than failing open or bypassing server verification.
3. **Production Runtime Prerequisites (Owner Console — Required Before Live Production Login Testing):**
   - Email/Password sign-in provider enabled in Firebase project `aman-computer-scan2print`.
   - Single Super Admin Firebase user created with `email_verified = true` and matching row inserted in `public.admin_identities` (`firebase_uid`, `email`, `is_super_admin = TRUE`, `is_active = TRUE`).
   - Migration `0006` and updated `admin-operations` Edge Function deployed to `kzbhlnwjbaasiplkkorf` **only after explicit owner deployment approval**.

---

## 5. Planned File & Module Changes

| Layer | File Path | Planned Change |
|---|---|---|
| **SQL Migration** | `/supabase/migrations/202612110006_phase05_admin_auth_session_hardening.sql` | Add `tokens_valid_after TIMESTAMPTZ` column to `public.admin_identities` plus atomic RPCs `record_admin_login_tx` and `revoke_admin_tokens_tx` (`service_role` execute only). |
| **Backend Types** | `/supabase/functions/_shared/types.ts` | Add `tokens_valid_after?: string \| null` on `AdminIdentityRecord`; add `ADMIN_MAX_SESSION_SECONDS = 28_800` & `AdminSessionDTO`. |
| **Backend Security** | `/supabase/functions/_shared/security.ts` | Enforce integer `claims.auth_time`, reject `auth_time > nowSeconds`, reject `nowSeconds - auth_time > 28_800` (`28,800s` valid, `28,801s` expired), and reject `auth_time <= Math.floor(Date.parse(tokens_valid_after) / 1000)` (`TOKEN_REVOKED`). |
| **Backend Handlers & Adapter** | `/supabase/functions/_shared/handlers.ts`<br>`/supabase/functions/_shared/supabaseAdapter.ts` | Add `BackendPort.recordAdminLoginTx` & `revokeAdminTokensTx`; implement atomic `verify_admin_session`, `record_admin_logout`, and `revoke_admin_sessions`; log denied `ADMIN_ACCESS_DENIED` attempts (`403`). |
| **Frontend Auth** | `/src/lib/firebase.ts`<br>`/src/lib/adminAuth.ts` | Add Firebase Auth email/password sign-in (with same-second post-logout rollover wait), `onIdTokenChanged`, `signOut`, fail-closed `verify_admin_session` check, 8h `auth_time` client expiry tracking, and fail-safe `Sign Out` error handling that never falsely claims server revocation. |
| **Frontend UI & Routing** | `/src/pages/AdminLoginPage.tsx`<br>`/src/components/admin/AdminAuthGuard.tsx`<br>`/src/layouts/AdminShell.tsx`<br>`/src/App.tsx`<br>`/src/pages/ShellPlaceholderPage.tsx` | Implement accessible `/admin/login` (zero Forgot Password), `AdminAuthGuard` protecting `/admin` + `/admin/*`, `Sign Out` confirmation/retry banner in `AdminShell` topbar on network/API failure, and route wiring in `App.tsx`. |
| **Tests** | `/tests/databaseSchema.test.ts`<br>`/tests/edgeFunctions.test.ts`<br>`/tests/adminAuth.test.ts` | Boundary tests (`-1s`, `0s`, `28800s`, `28801s`, ID-token refresh preserving `auth_time`, same-second logout/re-auth, fractional-second DB timestamp safety), DB rollback atomicity tests, and logout API failure UI/controller tests. |
| **Documentation** | `/docs/phase-05/*` | Scope lock (`00`) + implementation report, architecture decisions, security limitation analysis, test results, and Phase 05 closure gate report. |

---

## 6. Database & API Contracts

### 6.1 Database Schema & Atomic RPCs (`0006`)
```sql
ALTER TABLE public.admin_identities
  ADD COLUMN IF NOT EXISTS tokens_valid_after TIMESTAMPTZ;
```
- `record_admin_login_tx(p_admin_id UUID, p_record_audit BOOLEAN, p_note TEXT DEFAULT NULL)`:
  - Executes inside **one atomic PL/pgSQL transaction**: updates `public.admin_identities.last_login_at = NOW(), updated_at = NOW()` for the active Super Admin and, when `p_record_audit = TRUE` (explicit interactive login), inserts `action = 'ADMIN_LOGIN'` into `public.admin_audit_logs`. If either statement fails (or the row is not found/active), PostgreSQL rolls back the entire transaction.
- `revoke_admin_tokens_tx(p_admin_id UUID, p_action TEXT, p_reason TEXT DEFAULT NULL)`:
  - Enforces `p_action IN ('ADMIN_LOGOUT', 'REVOKE_ADMIN_SESSIONS')`.
  - Sets `v_watermark := date_trunc('second', NOW())` (strict whole-second `.000` precision matching Firebase `auth_time`).
  - Inside **one atomic PL/pgSQL transaction**, updates `public.admin_identities SET tokens_valid_after = v_watermark, updated_at = NOW()` and inserts `p_action` + before/after watermark state into `public.admin_audit_logs`. Failure in either operation rolls back both changes.
- Both RPCs apply `REVOKE ALL FROM PUBLIC, anon, authenticated` and `GRANT EXECUTE ... TO service_role`. `FORCE ROW LEVEL SECURITY` on all tables remains unchanged.

### 6.2 `POST /functions/v1/admin-operations` Auth Extensions
All operations require `Authorization: Bearer <firebase_id_token>` verified by `verifyFirebaseAdminJwt`:

1. **`operation: "verify_admin_session"`** *(optional `payload: { trigger?: 'login' | 'resume' }`)*
   - Calls `recordAdminLoginTx` atomically (`recordAudit = (trigger === 'login')`) so `last_login_at` update and `ADMIN_LOGIN` audit insert succeed or roll back together.
   - **Success (`200`):**
     ```json
     {
       "session": {
         "adminId": "uuid",
         "email": "verified-super-admin-email",
         "displayName": "Aman Computer Admin",
         "authTimeSeconds": 1797026400,
         "sessionExpiresAt": "2026-12-11T22:00:00.000Z",
         "lastLoginAt": "2026-12-11T14:00:00.000Z"
       }
     }
     ```
2. **`operation: "record_admin_logout"`**
   - Calls `revokeAdminTokensTx(adminId, 'ADMIN_LOGOUT', ...)` atomically (`tokens_valid_after = date_trunc('second', NOW())` + `ADMIN_LOGOUT` audit row; rolls back both if either fails).
   - Returns `200 { loggedOut: true, tokensValidAfter, tokensValidAfterEpochSec }`.
3. **`operation: "revoke_admin_sessions"`**
   - Calls `revokeAdminTokensTx(adminId, 'REVOKE_ADMIN_SESSIONS', ...)` atomically (`tokens_valid_after = date_trunc('second', NOW())` + `REVOKE_ADMIN_SESSIONS` audit row; rolls back both if either fails).
   - Returns `200 { revoked: true, tokensValidAfter, tokensValidAfterEpochSec }`.

**Deterministic Error & Boundary Contract:**
- `401 UNAUTHORIZED`:
  - `MISSING_AUTH_TIME` / `INVALID_AUTH_TIME`: `claims.auth_time` missing or not a finite integer.
  - `AUTH_TIME_IN_FUTURE`: `claims.auth_time > nowSeconds` (future `auth_time` strictly rejected).
  - `SESSION_EXPIRED`: `nowSeconds - claims.auth_time >= 28801` (`28,800s` is valid; `28,801s` is rejected). Standard Firebase ID-token refreshes do not alter `auth_time` and cannot extend the 8-hour session.
  - `TOKEN_REVOKED`: `claims.auth_time <= Math.floor(Date.parse(tokens_valid_after) / 1000)`.
  - `TOKEN_EXPIRED`, wrong `aud`/`iss`, missing/invalid JWKS signature, or missing Bearer header.
- `403 FORBIDDEN_NOT_SUPER_ADMIN`: `email_verified !== true`, inactive admin row, or non-matching `firebase_uid` — appends `ADMIN_ACCESS_DENIED` audit log with verified non-secret `sub` and reason.

---

## 7. Security Considerations & Revocation Limitation

1. **Fail-Closed Authorization:** Firebase Client Authentication alone NEVER grants `/admin` access. `AdminAuthGuard` and every privileged API call enforce server verification of RS256 signature, `email_verified === true`, `is_active === true`, `is_super_admin === true`, strict UID match (`firebase_uid === claims.sub`), `0 <= nowSeconds - auth_time <= 28800`, and `auth_time > Math.floor(Date.parse(tokens_valid_after) / 1000)`.
2. **Token Revocation Precision (`auth_time` vs `TIMESTAMPTZ`):**
   - **Why Naive Fractional Comparison Fails:** Firebase `auth_time` only records whole integer seconds (`floor(epoch_ms / 1000)`), whereas PostgreSQL `TIMESTAMPTZ` stores microseconds.
     - Comparing `auth_time < floor(tokens_valid_after)` allows a token minted at `S.100` (`auth_time = S`) to **survive** a logout at `S.600`!
     - Conversely, comparing `auth_time_ms < tokens_valid_after_ms` against a fractional `S.400` watermark causes a legitimate fresh interactive login at `S.700` (`auth_time = S.000`) or an un-truncated timestamp comparison to suffer subtle sub-second rejections or `.000` boundary mismatches (`ceil(S.000) = S`).
   - **Deterministic Solution:** Store `tokens_valid_after` truncated to whole seconds in SQL (`date_trunc('second', NOW())`) and require strict integer inequality **`claims.auth_time > watermarkSec`** (equivalently reject whenever **`claims.auth_time <= watermarkSec`**).
   - **Same-Second Logout / Re-Authentication & Future `auth_time` Behavior:**
     - Any pre-logout token issued in second `S` has `auth_time === S <= S` and is **guaranteed rejected** (`0` chance of an old token surviving logout).
     - Following an in-tab `Sign Out` or revocation at second `S`, the frontend records `lastRevokedEpochSec = S` and waits across the `< 1000ms` second rollover (`Date.now() >= (S + 1) * 1000`) before invoking interactive `signInWithEmailAndPassword`, ensuring the fresh Firebase login receives `auth_time >= S + 1 > watermarkSec`.
     - If an external/parallel interactive login ever occurs inside the exact same second `S` as logout (`auth_time === S`), the server deterministically fails closed (`401 TOKEN_REVOKED`) so security never weakens.
     - Any token carrying a future `auth_time` (`claims.auth_time > nowSeconds`) is **always rejected** (`401 AUTH_TIME_IN_FUTURE`).
3. **Database Atomicity & Honest Frontend Logout Behavior:**
   - All three state-plus-audit transitions (`verify_admin_session` login, `record_admin_logout`, `revoke_admin_sessions`) run inside single PostgreSQL transactions (`0006` RPCs). If either statement fails, both changes roll back cleanly.
   - **Frontend Logout Failure Behavior:** When the Super Admin triggers `Sign Out`, the client calls `record_admin_logout` **before** calling Firebase `signOut`. Only upon HTTP `200 { loggedOut: true }` does the client confirm server-side revocation + sign out locally. If `record_admin_logout` fails (network error, timeout, 5xx/DB rollback), the client **never reports server-side revocation as successful**, alerts the Super Admin (`role="alert"`), and offers `Retry Server Sign Out` vs an explicit `Sign Out Locally Only` fallback warning that the server session was not revoked. (If the server returns `401`/`403` indicating the token is already expired/revoked, the client signs out locally cleanly with an expired/already-revoked notice rather than claiming a fresh commit.)
4. **Fixed 8-Hour Session & Refresh Token Invariance:**
   - Session validity window is `[0, 28_800]` seconds elapsed since `auth_time`: `28,800s` is valid, `28,801s` is expired.
   - Standard Firebase ID-token auto-refresh (~hourly) issues a new `iat` and `exp` while preserving the original interactive login `auth_time`, so neither client nor server allows a refreshed token to outlive `auth_time + 28,800s`.
5. **Non-Admin Isolation & Zero Secret Leakage:** Arbitrary Firebase accounts failing server allowlist checks (`403`) trigger `ADMIN_ACCESS_DENIED` auditing (UID + reason only), immediate client `signOut()`, and inline `403` error UI. Passwords/tokens are never logged or stored in DB, Sentry, URLs, `localStorage`, or `sessionStorage`.
6. **Revocation Mechanism Limitation (Explicit Architectural Record):**
   - Because Edge Functions verify tokens statelessly via Google JWKS without storing GCP service-account credentials or calling Firebase Admin SDK `verifyIdToken(token, true)` / `accounts:lookup`, **Firebase Console–initiated password resets or Admin SDK `revokeRefreshTokens(uid)` calls outside AC Scan2Print** only stop Firebase refresh-token issuance once the current ID token's <= 1-hour `exp` expires—unless `tokens_valid_after` is also updated via `record_admin_logout` or `revoke_admin_sessions` inside AC Scan2Print.
   - Within AC Scan2Print, `record_admin_logout` and `revoke_admin_sessions` immediately advance `tokens_valid_after` in PostgreSQL, blocking same-window token replay.
7. **WebGL & `noindex` Enforcement:** `/admin/login` and `/admin/*` never initialize Three.js / WebGL (`LazySpatialStage`), and `firebase.json` preserves `X-Robots-Tag: noindex, nofollow`.

---

## 8. Test Strategy

| Test Category | Verification Scope |
|---|---|
| **Schema Tests (`tests/databaseSchema.test.ts`)** | Verify migration `0006` adds `tokens_valid_after`, defines atomic `record_admin_login_tx` & `revoke_admin_tokens_tx` with `date_trunc('second', NOW())` and `service_role`-only grants, preserves `ux_single_active_super_admin`, and maintains `FORCE ROW LEVEL SECURITY`. |
| **Backend Boundary & Atomicity Tests (`tests/edgeFunctions.test.ts`)** | Test missing Bearer (`401`), bad signature (`401`), expired `exp` (`401`), missing/non-integer `auth_time` (`401`), **future `auth_time`** (`nowSeconds + 1` -> `401`), **exact 8h session boundary** (`age = 0s` -> `200`, `age = 28,800s` -> `200`, `age = 28,801s` -> `401`), **ID-token refresh invariance** (`iat`/`exp` updated to `nowSeconds`, `auth_time` at `28,801s` ago -> `401`), **same-second revocation precision** (`tokens_valid_after` at `S` with fractional DB timestamp `S.950` vs clean `S.000`: old token `auth_time === S` rejected `401 TOKEN_REVOKED`, fresh `auth_time === S + 1` accepted `200`), **atomic rollback tests** simulating DB failure during `verify_admin_session` (`login`), `record_admin_logout`, and `revoke_admin_sessions` proving both state update and audit insertion roll back cleanly, plus `email_verified: false` (`403`), arbitrary UID (`403` + `ADMIN_ACCESS_DENIED`), and email-only/wrong-UID (`403`). |
| **Frontend Auth, Rollover & Logout Failure Tests (`tests/adminAuth.test.ts`)** | Test fail-closed guard states (`loading` / `unauthenticated` / `expired` / `forbidden` / `authorized`), client `28,800s` vs `28,801s` & future `authTime` evaluation, same-second post-logout interactive login rollover wait, immediate client `signOut` on server `403`, **failed `record_admin_logout` API request verifying UI/state never claims server revocation succeeded** and exposes retry vs local-only fallback, and absence of `Forgot Password`. |
| **Static Quality & Build** | `bun run typecheck`, `bun run lint` (`eslint . && tsc --noEmit`), `bun run format:check`, Edge `_shared` strict `tsc`, `bun run test`, and `bun run build`. |
| **Headless Browser Verification (`playwright-cli`)** | Verify unauthenticated visits to `/admin` and `/admin/orders` redirect cleanly to `/admin/login` with zero Admin DOM exposure; inspect `/admin/login` across desktop (`1440×900`) and mobile (`390×844`) for zero horizontal overflow, accessible labels, Show/Hide password toggle, disabled Forgot Password absence, error alert semantics, zero WebGL initialization, and zero console/page errors. |

---

## 9. Measurable Acceptance Criteria

1. Accessing `/admin` or any of the 11 `/admin/*` routes while unauthenticated, expired (`> 28,800s`), revoked, or signed in as a non-Super-Admin Firebase user never renders `AdminShell` or module content and cleanly routes to `/admin/login`.
2. `/admin/login` renders Email, Password, `44×44px` Show/Hide Password toggle, and `Sign In` button inside Material C glass styling with **zero** `Forgot Password` link or user signup option.
3. Server `verifyFirebaseAdminJwt` accepts `nowSeconds - auth_time = 28,800` as **valid**, rejects `28,801` as **expired**, rejects future `auth_time` (`auth_time > nowSeconds`), rejects refreshed ID tokens whose `auth_time` exceeds `28,800s`, and rejects `auth_time <= Math.floor(Date.parse(tokens_valid_after) / 1000)` (`TOKEN_REVOKED`) so zero same-second tokens survive logout.
4. `verify_admin_session` (`login`), `record_admin_logout`, and `revoke_admin_sessions` execute atomically in PostgreSQL transactions—if either the `admin_identities` update or `admin_audit_logs` insert fails, both changes roll back cleanly.
5. Clicking `Sign Out` calls `record_admin_logout`; if that API call fails, the frontend never claims server-side revocation succeeded and displays retry / explicit local-only sign-out controls; on `200`, it clears local Firebase Auth and blocks replay of prior tokens.
6. All TypeScript, ESLint, Prettier, Edge strict typecheck, automated boundary/atomicity/UI tests, production `vite build`, and Chromium browser verification checks pass with zero console errors or regressions to Phases 01–04.

---

## 10. Rollback Considerations

1. **Frontend Rollback:** Reverting `/src/pages/AdminLoginPage.tsx`, `/src/components/admin/AdminAuthGuard.tsx`, `/src/lib/adminAuth.ts`, and `AdminShell` / `App.tsx` / `firebase.ts` changes restores the Phase 03 shell routes cleanly with zero impact on public or `/quick-print` customer routes.
2. **Backend / Edge Function Rollback:** `admin-operations` prior deployment (`v4+`) remains statelessly compatible with `verifyFirebaseAdminJwt`; if reverting `admin-operations` before dropping `tokens_valid_after`, existing queries ignore the nullable column safely.
3. **Database Rollback (Additive Migration `0006`):** `tokens_valid_after TIMESTAMPTZ` is nullable with no destructive alterations to `0001`–`0005`. Rollback requires only dropping that single column (`ALTER TABLE public.admin_identities DROP COLUMN IF EXISTS tokens_valid_after;`) without touching any orders, jobs, documents, or existing admin identities.
