# AC Scan2Print — Phase 05: Testing & Verification Matrix

**Document ID:** `P5-TEST-03`  
**Phase:** `PHASE 05 — Authentication and Authorization`

---

## 1. Automated Unit & Contract Test Suites (`bun run test`)

### 1.1 Schema & Migration Tests (`/tests/databaseSchema.test.ts`)
- Verifies all migrations `0001` through `0006` exist in `supabase/migrations/`.
- Verifies migration `0006` adds `tokens_valid_after TIMESTAMPTZ` to `public.admin_identities`.
- Verifies both `record_admin_login_tx` and `revoke_admin_tokens_tx` declare `SECURITY DEFINER`, `SET search_path = ''`, `pg_catalog.date_trunc('second', ...)`, conditional interactive-only `last_login_at` + `ADMIN_LOGIN` logic, and `REVOKE ALL ... FROM PUBLIC, anon, authenticated` / `GRANT EXECUTE ... TO service_role`.
- Preserves existing `FORCE ROW LEVEL SECURITY`, `ux_single_active_super_admin`, and Phase 04 RLS invariants.

### 1.2 Backend Auth, Boundary & Atomicity Tests (`/tests/edgeFunctions.test.ts`)
- **JWT Signature & Allowlist Enforcement:** Rejects missing Bearer tokens (`401`), bad RS256 signatures (`401`), expired `exp` (`401`), unverified email (`403` + `ADMIN_ACCESS_DENIED`), wrong/arbitrary Firebase UID (`403` + `ADMIN_ACCESS_DENIED`), and email-only non-UID match (`403`).
- **`auth_time` & 8-Hour (`28,800s`) Boundaries:**
  - Missing or non-integer `auth_time` -> `401` (`MISSING_AUTH_TIME` / `INVALID_AUTH_TIME`).
  - Future `auth_time` (`nowSeconds + 1`) -> `401 AUTH_TIME_IN_FUTURE`.
  - Valid boundary (`age = 0s` and `age = 28,800s`) -> `200`.
  - Expired boundary (`age = 28,801s`) -> `401 SESSION_EXPIRED`.
  - ID-token refresh invariance (`iat`/`exp` refreshed to `nowSeconds` while `auth_time` remains `28,801s` old) -> `401 SESSION_EXPIRED`.
- **Whole-Second Watermark Revocation Precision:**
  - Watermark recorded at whole second `S` (including simulated `.950` sub-second DB formatting vs `.000` truncated watermark): tokens with `auth_time === S` are rejected (`401 TOKEN_REVOKED`), whereas fresh tokens with `auth_time === S + 1` succeed (`200`).
- **PostgreSQL RPC Transaction Rollback Atomicity:**
  - Simulates injected database errors during audit insertion inside `record_admin_login_tx` (interactive login), `record_admin_logout`, and `revoke_admin_sessions`: asserts HTTP `500` JSON response and verifies zero partial updates persisted (`last_login_at`, `tokens_valid_after`, and `admin_audit_logs` remain rolled back).
  - Verifies interactive login (`trigger: 'login'`) advances `last_login_at` and appends `ADMIN_LOGIN`, whereas session resume (`trigger: 'resume'`) preserves `last_login_at` and emits zero extra `ADMIN_LOGIN` audit logs.

### 1.3 Frontend Auth, Rollover & Honest Logout Tests (`/tests/adminAuth.test.ts`)
- Tests `evaluateAdminSessionTiming` across `0s`, `28,800s`, `28,801s`, future `auth_time`, and `0`/negative values.
- Tests `computeSameSecondRolloverDelayMs` waiting past `(revokedSec + 1) * 1000` when re-logging inside the same second and returning `0` after rollover.
- Tests `decodeJwtAuthTimeSeconds`, `resolveAdminGuardDecision` (fail-closed for `loading`, `unauthenticated`, `expired`, `revoked`, `forbidden`, `config_error`), and `sanitizeAdminRedirectTarget` (blocks external/non-admin redirects).
- Tests `verifyAdminSessionWithBackend`: verifies immediate local Firebase `signOut()` on `403` and `401 TOKEN_REVOKED`, fail-closed `config_error` when Supabase config or network fails, and `authorized` on valid `28,800s` response.
- Tests `executeAdminLogout` and `executeLocalOnlyAdminSignOut`: verifies network errors and `500` server rollbacks keep local session alive (`SERVER_REVOCATION_FAILED`) without reporting server revocation, while confirmed `200 { loggedOut: true }` signs out locally and returns `tokensValidAfterEpochSec`.
- Static safety scan asserting zero occurrences of `sendPasswordResetEmail`, `createUserWithEmailAndPassword`, or `forgot password` across Phase 05 auth files.

---

## 2. Static Checks & Production Build Commands Verified Locally

| Check | Command | Outcome |
|---|---|---|
| Code Formatting | `bun run format && bun run format:check` | **Pass** |
| Automated Test Suite | `bun run test` | **41/41 tests Pass** |
| ESLint + App TypeScript | `bun run lint` (`eslint . && tsc --noEmit`) | **0 errors, 0 warnings** |
| Edge `_shared` Strict TypeScript | `npx tsc --ignoreConfig --allowImportingTsExtensions --noEmit --target esnext --module esnext --moduleResolution bundler --strict supabase/functions/_shared/types.ts ... handlers.ts` | **0 errors** |
| Production Bundle | `bun run build` (`vite build`) | **Pass** |
| Applet Compile & Lint | `compile_applet` + `lint_applet` | **Pass** |

---

## 3. Headless Chromium Verification (`playwright-cli`)

Executed against the freshly compiled dev server (`http://localhost:3000`):
1. **Unauthenticated `/admin` Guard Check (`1440×900`):** Visiting `/admin` displays transient `Verifying Super Admin session…` status (`role="status"`), redirects to `/admin/login`, mounts zero `<aside>` admin navigation elements (`sidebarCount: 0`), mounts zero WebGL canvases (`canvasCount: 0`), and produces zero console errors/warnings.
2. **Unauthenticated `/admin/orders` Guard Check (`1440×900`):** Visiting `/admin/orders` immediately redirects to `/admin/login` with zero AdminShell DOM (`sidebarCount: 0`).
3. **Interactive `/admin/login` UI Checks:**
   - Verified `Super Admin Sign In` heading, `Authorized Super Admin access only. Staff accounts are disabled.` notice, labeled `Email Address` and `Password` fields, `Sign In` CTA, 8-hour session footer notice, and zero `Forgot Password` text or links (`bodyTextHasForgot: false`).
   - Verified Show/Hide Password toggle switches `input[name="password"].type` between `"password"` and `"text"` with accessible `aria-label` and `aria-pressed` updates.
   - Verified invalid email submission renders accessible `role="alert"` feedback (`Enter a valid Super Admin email address.`).
4. **Responsive Mobile Check (`390×844`):** Verified zero horizontal overflow (`scrollWidth: 390 === innerWidth: 390`), clean vertical stacking, zero clipped text, and zero console errors.
