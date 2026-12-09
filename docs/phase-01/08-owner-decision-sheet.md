# AC Scan2Print — Phase 01: Owner Decision Sheet

**Phase:** PHASE 01 — Product Discovery and Scope Lock  
**Status:** Partially Resolved — `P1-DEC-01`..`07`, `P1-DEC-09` Approved; Remaining Phase 01 Blocker: `P1-DEC-08` (Hardware & Physical Completion Verification); `P1-DEC-10` Deferred to Phase 06  
**Purpose:** Decision log separating approved decisions, remaining Phase 01 hardware blockers, and later-phase configurable inputs.

> **Important:** No actual shop contact details, printer hardware specifications, or unit prices have been invented in this sheet.

---

## Part A — Mandatory Owner Decisions (Cannot Be Guessed or Safely Defaulted)

These decisions require your explicit choice or real shop data before Phase 01 can be locked and downstream architecture, pricing, printer routing, or public contact modules can be finalized.

### 1. `P1-DEC-01` — Application Framework & Repository Lock — **[APPROVED]**
- **Source Reference:** Architecture MD §2, §2.1 ("Architecture note"), §15 (Phase 03 Task 2)
- **Approved Decision:** **Option A** — **React 19 + Vite + TypeScript** in the current repository, **Cloudflare Pages** for frontend hosting, and **Supabase** backend.

### 2. `P1-DEC-07` — Pricing Rules & Configurable Unit Rates — **[APPROVED: RULES LOCKED; RATES CONFIGURABLE LATER]**
- **Source Reference:** Architecture MD §4.4, §5.8, §15 (Phase 01 Task 5), §19.5
- **Approved Rules (Locked):**
  - **Odd-page Duplex Billing:** Charge `CEIL(total_pages / 2)` physical sheets per copy at the configured Duplex sheet rate.
  - **Quote Rounding:** **Exact paise**; no rounding to whole rupees.
  - **Example Formula:** `CEIL(total_pages / 2) * copies * configured_duplex_sheet_rate_paise` (for Duplex; `total_pages * copies * configured_single_sheet_rate_paise` for Single-sided). For a 3-page PDF, 2 copies, Duplex at rate `R` paise/sheet = `CEIL(3 / 2) * 2 * R = 4 * R` exact paise.
- **Configured Later (Non-Blocking):** Actual production unit pricing rates (paise per physical sheet) remain Admin-configurable in `/admin/pricing`.

### 3. `P1-DEC-08` — Actual Shop Windows PCs, Printer Inventory & Physical Completion Verification — **[EXPLICITLY PENDING]**
- **Source Reference:** Architecture MD §0.1 #11, §10, §11, §15 (Phase 01 Tasks 7, 8, 10)
- **Preserved Decisions & Host Info Already Recorded:**
  - **Host `PC-01` OS & Hardware:** `Windows 11 Home Single Language, 64-bit`; `Intel i5-12450H, 16 GB RAM`.
  - **Printer Onboarding Approach:** **Automatic Windows printer discovery** via Bridge + QZ Tray (capturing detected Windows printer queues and driver details without requiring manual typing of printer names/models).
  - **Proposed QZ Certificate Approach:** **Self-managed root certificate** (free-first default, subject to implementation and security verification).
- **Still Pending (`P1-DEC-08` — Do Not Fabricate):**
  1. Total shop PC count, PC name/location, installed QZ Tray version, and Local Print Bridge installation status.
  2. Auto-discovered Windows printer queues, driver details, active `USB`/`LAN` connections, verified capabilities (`YES`/`NO`/`UNKNOWN`), max concurrent jobs, and default printer (`YES`/`NO`/`UNCONFIRMED`).
  3. Per-printer physical completion verification statuses (`VERIFIED`/`NOT VERIFIED`/`UNKNOWN`/`NOT SUPPORTED`).

### 4. `P1-DEC-10` — Real Aman Computer Shop Profile & Contact Details — **[DEFERRED TO PHASE 06 — NOT A PHASE 01 BLOCKER]**
- **Source Reference:** Architecture MD §5.12, §15 (Phase 06 Public Website); UI/UX MD §6.8, §6.10
- **Phase Classification:** Belongs to **Phase 06 (Public Website)** requirements, not the Phase 01 Architecture §15 Gate. Do not invent shop details; `Get Directions` remains **disabled** until a verified Google Maps URL is supplied.
- **Inputs Needed Before Phase 06 Public Pages (`/about`, `/support`, `/contact`):**
  - Shop Display Name: `Aman Computer` *(confirm or edit)*
  - Physical Shop Address: `[ ___ ]`
  - Opening Hours: `[ ___ ]`
  - Customer Support Phone / Contact Channel: `[ ___ ]`
  - Verified Google Maps URL (optional; `Get Directions` stays disabled if blank): `[ ___ ]`

---

## Part B — Decisions That Can Safely Use Admin-Configurable Defaults

These decisions can safely launch with conservative defaults stored in `shop_settings` / configuration (editable anytime by the Super Admin in `/admin/settings` without code changes). Please review and **Approve** or **Override** each recommended default.

| Decision ID | Area & Ref | Approved Configurable Default | Admin-Editable Later? | Status |
|---|---|---|---|---|
| **P1-DEC-02** | **Admin Navigation Pattern** (Arch §3, §3.3; UI/UX §9.1, §17) | **11 dedicated `/admin/*` sub-routes** inside the shared `AdminShell` sidebar. | Structural (locked) | **APPROVED** |
| **P1-DEC-03** | **Top Navbar Placement for `/demo` & `/contact`** (Arch §3.1; UI/UX §6.1, §6.2, §17) | Keep all **8 public routes** active; keep **7 top-navbar items** (`Home`, `Features`, `How It Works`, `Pricing`, `About`, `Support`, `Quick Print`) and link `/demo` & `/contact` via CTAs and footer. | Structural (locked) | **APPROVED** |
| **P1-DEC-04** | **Optional Customer Details on Review** (Arch §5.4; UI/UX §3, §7.3) | Optional **Name** and **Phone** fields enabled by default on `/quick-print/review` (never required). | Yes (`/admin/settings`) | **APPROVED** |
| **P1-DEC-05** | **Upload Formats, Size, Page & Daily Guest Quotas** (Arch §2.1, §4.2, §19.2) | **Formats (Locked):** PDF, JPG, PNG only.<br>**Approved defaults:** Multi-file **enabled**, max **5 files/order**, max **15 MB/file**, max **30 MB/order**, max **100 pages/order**, daily guest quota **10 orders / 100 MB per session/IP window**. | Yes (`/admin/settings`) | **APPROVED** |
| **P1-DEC-06** | **Paper Sizes, Copy Limits & Optional Print Controls** (Arch §4.3, §19.5; UI/UX §7.2) | - **Dynamic paper sizes** from active Admin-configured printers.<br>- Max **50 copies**.<br>- Advanced print controls (page range, orientation, scaling, margins) **disabled in v1** until printer-tested. | Yes (`/admin/settings` & `/admin/printers`) | **APPROVED** |
| **P1-DEC-09** | **Retention, Timeout & Retry Deadlines** (Arch §12, §15 T9/T11, §19.2, §19.6–19.8) | - Abandoned `DRAFT` expiry & temp purge: **2 hours**<br>- Unresolved `PRINT_FAILED` / `OUTCOME_UNCERTAIN` retention deadline: **48 hours**<br>- Bridge heartbeat / offline threshold: **30s / 2m**<br>- Stuck-job lease timeout: **5 minutes**<br>- Auto-retry ceiling (confirmed non-printed failures only; never on uncertain): **2 retries**<br>- Deletion retry schedule: **Up to 5 retries with exponential backoff (1m, 5m, 15m, 1h, 4h)**<br>- Minimal non-document order audit retention: **180 days** | Yes (`/admin/settings`) | **APPROVED** |

---

## Sign-Off Checklist (Phase 01 Gate)

- [x] `P1-DEC-01` approved (React 19 + Vite + TypeScript, Cloudflare Pages, Supabase).
- [x] Part B (`P1-DEC-02` to `P1-DEC-06`, `P1-DEC-09`) approved without overrides.
- [x] `P1-DEC-07` **Phase 01 rules** approved (`CEIL(total_pages / 2)` physical sheets at configured Duplex sheet rate; exact paise with no rupee rounding; unit rates configurable later in `/admin/pricing`).
- [ ] `P1-DEC-08` **hardware inventory & physical completion verification** completed (total PC count/QZ version/Bridge status, auto-discovered printer queues/driver details/connections/capabilities, and per-printer physical completion verification in `04-printer-inventory-and-hardware.md`).
- [ ] Phase 01 Final Gate sign-off (cannot pass while `P1-DEC-08` remains pending).
- *(Tracked for Phase 06, non-blocking for Phase 01: `P1-DEC-10` real Aman Computer shop address, opening hours, phone, optional verified Google Maps URL.)*
