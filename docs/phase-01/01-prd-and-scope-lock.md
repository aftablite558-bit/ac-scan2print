# AC Scan2Print — Phase 01: Product Requirements Document (PRD) & Scope Lock

**Document Status:** Partially Locked — `P1-DEC-01`..`07`, `P1-DEC-09` Approved; Pending Owner Hardware Inventory & Physical Completion Verification (`P1-DEC-08`)  
**Phase:** PHASE 01 — Product Discovery and Scope Lock  
**Product:** AC Scan2Print — Aman Computer  
**Source Authorities:**
- Architecture MD (`AC_Scan2Print_Architecture_Free_First_v2_v1.1_dde123d3.md`, Sections 0, 1, 2, 2.1, 3, 4, 5, 15, 19, 20)
- UI/UX MD (`AC_Scan2Print_UI_UX_Design_Specification_Spatial_Liquid_Glass_v1.2_8350fea9.md`, Sections 1, 3, 7, 8, 9)
- Animation MD (`AC_Scan2Print_Animation_3D_Liquid_Glass_Specification_v1.1_4c25a084.md`, Sections 0, 10, 16)

---

## 1. Product Summary & Operating Model

**Operating Model:** `Scan QR -> Upload -> Configure -> Submit -> Print automatically -> Purge documents`

AC Scan2Print enables walk-in customers at Aman Computer to scan a shop QR code, upload supported documents from their phone or desktop, configure print options, inspect a server-calculated print-charge quote, submit an order without signup or payment collection, and track printing and automatic post-print document deletion via an unguessable order token.

Valid customer orders automatically enter the persistent print queue and are routed by Admin-saved printer rules through an authenticated Windows Local Print Bridge to the existing QZ Tray installation on the shop Windows PC. After confirmed physical print completion, all active-storage originals and derived document objects are permanently purged.

---

## 2. Locked Product Decisions (Non-Negotiable)

| # | Area | Locked Rule | Authority |
|---|---|---|---|
| 1 | Customer Entry | Shop QR code or direct public URL opens Quick Print (`/quick-print`). | Arch §0, §3.2 |
| 2 | Customer Account | Guest flow only; no forced customer signup or login. | Arch §0, §5.4 |
| 3 | Payment | **Zero payment workflow.** No UPI, no Cash selection, no payment gateway, no UTR, no payment verification, no payment approval, and no payment status UI. | Arch §0, §0.1 #1; UI/UX §1, §3 |
| 4 | Quote Role | Website calculates and stores an immutable quote/print-charge reference snapshot in **exact integer paise** (no rounding to whole rupees). It does not collect or verify payment. | Arch §4.4, §7, §19.5 |
| 5 | Duplex Billing | Calculated per **physical sheet** (`CEIL(total_pages / 2)` physical sheets per copy) at the configured Duplex sheet rate, not per printed side. | Arch §4.4, §15 P1-T5, §19.5 |
| 6 | Admin Model | **One Super Admin only.** No Staff role or multi-role hierarchy. | Arch §0, §5.1; UI/UX §3, §9.6 |
| 7 | Per-Order Approval | Not required. Valid `Submit Print Order` automatically enqueues the job for printing. | Arch §0, §0.1 #3, §9 |
| 8 | Printer Selection | Admin-only. Customer never sees printer names, models, routing rules, or a printer selector. | Arch §0, §0.1 #4, §4.3; UI/UX §3 |
| 9 | Printer Routing | Deterministic server-side matching against Admin-saved printer rules and detected capabilities. Unmatched jobs block routing and alert Admin; never silently downgrade Colour to B&W or Duplex to Single. | Arch §0.1 #5, §5.6, §10, §19.7 |
| 10 | Print Execution & Discovery | Reuse existing QZ Tray installation on the shop Windows PC via an authenticated Windows Local Print Bridge; onboard printers via **automatic Windows printer discovery** (detected Windows queues and driver details; no manual typing of printer names/models required). | Arch §0, §5.6, §11, §19.6 |
| 11 | Completion vs Collection | QZ Tray "job submitted" is **not** proof of physical printing. `PRINT_COMPLETED` and `READY_FOR_COLLECTION` / `COLLECTED` are distinct states. | Arch §0.1 #11, §8, §19.4; Anim §10.2 |
| 12 | Document Purge | Permanently purge originals, converted print files, previews, thumbnails, and temporary fragments from active storage after confirmed physical completion, then verify absence. | Arch §0, §0.1 #8, §12, §19.3 |
| 13 | Failed / Uncertain Jobs | Do not purge source documents while failed or physically uncertain; retain privately for safe reconciliation/retry under a defined retention deadline. | Arch §0, §0.1 #9, §12 |
| 14 | Post-Purge Audit | Retain minimal non-document metadata (order reference, settings, quote snapshot, timestamps, job state, deletion result); never store file bytes, text, or previews after purge. | Arch §0, §0.1 #10, §7 |
| 15 | Secrets & Storage | Uploaded files stay in private Supabase Storage with random internal keys; never expose service-role keys, device secrets, or QZ signing private keys in frontend code. | Arch §0.1 #6–7, §19.3 |

---

## 3. Initial Free-First Scope Lock

### 3.1 Included in Initial Release
- Public informational site (8 routes) and Guest Customer Portal (4 routes).
- Admin Dashboard (11 operational modules) protected by Firebase Auth (email/password) + server-side Super Admin allowlist verification.
- File types for initial release: **PDF, JPG, PNG only** (Arch §2.1, §4.2 — overrides UI/UX §6.3 `DOC` example tile per Arch MD authority).
- Free-first stack targets: Supabase Free (PostgreSQL, Private Storage, Realtime, Edge Functions), Firebase Spark (Admin Auth), Cloudflare Turnstile + Pages/Workers, PDF.js, ClamAV, Node.js + TypeScript Windows Local Print Bridge (WinSW), existing QZ Tray.
- Notifications in initial release: In-app order status + Admin dashboard alerts only (no paid SMS/WhatsApp/email).

### 3.2 Explicitly Excluded from Initial Free Release (Arch §19.1)
- Paid SMS, WhatsApp Business API, or transactional email providers.
- Paid analytics or session replay.
- Paid PDF conversion or cloud antivirus APIs.
- Paid print-management SaaS, queue/broker services, or CDN/WAF add-ons.
- Paid AI features or AI document processing.
- Paid custom domain (use provider subdomain during pilot) or paid QZ vendor certificate unless owner opts in.
- Payment collection, checkout, UPI, UTR, or Staff roles.

---

## 4. Phase 01 Decision Log & Remaining Gate Blockers

### 4.1 Approved Decisions (Locked by Owner)

| ID | Category | Approved Decision | Authority / Scope |
|---|---|---|---|
| **P1-DEC-01** | Tech Stack & Hosting | **Option A:** Keep **React 19 + Vite + TypeScript** in this repository, **Cloudflare Pages** for frontend hosting, and **Supabase** backend (PostgreSQL, Private Storage, Realtime, Edge Functions) + Firebase Auth (Super Admin only). | Arch §2, §2.1, §15 (Phase 03) |
| **P1-DEC-02** | Admin Navigation | **11 dedicated `/admin/*` sub-routes** with shared sidebar navigation. | Arch §3, §3.3; UI/UX §9.1, §17 |
| **P1-DEC-03** | Public Navbar Links | Keep all **8 public routes** active; keep the **7 top-navbar items** (`Home`, `Features`, `How It Works`, `Pricing`, `About`, `Support`, `Quick Print`), with `/demo` and `/contact` accessible through CTAs and footer. | Arch §3.1; UI/UX §6.1, §6.2, §17 |
| **P1-DEC-04** | Optional Customer Fields | Optional **Name** and **Phone** fields enabled by default on `/quick-print/review` (never mandatory; configurable in `/admin/settings`). | Arch §5.4; UI/UX §3, §7.3 |
| **P1-DEC-05** | Upload Limits & Quotas | Formats locked to **PDF, JPG, PNG**. Approved configurable defaults: multi-file **enabled**, max **5 files/order**, max **15 MB/file**, max **30 MB/order**, max **100 pages/order**, daily guest quota **10 orders / 100 MB per session/IP window**. | Arch §2.1, §4.2, §19.2 |
| **P1-DEC-06** | Paper Sizes, Copies & Extra Controls | **Dynamic paper sizes** derived from active Admin-configured printers; max **50 copies**; advanced print controls (page range, orientation, scaling, margins) **disabled in v1** until printer-tested. | Arch §4.3, §19.5; UI/UX §7.2 |
| **P1-DEC-07** | Duplex & Quote Rounding Rules | **Odd-page Duplex:** Charge `CEIL(total_pages / 2)` physical sheets at the configured Duplex sheet rate.<br>**Quote Rounding:** Exact paise; no rounding to whole rupees.<br>**Unit Rates:** Actual production unit pricing rates remain Admin-configurable later in `/admin/pricing`. | Arch §4.4, §5.8, §15 (P1-T5), §19.5 |
| **P1-DEC-09** | Retention, Timeout & Retry | Approved defaults: abandoned `DRAFT` expiry **2 hours**; unresolved `PRINT_FAILED`/`OUTCOME_UNCERTAIN` retention **48 hours**; Bridge heartbeat **30s** / offline **2m**; stuck-job lease timeout **5m**; auto-retry ceiling **2 retries** (confirmed non-printed failures only, never on uncertain); deletion retries **5 with exponential backoff (1m, 5m, 15m, 1h, 4h)**; minimal metadata audit retention **180 days**. | Arch §12, §15 (T9, T11), §19.2, §19.6–19.8 |

*(Note on `P1-DEC-08` recorded partial inputs: Shop host baseline `Windows 11 Home Single Language, 64-bit` / `Intel i5-12450H, 16 GB RAM`, **automatic Windows printer discovery** approach, and proposed free-first **self-managed root certificate** approach are recorded. Physical hardware inventory and completion verification remain explicitly pending below.)*

### 4.2 Remaining Open Inputs & Phase Classification

| ID | Category | Current Status | Phase 01 Blocker? | Details & Remaining Dependency |
|---|---|---|---|---|
| **P1-DEC-08** | Shop PCs, Printers & Physical Completion Verification *(Arch §0.1 #11, §10, §11, §15 P1-T7/8/10)* | **Explicitly PENDING** *(preserving `Windows 11 Home Single Language, 64-bit` + `Intel i5-12450H, 16 GB RAM`, automatic Windows printer discovery approach, and proposed self-managed root cert; zero fabricated printer counts, connections, capabilities, QZ version, or completion signals)*. | **YES (Tasks 7, 8, 10)** | Pending: (a) total PC count, PC name/location, installed QZ Tray version, Bridge installation status; (b) auto-discovered Windows printer queues, driver details, active connections, verified capabilities, and default printer; (c) per-printer physical completion verification statuses (`VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED`). |
| **P1-DEC-07 (Rates Only)** | Actual Production Unit Rates *(Arch §5.8)* | **Deferred / Configurable Later in `/admin/pricing`.** Core duplex (`CEIL(total_pages / 2)`) and exact-paise rules are already locked. | **NO (Configurable in `/admin/pricing`)** | Configure actual paise-per-sheet rates in `/admin/pricing` prior to production launch. |
| **P1-DEC-10** | Shop Profile & Contact Info *(Arch §5.12, §15 Phase 06; UI/UX §6.8, §6.10)* | **Deferred to Phase 06 (Public Website Prerequisite).** `Get Directions` remains **disabled** until a verified Google Maps URL is supplied. | **NO (Phase 06 prerequisite)** | Needed before Phase 06 public pages (`/about`, `/support`, `/contact`): physical shop address, opening hours, customer support phone/channel, and optional verified Google Maps URL. |
