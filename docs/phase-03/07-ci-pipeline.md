# AC Scan2Print — Phase 03: CI/CD Pipeline

**Document ID:** `P3-CI-01` *(Updated for Phase 03 Correction — Firebase Hosting)*  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 07)  
**Status:** Local Checks Verified (GitHub Actions Workflow Configured for Firebase Hosting; Remote Trigger Pending Owner Credentials)  
**Authority:** Architecture MD §4, §15 (`Phase 03`); Phase 03 Correction §6

---

## 1. Workflow Definition (`/.github/workflows/ci.yml`)

- **Workflow Name:** `CI & Firebase Hosting`
- **Triggers:**
  - `push` to `main`, `develop`, `feat/**`, `fix/**`, `chore/**`
  - `pull_request` targeting `main`, `develop`
- **Job 1 — `verify` (All PRs & Pushes):**
  1. `bun install --frozen-lockfile`
  2. `bun run format:check`
  3. `bun run lint` (`eslint . && tsc --noEmit`)
  4. `bun run typecheck`
  5. `bun run test` (`tsx --test tests/*.test.ts`)
  6. `bun run build` (`vite build`)
- **Job 2 — `deploy_firebase_hosting` (`push` to `main` only):**
  - Requires `needs: verify`, `github.event_name == 'push' && github.ref == 'refs/heads/main'`, and `vars.FIREBASE_DEPLOY_ENABLED != 'false'` (deploys automatically on `main` pushes unless explicitly paused via `FIREBASE_DEPLOY_ENABLED=false`).
  - Validates `secrets.FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT` is present without printing secrets.
  - Builds production bundle with `VITE_APP_ENV=production` and `VITE_PUBLIC_SITE_URL=https://scan2print-ac.web.app`.
  - Deploys `dist/` via `FirebaseExtended/action-hosting-deploy@v0` using `secrets.FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT` and `projectId` (`vars.FIREBASE_PROJECT_ID || secrets.FIREBASE_PROJECT_ID || 'aman-computer-scan2print'`) to live site `scan2print-ac` configured in `/firebase.json`.

---

## 2. External Credentials Required Before Auto-Deploy

- Owner GitHub repository setup + branch protection on `main`.
- GitHub Repository Secret: `FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT` (Firebase service account JSON).
- GitHub Repository Variables (with fallback support if placed in Secrets): `FIREBASE_PROJECT_ID` (defaults to `aman-computer-scan2print`) plus public `VITE_*` variables (`VITE_TURNSTILE_SITE_KEY`, `VITE_FIREBASE_*`, `VITE_SUPABASE_*`, `VITE_ERROR_MONITORING_DSN`). Optional kill-switch variable: `FIREBASE_DEPLOY_ENABLED` (set to `'false'` only to pause deployments).
