# AC Scan2Print — Phase 03: Environment Configuration & Validation

**Document ID:** `P3-ENV-01` *(Updated for Phase 03 Correction — Firebase Hosting)*  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 05)  
**Status:** Complete & Unit-Tested  
**Authority:** Architecture MD §4, §14, §15 (`Phase 03`); Phase 03 Correction Locked Stack

---

## 1. Environment Variable Inventory (`/.env.example`)

Only public client-safe variables use the `VITE_` prefix (bundled into browser JS by Vite):
- `VITE_APP_ENV` (`development` | `preview` | `production`)
- `VITE_APP_NAME` (default: `AC Scan2Print — Aman Computer`)
- `VITE_PUBLIC_SITE_URL` (`http://localhost:3000` locally; `https://scan2print-ac.web.app` in production)
- `VITE_TURNSTILE_SITE_KEY` (Cloudflare Turnstile public site key — **retained** for bot protection; secret stays server-side)
- `VITE_ERROR_MONITORING_DSN` (optional Sentry DSN — privacy-scrubbed boundary; local no-op when omitted)
- `VITE_ENABLE_SPATIAL_3D` (`true` | `false`, optional WebGL showcase toggle)
- `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` (planned Supabase public client config; Phases 04/07)
- `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` (**confirmed provided by owner in external environment config**)
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` (**pending before Phase 05 Super Admin Auth and Firebase Hosting linkage**)

### Strictly Prohibited Client Variables
- `TURNSTILE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `FIREBASE_PRIVATE_KEY`, `QZ_SIGNING_PRIVATE_KEY`, `BRIDGE_PAIRING_SECRET`, and database URLs **must never** carry a `VITE_` prefix or enter frontend code.
- Never commit `.env` or `.env.local` (`/.gitignore` enforces exclusion while keeping `!.env.example`).

---

## 2. Fail-Safe Startup Validation (`/src/lib/env.ts`)

- `parseAppEnv(rawEnv)` and `getValidatedAppEnv()` validate mode selection, `http://`/`https://` URLs, and throw immediately on any secret pattern inside `VITE_*` variables while allowing Phase 03 shell startup without optional secrets.
- `missingFirebaseFields` dynamically tracks only the unpopulated `VITE_FIREBASE_*` keys so partial startup with `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID` succeeds with zero errors and emits accurate remaining-field warnings (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`).

Verified by `/tests/env.test.ts`.
