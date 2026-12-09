# AC Scan2Print — Phase 03: Application Shell & Route Architecture

**Document ID:** `P3-SHELL-01`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 04)  
**Status:** Complete & Browser-Verified  
**Authority:** Architecture MD §3.1–§3.3; `P1-DEC-02`, `P1-DEC-03`; Phase 02 `02-responsive-layout-specification.md`

---

## 1. Authoritative Route Registry (`/src/routes/routeConfig.ts`)

Every route in `App.tsx` is sourced from `/src/routes/routeConfig.ts` and guarded by `/tests/routeConfig.test.ts`:
- **Public Website (`PUBLIC_ROUTES`, 8 routes):** `/`, `/features`, `/how-it-works`, `/pricing`, `/demo`, `/about`, `/support`, `/contact`.
  - Top Navbar keeps **7 approved items** (`Home`, `Features`, `How It Works`, `Pricing`, `About`, `Support` + `Quick Print` CTA). `/demo` and `/contact` are excluded from the desktop top navbar (`inTopNavbar: false`) and linked via page CTAs, mobile navigation drawer, and footer.
- **Customer Quick Print Portal (`PORTAL_ROUTES`, 4 routes):** `/quick-print`, `/quick-print/configure`, `/quick-print/review`, `/order/:publicToken`.
- **Super Admin Login (`ADMIN_AUTH_ROUTE`, 1 route):** `/admin/login` (public shell wrapper until Phase 05 Firebase gate).
- **Super Admin Console (`ADMIN_ROUTES`, 11 dedicated routes):** `/admin`, `/admin/orders`, `/admin/customers`, `/admin/files`, `/admin/printers`, `/admin/print-system`, `/admin/pricing`, `/admin/qr-codes`, `/admin/reports`, `/admin/notifications`, `/admin/settings`.
- **Total Registered Routes:** `24` approved routes + wildcard `*` -> `NotFoundPage` (`HTTP 404 • Route Not Found`).
- **Scope Enforcement:** Zero `/payment`, `/checkout`, `/upi`, `/utr`, `/staff`, or customer printer-selection routes exist.

---

## 2. Three Layout Shells (`/src/layouts/`)

1. **`PublicShell.tsx`:**
   - Accessible `.skip-link` (`#main-content`), sticky floating `PublicNavbar` (Material A Crystal Glass), responsive hamburger menu (`< 1024px`) with `aria-expanded` / `aria-controls`, `max-w-[1440px]` main container, and quiet 3-column footer noting `P1-DEC-10` pending owner contact details.
2. **`PortalShell.tsx`:**
   - Calm deep-navy task shell (`max-w-[1080px]`), compact utility header (`AC Scan2Print Quick Print Portal`, `Help`, `Contact`), structural step links across the 4 portal routes, and **zero WebGL canvas** or floating orbs.
3. **`AdminShell.tsx`:**
   - Material C Deep Smoked Glass shell (`max-w-[1600px]`), responsive collapsible sidebar (`<aside>`) listing all 11 dedicated modules, `Super Admin Only` badge, and `/admin/login` link (`One Super Admin Only`, zero Staff role, zero fabricated KPI counters).

---

## 3. Code Splitting & Error Handling (`/src/App.tsx`, `/src/main.tsx`)

- `PortalShell`, `AdminShell`, and `NotFoundPage` are code-split via `React.lazy(...)` inside `<Suspense>`.
- Root `ErrorBoundary` wraps `<BrowserRouter>` inside `<StrictMode>` with validated environment & error monitoring initialization in `/src/main.tsx`.
- Live browser checks (`playwright-cli` on desktop `1440×900` and mobile `360×800`) verified zero horizontal overflow (`scrollWidth === innerWidth`), zero console errors, and clean route transitions across `/`, `/quick-print`, `/admin`, and `/not-a-valid-route`.
