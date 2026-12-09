# AC Scan2Print — Phase 01: Comprehensive Acceptance Criteria

**Document Status:** Partially Locked (`P1-DEC-01`..`07`, `P1-DEC-09` Approved; `P1-DEC-08` Hardware Inventory & Physical Completion Verification Pending Phase 01; `P1-DEC-10` Deferred to Phase 06)  
**Phase:** PHASE 01 — Product Discovery and Scope Lock (Task 12)  
**Source Authorities:** Architecture MD §4, §5, §8–14, §15 (Phase 01 Task 12), §17, §19; UI/UX MD §15, §18; Animation MD §17, §25

---

## 1. Public Website Acceptance Criteria

| Action / Surface | Acceptance Criteria |
|---|---|
| **Public Navigation & Routes** | All 8 public routes (`/`, `/features`, `/how-it-works`, `/pricing`, `/demo`, `/about`, `/support`, `/contact`) resolve cleanly with HTTP 200, keyboard focus states, mobile drawer support, and no horizontal overflow at 360px–1440px+. Top navbar renders the 7 approved items (`P1-DEC-03`), with `/demo` and `/contact` linked via CTAs and footer. |
| **Homepage CTAs** | `Scan & Print Now` / `Quick Print` navigates directly to `/quick-print` without waiting for hero 3D animations; `Watch Demo` opens `/demo` with clearly labelled demo data; `Get Directions` remains **disabled** until a verified shop Google Maps URL is supplied (`P1-DEC-10`, Phase 06 prerequisite). |
| **3D / Fallback Behaviour** | Core public navigation and Quick Print entry remain 100% functional if WebGL is unavailable, disabled, or `prefers-reduced-motion: reduce` is enabled. |
| **Pricing Page** | Displays Admin-configured rates (`/admin/pricing`, configurable later before launch) and optional calculator using physical-sheet duplex rules; explicitly labels amounts as a quote/print-charge reference with zero payment/checkout UI. |

---

## 2. Customer Portal Acceptance Criteria

| Action / Route | Acceptance Criteria |
|---|---|
| **QR / Quick Print Entry (`/quick-print`)** | Guest enters without login. Displays shop availability, supported formats (**PDF, JPG, PNG**), size/page limits, and privacy/auto-delete notice. Maintenance state blocks new uploads cleanly when shop/system is unavailable. |
| **`Choose Files` / Drag-and-Drop** | Both file picker and drop-zone work via mouse, touch, and keyboard. Supports multi-file upload (up to **5 files/order**) and rejects non-PDF/JPG/PNG files (including spoofed extensions), files exceeding **15 MB/file**, **30 MB/order**, **100 pages/order**, or **10 orders / 100 MB daily guest quota** (`P1-DEC-05`), password-protected PDFs, corrupt files, and malware-flagged files with plain-language inline errors. |
| **`Remove File` / `Retry Upload` / `Cancel Upload`** | `Remove File` deletes the file from the draft and active temporary storage; `Cancel Upload` aborts in-flight upload; `Retry Upload` retries failed upload without losing already-valid files. |
| **`Continue` (Upload -> Configure)** | Disabled until at least 1 valid, scanned, page-counted file exists in the draft. |
| **Print Setup (`/quick-print/configure`)** | Fetches supported options dynamically from server/active printers. Customer can adjust dynamic paper size, B&W/Colour, Single/Duplex, and copies (`- / +`, max **50 copies** per `P1-DEC-06`); advanced print controls are disabled in v1. **Zero printer names, models, or printer selectors appear.** |
| **Server Quote Calculation** | Any option or copy change triggers server-side quote recalculation in **exact integer paise** (no rounding to whole rupees). Duplex calculates `CEIL(total_pages / 2)` physical sheets per copy × copies at the Admin-configured Duplex sheet rate (`/admin/pricing`). UI clearly states no payment is collected on the website. |
| **Review & `Submit Print Order` (`/quick-print/review`)** | Displays files, settings, immutable quote snapshot, optional **Name** and **Phone** fields (`P1-DEC-04`), collection instructions, and auto-delete notice. Clicking `Submit Print Order` disables button, sends idempotency key, prevents duplicate orders on double-click/retry, creates order + print job + outbox event, and redirects to `/order/[public-token]`. **No UPI/Cash/UTR/Admin approval step exists.** |
| **Order Status (`/order/[public-token]`)** | Only accessible via high-entropy token. Timeline reflects persisted backend events only (never optimistic success). Print completion and physical collection are distinct steps. Uncertain outcomes display neutral reconciliation messaging. `Download Order Summary` exports metadata only (zero document bytes). |
| **`Cancel Request` (Customer)** | Succeeds only while job is not yet claimed/dispatched to the Bridge; triggers draft/order purge and logs state. Disabled/blocked with shop contact notice once dispatched. |

---

## 3. Admin Dashboard Acceptance Criteria

| Action / Module | Acceptance Criteria |
|---|---|
| **Super Admin Auth (`/admin`)** | Firebase Auth email/password login verifies ID token server-side against explicit Super Admin allowlist. Arbitrary Firebase accounts receive `403 Forbidden`. Expired/revoked tokens are rejected; login and privileged actions are audited. No Staff role exists. |
| **Dashboard KPIs (`/admin`)** | Displays real DB counts only (or `"No data yet"` when empty) for orders, queue, completion, failures, pending deletions, deletion failures, and Bridge/printer health. |
| **Print Orders (`/admin/orders`)** | Search/filter/paginate works. Normal valid orders print automatically without Admin approval. `Cancel` works only pre-dispatch; `Retry` works only on confirmed non-printed failures; `Reprint` requires explicit reason + audit log and is never automatic on uncertain jobs; `Mark Collected` updates collection lifecycle separately. |
| **Deletion Exceptions (`/admin/files`)** | Lists only exceptions (`PARTIAL_FAILURE`, `FAILED`, `RETRY_SCHEDULED`) with object counts/bytes and error category. **No routine document download or preview.** `Retry Deletion` re-runs idempotent purge and verifies Storage absence; `Escalate` flags persistent failure. |
| **Printers & Rules (`/admin/printers`)** | Automatically discovers Windows printer queues and driver details via Bridge/QZ (`Discover Printers`) without requiring manual typing of printer names/models; stores verified capabilities, allows Admin enable/disable + optional display name, edits/validates deterministic rules (paper, colour, duplex, priority, fallback), blocks conflicting/incompatible routing, and never sends Colour to B&W-only printer silently. |
| **QZ & Local Bridge (`/admin/print-system`)** | `Register Device` issues one-time short-lived pairing code; secret never shown again after pairing. `Revoke Device` immediately blocks job fetch/heartbeat. Diagnostics and `Test QZ Connection` report real live Bridge/QZ status. |
| **Pricing & QR (`/admin/pricing`, `/admin/qr-codes`)** | Pricing edits recalculate future quotes while preserving existing order snapshots. QR generates valid PNG/SVG pointing strictly to `/quick-print`. |
| **Reports, Notifications & Settings** | Reports filter and export CSV with quoted charges labelled strictly as quotes (never collected revenue). Notifications surface failures/offline states. Settings edits record before/after audit log entries. |

---

## 4. Local Print Bridge, QZ Tray & Purge Worker Acceptance Criteria

| Subsystem / Action | Acceptance Criteria |
|---|---|
| **Bridge Authentication & Heartbeat** | Only paired, non-revoked Bridge credentials can poll/claim assigned jobs; heartbeat updates last-seen and detected printers; stale leases trigger safe timeout/reconciliation. |
| **QZ Dispatch & Completion** | Bridge fetches only jobs assigned to its paired device, sends to exact rule-selected Windows printer via QZ Tray, and reports progress. **QZ Tray job-submitted acknowledgement is never treated as proof of physical printing.** Completion relies strictly on the per-printer verified physical confirmation policy recorded in `04-printer-inventory-and-hardware.md`; unverified/uncertain spooler/QZ states (paper-out, offline, jam, partial print) mark `NEEDS_RECONCILIATION` and retain files privately. |
| **Automatic Document Purge** | Triggered strictly by verified `PRINT_COMPLETED`. Deletes every object in the order's Deletion Manifest (originals, print-ready files, previews, thumbnails, fragments, Bridge app cache), verifies absence from active Storage, marks `PURGED`, and transitions order to `COMPLETED`. |
| **Purge Failure & Recovery** | Failed active-storage deletions retry with bounded backoff, alert Admin, keep order out of `COMPLETED` (`DELETION_FAILED` / `PURGE_PENDING`), and never fabricate deletion success. |
