# AC Scan2Print — Phase 04: Production Configuration Readiness

**Document ID:** `P4-CFG-16`  
**Phase:** PHASE 04 — Database & Backend Foundation & Encrypted PDF Intake  
**Production URL:** `https://scan2print-ac.web.app`  
**Firebase Project ID:** `aman-computer-scan2print`

---

## 1. Configuration Domain Audit (Area G)

| Component | Configured / Preserved State | Status | Notes & Constraints |
|---|---|---|---|
| **`shop_settings`** (`0002` + `0005`) | Locked defaults seeded (`allowed_formats = ['PDF','JPG','PNG']`, `5` files, `15 MiB`/file, `30 MiB`/order, `100` pages, `50` copies, `10` orders / `100 MiB` daily quota, `2h` draft expiry, `48h` unresolved retention, `5m` lease, `2` confirmed-fail retries, `5` deletion retries `[1,5,15,60,240]`, `180d` audit retention, **`require_malware_scan = FALSE`**). Contact fields `NULL` (`P1-DEC-10`). | **PASS (SQL seeded; `0005` pending `db push`)** | `0005` sets `require_malware_scan` default & singleton row to `FALSE` per final owner No-AV policy. Contact fields stay deferred to Phase 06. |
| **`printers` & Paper Sizes** | Empty (`0` fabricated printer rows). Schema enforces `supports_color = 'UNKNOWN'`, `supports_duplex = 'UNKNOWN'`, `physical_completion_signal = 'NOT_VERIFIED'`, automatic discovery support (`discovered_via_bridge`). | **DEFERRED (`P1-DEC-08`)** | Deliberately empty until Phase 08 Windows Local Print Bridge discovers real shop printers (`P1-DEC-08`). |
| **`printer_routing_rules`** | Empty (`0` fabricated routing rules). Schema & `routing.ts` block `COLOUR->BW` downgrade and `UNKNOWN` capabilities. | **DEFERRED (`P1-DEC-08`)** | Configured via Phase 05/08 `/admin/printers` once real hardware is discovered. |
| **`pricing_rules`** | Empty (`0` fabricated sheet rates). Exact integer paise (`rate_paise_per_sheet >= 0`), unique active `(paper_size, color_mode, side_mode)` enforced (`ux_active_pricing_rule`). | **DEFERRED (`P1-DEC-07` rates)** | Super Admin sets production rates via `/admin/pricing` (Phase 05); unavailable rates cleanly reject with `422`. |
| **Private Storage Buckets** (`0003`, `config.toml`) | `print-uploads-raw`, `print-ready`, `print-previews` all `public = FALSE`, `15728640` bytes max, MIME restricted to `['application/pdf','image/jpeg','image/png']`, protected by `AS RESTRICTIVE` `storage.objects` RLS. | **PASS** | No public buckets or permanent public URLs exist; only decrypted PDFs (`0 /Encrypt`) enter `print-uploads-raw`. |
| **Firebase Configuration** | `.firebaserc` -> `aman-computer-scan2print`; `firebase.json` -> `scan2print-ac` with strict CSP/XFO/nosniff/Referrer headers & SPA fallback; `src/lib/firebase.ts` initializes App/Analytics without hardcoded secrets; `.github/workflows/ci.yml` deploys `dist/` on `main`. | **PASS** | Single Super Admin `admin_identities` row (`firebase_uid` + `email`) verified in DB (`is_super_admin = TRUE`, `is_active = TRUE`). |
| **Edge Function Secrets** | Required server secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MAINTENANCE_WORKER_SECRET`, `TURNSTILE_SECRET_KEY`, `FIREBASE_PROJECT_ID`, `PUBLIC_SITE_URL`. | **PENDING SYNC (`MAINTENANCE_WORKER_SECRET` + `v4+` deploy)** | `MAINTENANCE_WORKER_SECRET` must be distinct from `SUPABASE_SERVICE_ROLE_KEY`; zero ClamAV/antivirus secret or endpoint required. |
| **Zero Payment & Single Admin Lock** | Zero payment tables/columns/endpoints; zero Staff role tables; `ux_single_active_super_admin` unique index active. | **PASS** | Verified statically (`databaseSchema.test.ts`). |
