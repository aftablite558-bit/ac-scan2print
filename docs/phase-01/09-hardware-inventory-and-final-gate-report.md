# AC Scan2Print — Phase 01: Hardware Inventory & Final Gate Audit Report

**Phase:** PHASE 01 — Product Discovery and Scope Lock (`ACTIVE_PHASE = 1`)  
**Gate Status:** **NOT PASSED — PARTIALLY COMPLETE (`P1-DEC-08` Explicitly Pending; All Non-Hardware Phase 01 Tasks Complete)**  
**Source Authorities:** Architecture MD §0, §0.1, §5.6, §10, §11, §15 (Phase 01), §19; UI/UX MD §1, §3; Animation MD §0, §10, §16

---

## 1. Shop Windows PC Inventory Status (`P1-DEC-08`)

- **Status:** **Partially Recorded / Explicitly Pending (`P1-DEC-08`)**
- **Preserved Hardware & Architecture Decisions:**
  - **`PC-01` OS & Hardware:** `Windows 11 Home Single Language, 64-bit`; `Intel i5-12450H, 16 GB RAM`.
  - **Local Connectivity Layer:** Node.js + TypeScript Windows Local Print Bridge (WinSW Windows service target) + existing QZ Tray installation (`04-printer-inventory-and-hardware.md` §1).
  - **Proposed QZ Certificate Approach:** **Self-managed root certificate** (free-first default, subject to implementation and security verification).
- **Still Pending (Not Fabricated):**
  - Total number of shop Windows PCs.
  - PC name / location, installed QZ Tray version, and Local Print Bridge installation status.

---

## 2. Actual Printer Inventory & Discovery Status (`P1-DEC-08`)

- **Status:** **Discovery Approach Locked / Physical Inventory Explicitly Pending (`P1-DEC-08`)**
- **Locked Onboarding Approach:**
  - **Automatic Windows printer discovery** via Local Print Bridge + QZ Tray (`Discover Printers` in `/admin/printers`), capturing detected Windows printer queues and driver details without requiring manual typing of printer names/models.
  - Customer never selects or sees a printer; deterministic server-side routing matches verified printer capabilities (`04-printer-inventory-and-hardware.md` §3).
- **Still Pending (Not Fabricated):**
  - Active physical printer count, detected Windows printer queues and driver details captured from live shop host, active `USB`/`LAN` connections, supported paper sizes, verified Colour (`UNKNOWN`) and Auto-Duplex (`UNKNOWN`) support, max concurrent jobs, and default printer (`UNCONFIRMED`).

---

## 3. Physical Print Completion Verification Status (`P1-DEC-08`)

- **Status:** `NOT VERIFIED` / `UNKNOWN` (Explicitly Pending)
- **Locked Policy Rules:**
  - QZ Tray `job submitted` acknowledgement is **never** treated as proof of successful physical printing.
  - Ambiguous/unverified outcomes transition to `NEEDS_RECONCILIATION` / `PRINT_OUTCOME_UNCERTAIN` and block auto-retry and document deletion.
- **Unverified Per-Printer Signals:**
  - Windows Spooler completion reporting (`NOT VERIFIED`)
  - QZ Tray job acknowledgement (`NOT VERIFIED` — dispatch handoff only)
  - Paper-out detection (`UNKNOWN`)
  - Offline detection (`UNKNOWN`)
  - Paper-jam detection (`UNKNOWN`)
  - Partial-print detection (`UNKNOWN`)
  - Actual physical completion confirmation (`NOT VERIFIED`)

---

## 4. Completed Non-Hardware Phase 01 Decisions & Deliverables

All Phase 01 tasks and deliverables independent of `P1-DEC-08` are **complete and locked**:
- **Framework & Hosting (`P1-DEC-01`):** `React 19 + Vite + TypeScript` in this repository, Cloudflare Pages frontend, Supabase backend (PostgreSQL, Private Storage, Realtime, Edge Functions) + Firebase Auth (Super Admin only).
- **Sitemap & Navigation (`P1-DEC-02`, `P1-DEC-03`):** 8 public routes, 4 customer routes, 11 dedicated `/admin/*` sub-routes with sidebar; 7 top-navbar items (`/demo` and `/contact` via CTAs/footer).
- **Customer Guest Flow & Optional Details (`P1-DEC-04`):** Guest flow locked; optional Name & Phone enabled by default on `/quick-print/review` (Admin-configurable).
- **Formats, Limits & Quotas (`P1-DEC-05`):** PDF/JPG/PNG only; multi-file enabled; max 5 files/order, 15 MB/file, 30 MB/order, 100 pages/order, 10 orders / 100 MB daily guest quota.
- **Print Options (`P1-DEC-06`):** Dynamic paper sizes from active printers; B&W/Colour & Single/Duplex per printer capability; max 50 copies; advanced print controls disabled in v1.
- **Pricing Rules (`P1-DEC-07`):** Odd-page Duplex billed at `CEIL(total_pages / 2)` physical sheets at configured Duplex sheet rate; exact integer paise (no rupee rounding); actual unit rates configurable in `/admin/pricing`.
- **Zero-Payment Contract:** No UPI, cash, UTR, payment gateway, or payment approval anywhere in the product.
- **Cancellation, Failure, Purge & Retention (`P1-DEC-09`):** Immediate verified active-storage purge upon `PRINT_COMPLETED`; 2h abandoned draft expiry; 48h unresolved failed/uncertain retention; 5-min stuck-job lease; 2 auto-retries on confirmed non-printed failures (0 on uncertain); 5 deletion retries with exponential backoff (1m–4h); 180d minimal metadata audit retention.
- **Risk Register & Acceptance Criteria:** All 12 risks (`RSK-01`–`RSK-12`) and action-level acceptance criteria (including automatic Windows printer discovery) documented.
- **Deferred to Phase 06:** `P1-DEC-10` (real shop address, opening hours, phone, optional verified Google Maps URL; `Get Directions` stays disabled until supplied).

---

## 5. Task-by-Task Phase 01 Completion Table (Architecture MD §15)

| # | Architecture Phase 01 Task | Required Decision / Scope | Current Status | Evidence / Document Reference | Remaining Dependency | Blocks Phase 01 Gate? |
|---|---|---|---|---|---|---|
| 1 | Confirm sitemap and Admin modules vs tabs | `P1-DEC-02`, `P1-DEC-03` | **Completed** | `02-sitemap-and-admin-modules.md`, `08-owner-decision-sheet.md` | None | **No** |
| 2 | Confirm guest journey and optional customer details | Guest flow + `P1-DEC-04` | **Completed** | `03-customer-journey-and-admin-workflow.md` §1, `08-owner-decision-sheet.md` | None | **No** |
| 3 | Confirm allowed formats and file-size limits | `P1-DEC-05` | **Completed** | `01-prd-and-scope-lock.md`, `03-customer-journey-and-admin-workflow.md`, `07-acceptance-criteria.md`, `08-owner-decision-sheet.md` | None | **No** |
| 4 | Confirm paper sizes, copy limits, colour and duplex support | `P1-DEC-06` | **Completed** | `01-prd-and-scope-lock.md`, `03-customer-journey-and-admin-workflow.md`, `04-printer-inventory-and-hardware.md`, `08-owner-decision-sheet.md` | None | **No** |
| 5 | Lock duplex billing as per physical sheet and define the quote rounding rule | `P1-DEC-07` | **Completed** | `01-prd-and-scope-lock.md`, `03-customer-journey-and-admin-workflow.md`, `07-acceptance-criteria.md`, `08-owner-decision-sheet.md` | None *(rates configurable in `/admin/pricing`)* | **No** |
| 6 | Confirm website only calculates/stores quote reference; no payment collection or verification | Zero-payment lock | **Completed** | `01-prd-and-scope-lock.md` §2 #3–4, `02-sitemap-and-admin-modules.md`, `07-acceptance-criteria.md` | None | **No** |
| 7 | Inventory printers and capabilities | `P1-DEC-08` (Auto-discovery approach locked; physical inventory pending) | **Pending (`P1-DEC-08`)** | `04-printer-inventory-and-hardware.md` §2, §5 | Auto-discovered queues/driver details, connections, verified capabilities, default printer | **Yes** |
| 8 | Confirm number of shop PCs/print devices | `P1-DEC-08` (`PC-01` OS/CPU/RAM & cert approach recorded; count/QZ/Bridge pending) | **Pending (`P1-DEC-08`)** | `04-printer-inventory-and-hardware.md` §1, §5 | Total PC count, PC name/location, QZ Tray version, Bridge installation status | **Yes** |
| 9 | Define cancellation, partial print, failure and reprint policy | Policy + `P1-DEC-09` | **Completed** | `03-customer-journey-and-admin-workflow.md` §4, `08-owner-decision-sheet.md` | None | **No** |
| 10 | Define successful-print confirmation method for each actual printer | `P1-DEC-08` (Non-QZ-proof policy locked; per-printer verification pending) | **Pending (`P1-DEC-08`)** | `04-printer-inventory-and-hardware.md` §4, §5 | Per-printer physical completion verification statuses | **Yes** |
| 11 | Define immediate post-print purge and unresolved-job retention policy | Purge pipeline + `P1-DEC-09` | **Completed** | `05-deletion-and-retention-policy.md`, `08-owner-decision-sheet.md` | None | **No** |
| 12 | Write acceptance criteria for every action | Action-level acceptance criteria | **Completed (Non-Hardware)** / **Hardware Rows Dependent on `P1-DEC-08`** | `07-acceptance-criteria.md` | Populates hardware-verified criteria once `P1-DEC-08` resolves | **Gate Sign-Off Dependent** |

---

## 6. Exact Remaining Requirements for Phase 01 Sign-Off

The **only** remaining blocker for passing the Phase 01 Gate is **`P1-DEC-08`** (Tasks 7, 8, 10, and hardware-dependent sign-off in Task 12):
1. Confirm shop PC count, PC name/location, installed QZ Tray version, and Local Print Bridge installation status (`PC-01`+ — preserving `Windows 11 Home Single Language, 64-bit` and `Intel i5-12450H, 16 GB RAM`).
2. Capture/populate detected Windows printer queues and driver details via automatic Windows printer discovery, along with active `USB`/`LAN` connections, verified capabilities (`Colour`, `Auto-Duplex`, paper sizes, max concurrent jobs), and default printer selection.
3. Verify and record each printer's physical completion and error-reporting signals (`VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED`).

---

## 7. Final Phase 01 Gate Status

- **Phase 01 Gate Passed?** **NO (Explicitly NOT PASSED while `P1-DEC-08` remains pending)**
- **Phase Status:** `PARTIALLY COMPLETE`
- **Phase Isolation:** `ACTIVE_PHASE = 1` preserved; no application code, database migrations, UI, or configuration changes made; Phase 02 and Phase 03 not started.
