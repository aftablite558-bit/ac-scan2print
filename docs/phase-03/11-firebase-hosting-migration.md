# AC Scan2Print — Phase 03 Correction: Firebase Hosting Migration

**Document ID:** `P3-FH-MIG-01`  
**Phase:** PHASE 03 CORRECTION — Firebase Hosting Migration & Verification  
**Production URL:** `https://scan2print-ac.web.app`  
**Status:** Local Configuration & Verification Complete (Live Firebase Deployment Pending Owner Project ID & Credentials)

---

## 1. Previous Deployment Architecture vs. Final Locked Architecture

### Previous Architecture (Superseded)
- Frontend hosting used Cloudflare Pages (`wrangler.toml.example`, `public/_redirects`, `public/_headers`), with `.wrangler/` ignored in `.gitignore`, `.prettierignore`, and `eslint.config.mjs`.

### Final Locked Architecture (Authoritative)
| Component | Technology |
|---|---|
| Frontend | React 19 |
| Build Tool | Vite 8 |
| Language | TypeScript 7 |
| Styling | Tailwind CSS 4 |
| Hosting | **Firebase Hosting** (`https://scan2print-ac.web.app`) |
| Backend Database | Supabase PostgreSQL *(Phase 04+)* |
| Backend Storage | Supabase Storage *(Phase 04+)* |
| Backend Functions | Supabase Edge Functions *(Phase 04+)* |
| Authentication | Firebase Authentication *(Phase 05)* |
| Bot Protection | **Cloudflare Turnstile** *(Preserved)* |
| Error Monitoring | Sentry *(Phase 03 privacy-safe baseline)* |
| CI/CD | GitHub Actions (`CI & Firebase Hosting`) |
| Package Manager | Bun (`bun.lock`) |

Cloudflare is permitted **only** for Cloudflare Turnstile and related security services; Cloudflare Pages hosting is completely removed.

---

## 2. Files Created, Modified & Removed

### Created
- `/firebase.json` — Firebase Hosting config (`site: "scan2print-ac"`, `public: "dist"`, SPA rewrite `** -> /index.html`, cache headers, and security headers).
- `/.firebaserc` — Valid empty project alias config (`{"projects": {}}`, no invented project ID and valid for Firebase CLI parsing).
- `/tests/hostingConfig.test.ts` — Unit test enforcing `firebase.json` invariants and confirming Cloudflare Pages files stay absent.
- `/docs/phase-03/11-firebase-hosting-migration.md` — This migration report.

### Modified
- `/.env.example` & `/src/lib/env.ts` & `/tests/env.test.ts` — Added `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`; updated canonical production URL documentation to `https://scan2print-ac.web.app`; **preserved Cloudflare Turnstile (`VITE_TURNSTILE_SITE_KEY`)** and strict `VITE_*` secret-blocking rules.
- `/.github/workflows/ci.yml` — Updated workflow to verify PRs/pushes with Bun and gate live Firebase Hosting deployment (`FirebaseExtended/action-hosting-deploy@v0`) strictly on `push` to `main` when `FIREBASE_PROJECT_ID` and `FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT` are configured.
- `/package.json` — Added `"deploy:hosting": "bun run build && firebase deploy --only hosting"`.
- `/.gitignore`, `/.prettierignore`, `/eslint.config.mjs` — Replaced `.wrangler` ignores with `.firebase`.
- `/docs/phase-03/05-environment-configuration.md`, `06-cloudflare-deployment-foundation.md`, `07-ci-pipeline.md`, `10-phase-03-acceptance-report.md`.

### Removed (Cloudflare Pages Only)
- `/wrangler.toml.example`
- `/public/_redirects`
- `/public/_headers`

---

## 3. Firebase Configuration Details

- **Hosting Site (`firebase.json`):** `"site": "scan2print-ac"` targeting `https://scan2print-ac.web.app`.
- **Build & Public Directory:** `"public": "dist"` matching Vite's `vite build` output (`npm run build` / `bun run build`).
- **SPA Routing & 404 Preservation:** `"rewrites": [{"source": "**", "destination": "/index.html"}]` routes unknown paths to `dist/index.html` so React Router handles all 24 approved routes plus wildcard `*` -> `NotFoundPage` (`HTTP 404 • Route Not Found`).
- **Caching Policies:** `no-cache, must-revalidate` for `/` and `/index.html`; `public, max-age=31536000, immutable` for `/assets/**`.
- **Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `X-Robots-Tag: noindex, nofollow` on `/admin`, `/admin/**`, `/quick-print`, `/quick-print/**`, and `/order/**`.

---

## 4. Security Considerations

- **Cloudflare Turnstile Preserved:** `VITE_TURNSTILE_SITE_KEY` stays client-configurable; `TURNSTILE_SECRET_KEY` and all backend keys (`SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `FIREBASE_PRIVATE_KEY`, `QZ_SIGNING_PRIVATE_KEY`) remain banned from `VITE_*` (`parseAppEnv` throws on violation).
- **Zero Secrets Committed:** `.env` and `.env.local` remain git-ignored; `.firebaserc` contains zero tokens or fabricated IDs; CI deployment secrets reside strictly in GitHub Actions Secrets.

---

## 5. Verification Commands & Observed Local Results

*(Exact outputs verified in workspace prior to final commit)*:
- `bun install --frozen-lockfile --dry-run`: **PASS** (`done` in `45ms`)
- `bun run format:check`: **PASS** (`All matched files use Prettier code style!`)
- `bun run lint` (`eslint . && tsc --noEmit`): **PASS** (`0` errors, `0` warnings)
- `bun run typecheck`: **PASS** (exit `0`)
- `bun run test`: **PASS** (covers `env.test.ts`, `monitoring.test.ts`, `routeConfig.test.ts`, `spatialCapabilities.test.ts`, and `hostingConfig.test.ts`)
- `bun run build`: **PASS** (`dist/index.html` + `dist/assets/*`, zero `_redirects` or `_headers` in `dist/`)
- **Live Local Browser SPA & Reload Check (`playwright-cli` on `http://localhost:3000`):** Verified 17 routes across public, portal (`/quick-print/*`, `/order/tok_sample`), admin (`/admin/login`, `/admin`, `/admin/orders`, `/admin/printers`, `/admin/settings`), page reloads, 404 fallback (`/unknown-route-404-check`), `overflowX: false`, and `0` console errors.

---

## 6. Provided Environment Keys & Exact Remaining Deployment Blockers

### Provided by Owner
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`

*(Confirmed in `.env.example` / `src/lib/env.ts` / `tests/env.test.ts`; shell validation succeeds cleanly without re-requesting these values.)*

### Exact Remaining Blockers Observed in Container Runtime
1. **Runtime Environment Variable Injection Unavailable (`NOT SET` in Container Shell):** Auditing runtime variable names confirmed `FIREBASE_PROJECT_ID`, `FIREBASE_TOKEN`, `FIREBASE_SERVICE_ACCOUNT`, `FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT`, `GOOGLE_APPLICATION_CREDENTIALS`, and all `VITE_FIREBASE_*` variables (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`) are **not exposed** inside this container shell (nor present in any `.env.local` file).
2. **Firebase CLI Unauthenticated (`firebase login:list`):** Firebase CLI reports `No authorized accounts`, so `firebase projects:list` and `firebase hosting:sites:list` (`scan2print-ac`) cannot query Firebase APIs from this container.
3. **`.firebaserc` Unbound & Remote CI Pending:** `/.firebaserc` remains unbound (`{"projects": {}}`), and remote GitHub Actions deployment requires pushing to GitHub with `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT` configured in the GitHub repository.

**Deployment Status:** `LOCAL MIGRATION COMPLETE — LIVE FIREBASE DEPLOYMENT & PRODUCTION BROWSER CHECK PENDING PROJECT ID, SERVICE ACCOUNT, AND GITHUB LINKAGE`
