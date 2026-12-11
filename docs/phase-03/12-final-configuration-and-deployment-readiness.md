# AC Scan2Print — Phase 03: Final Configuration & Firebase Deployment Readiness Report

**Document ID:** `P3-READY-12`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (`ACTIVE_PHASE = 3`)  
**Verification Categories Explicitly Distinguished:**
- **LOCAL VERIFIED:** Verified inside this container against tracked code, `.env.local`, unit tests, production bundle `dist/`, and local Chromium (`http://localhost:3000`).
- **REMOTE VERIFIED:** GitHub Actions CI/CD execution on `main` / `develop` / PRs — **NOT EXECUTED** (no remote Git remote configured here; external GitHub Secrets/Variables pending owner setup).
- **LIVE PRODUCTION VERIFIED:** Firebase CLI live deployment & verification on `https://scan2print-ac.web.app` — **BLOCKED / NOT EXECUTED** (no authorized Firebase CLI account in runtime and Firebase Hosting API returned HTTP 403 disabled on project `104193338479` during unauthenticated/default ADC check).

---

## 1. Firebase Configuration & SDK Foundation (`LOCAL VERIFIED`)

- **`.firebaserc`:** Updated from `{"projects": {}}` to `{"projects": {"default": "aman-computer-scan2print"}}`.
- **`firebase.json`:** Bound to `"site": "scan2print-ac"`, `"public": "dist"`, `"rewrites": [{"source": "**", "destination": "/index.html"}]`, static cache headers, `X-Robots-Tag: noindex, nofollow` on `/admin/**` and `/order/**`, and strict CSP/security headers.
- **Public Firebase Web App Config (`.env.local`, untracked):** All 7 public client keys (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID=aman-computer-scan2print`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`) are populated in `.env.local` and validated cleanly by `/src/lib/env.ts` (`missingFirebaseFields.length === 0`).
- **Firebase App & Analytics Boundary (`/src/lib/firebase.ts`):**
  - Installed `firebase` runtime dependency cleanly in `package.json` and `bun.lock`.
  - `buildFirebaseClientOptions(env)` builds valid `FirebaseOptions` (returning `null` safely if required keys are missing).
  - `initializeFirebaseFoundation(env)` calls `initializeApp(...)` (or reuses existing `getApp()` idempotently) and initializes optional `firebase/analytics` only when running in a browser, `measurementId` is set, and `isSupported()` resolves `true`.
  - **Phase 03 Scope Guard:** Zero `firebase/auth`, `firebase/firestore`, or `firebase/storage` initialization or sign-in UI was added (reserved for Phase 05+).

---

## 2. Cloudflare Turnstile Configuration (`LOCAL VERIFIED`)

- `VITE_TURNSTILE_SITE_KEY` is configured in `.env.local` (public client site key only; zero secret keys in frontend).
- `/src/lib/env.ts` validates `turnstileHostnameCompatible` against `PRODUCTION_HOSTNAME = 'scan2print-ac.web.app'` when `VITE_APP_ENV === 'production'` and `VITE_PUBLIC_SITE_URL === 'https://scan2print-ac.web.app'`.
- **Phase 03 Scope Guard:** Turnstile widget rendering and server-side token verification remain scheduled for Phase 07/08 (Supabase Edge Functions).

---

## 3. Sentry Error Monitoring Configuration (`LOCAL VERIFIED`)

- Installed `@sentry/react` cleanly in `package.json` and `bun.lock`.
- `VITE_ERROR_MONITORING_DSN` is configured in `.env.local`.
- `/src/lib/monitoring.ts` initializes `Sentry.init(...)` once in browser context when a DSN is configured and no custom test transport is attached, with:
  - `beforeSend` scrubbing URLs, `tok_*` public order tokens, Bearer tokens, emails, phone numbers, `request.cookies`, `request.headers`, `user.email`, `user.ip_address`, `user.username`, and sensitive metadata keys.
  - `beforeBreadcrumb` scrubbing sensitive breadcrumb messages and metadata.
  - `sanitizeRoutePath` collapsing `/order/<token>` to `/order/[public-token]`.
  - Safe local no-op fallback when DSN is omitted.

---

## 4. Environment Validation & Runtime Mode (`LOCAL VERIFIED`)

- **`.env.example`:** Contains only empty placeholder strings (`""`) for credentials/keys plus non-secret defaults (`VITE_APP_ENV="development"`, `VITE_APP_NAME="AC Scan2Print"`, `VITE_ENABLE_SPATIAL_3D="false"`).
- **`.env.local`:** Configured for production readiness verification (`VITE_APP_ENV=production`, `VITE_APP_NAME=AC Scan2Print`, `VITE_PUBLIC_SITE_URL=https://scan2print-ac.web.app`, `VITE_ENABLE_SPATIAL_3D=false`, all 7 `VITE_FIREBASE_*` keys, `VITE_TURNSTILE_SITE_KEY`, `VITE_ERROR_MONITORING_DSN`), while keeping `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` intentionally empty until Phase 04.
- **`src/main.tsx`:** Loads `getValidatedAppEnv()`, configures `errorMonitor` with `dsn` and `environment: validatedEnv.appEnv`, and executes `void initializeFirebaseFoundation(validatedEnv)` cleanly at startup.

---

## 5. Security & Git Hygiene Audit (`LOCAL VERIFIED`)

| Check | Result | Verification Method |
|---|---|---|
| `.env.local` Git ignore status | **PASSED** (`.gitignore:10:.env*`) | `git check-ignore -v .env.local` & `git status --short` |
| `.env.example` placeholder discipline | **PASSED** (zero real keys/tokens) | Direct inspection & grep scan |
| Forbidden private secrets in `src/` & `dist/` | **PASSED** (only `FORBIDDEN_SECRET_PATTERNS` guard labels present) | `grep -rnoE 'SERVICE_ROLE\|PRIVATE_KEY\|TURNSTILE_SECRET\|FIREBASE_SERVICE_ACCOUNT\|ADMIN_SECRET' src dist .env.example .github` |
| Private keys in `VITE_*` | **PASSED** (zero present) | Unit tests + runtime `parseAppEnv()` guard |
| `bun.lock` integrity | **PASSED** (`done` in 15ms) | `bun install --frozen-lockfile --dry-run` |

---

## 6. Firebase Project & Hosting Site Linkage Verification

- **Local Project Linkage (`LOCAL VERIFIED`):** `.firebaserc` points `"default"` to `"aman-computer-scan2print"` and `firebase.json` configures `"site": "scan2print-ac"`.
- **Live Firebase CLI Check (`NOT VERIFIED / BLOCKED EXTERNALLY`):**
  - `firebase login:list` returned: `No authorized accounts, run "firebase login"`.
  - `firebase hosting:sites:list --project aman-computer-scan2print --json` returned:
    - `HTTP Error: 403, Firebase Hosting API has not been used in project 104193338479 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/firebasehosting.googleapis.com/overview?project=104193338479 then retry.`
  - Note: Because no Firebase CLI session or service-account credential (`FIREBASE_TOKEN`, `GOOGLE_APPLICATION_CREDENTIALS`, or `FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT`) is authenticated in this container environment, remote existence of Hosting site `scan2print-ac` inside `aman-computer-scan2print` could **not** be confirmed via CLI.

---

## 7. Local Build, Test & Browser Verification (`LOCAL VERIFIED`)

| Verification Check | Observed Result | Status |
|---|---|---|
| `bun install --frozen-lockfile --dry-run` | Lockfile resolved cleanly (`15ms`) | **LOCAL VERIFIED (PASS)** |
| `bun run format:check` | All matched files pass Prettier formatting | **LOCAL VERIFIED (PASS)** |
| `bun run lint` (`eslint . && tsc --noEmit`) | 0 ESLint errors/warnings, 0 TypeScript errors | **LOCAL VERIFIED (PASS)** |
| `bun run typecheck` (`tsc --noEmit`) | Clean pass | **LOCAL VERIFIED (PASS)** |
| `bun run test` (`tsx --test tests/*.test.ts`) | `17 / 17` tests pass (`env`, `firebase`, `hostingConfig`, `monitoring`, `routeConfig`, `spatialCapabilities`) | **LOCAL VERIFIED (PASS)** |
| `bun run build` (`vite build`) | Built `dist/index.html` + chunked CSS/JS bundles cleanly in `843ms` with Firebase & Sentry bundled | **LOCAL VERIFIED (PASS)** |
| Local Chromium SPA Verification (`http://localhost:3000`) | Checked `/`, `/quick-print`, `/quick-print/configure` (with reload), `/admin`, desktop (`1440×900`) & mobile (`360×800`): `0` console errors, `overflowX: false`, `data-spatial-profile="fallback"` honoring `VITE_ENABLE_SPATIAL_3D=false` | **LOCAL VERIFIED (PASS)** |

---

## 8. GitHub CI/CD Status (`NOT VERIFIED REMOTELY`)

- **Local Workflow Audit (`LOCAL VERIFIED`):** `.github/workflows/ci.yml` aligns `VITE_APP_NAME: AC Scan2Print`, `VITE_PUBLIC_SITE_URL: https://scan2print-ac.web.app`, `VITE_FIREBASE_MEASUREMENT_ID`, fallback project ID `aman-computer-scan2print`, runs `deploy_firebase_hosting` on `push` to `main` (unless `vars.FIREBASE_DEPLOY_ENABLED == 'false'`), and validates `secrets.FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT` before deploying.
- **Remote GitHub Execution (`REMOTE VERIFIED: NO`):** No Git remote or GitHub repository execution occurred from inside this container.

---

## 9. Live Production Deployment Status (`NOT DEPLOYED / PENDING`)

- **Live `https://scan2print-ac.web.app` Status:** **NOT DEPLOYED / NOT LIVE VERIFIED** from this runtime due to missing Firebase CLI authentication/service account credentials and disabled/inaccessible Firebase Hosting API call noted in Section 6.

---

## 10. Exact Remaining Blockers for Live Production Deployment

To transition from `LOCAL VERIFIED` to `REMOTE VERIFIED` and `LIVE PRODUCTION VERIFIED` on `https://scan2print-ac.web.app`:

1. **Firebase Project & Hosting Site Verification (Google Cloud / Firebase Console):**
   - Confirm in Firebase Console for `aman-computer-scan2print` that Firebase Hosting (`firebasehosting.googleapis.com`) is enabled and Hosting site ID `scan2print-ac` exists and is active.
2. **GitHub Repository & CI/CD Secrets/Variables (GitHub Settings):**
   - Push `main` and `develop` branches to the owner's GitHub repository.
   - Add GitHub Secret: `FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT` (Firebase Hosting deploy service account JSON).
   - Add GitHub Repository Variables (`Settings -> Secrets and variables -> Actions -> Variables`, with workflow fallback support if stored under Secrets):
     - `FIREBASE_PROJECT_ID=aman-computer-scan2print`
     - `VITE_TURNSTILE_SITE_KEY`, `VITE_ERROR_MONITORING_DSN`, `VITE_ENABLE_SPATIAL_3D=false`
     - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`
     - *(Optional kill-switch)* `FIREBASE_DEPLOY_ENABLED=false` only when intentionally pausing deployments on `main`
     - *(Later in Phases 04/07)* `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
3. **Trigger & Verify Live Deployment:**
   - Merge/push `main` to run CI + `deploy_firebase_hosting` (or deploy locally via `firebase login` followed by `bun run deploy:hosting`), then verify TLS, SPA reloads, and HTTP response headers live at `https://scan2print-ac.web.app`.
