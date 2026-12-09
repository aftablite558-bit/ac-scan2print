# AC Scan2Print — Phase 01: Customer Journey, Admin Workflow & Operational Policies

**Document Status:** Rules & Thresholds Approved (`P1-DEC-04`..`07`, `P1-DEC-09`); Hardware Inventory Pending (`P1-DEC-08`)  
**Phase:** PHASE 01 — Product Discovery and Scope Lock (Tasks 2, 6, 9)  
**Source Authorities:** Architecture MD §0, §4, §5, §8, §9, §10, §11, §12, §19.4–19.7; UI/UX MD §8, §9, §15

---

## 1. Guest Customer Journey (Scan QR -> Collect Print)

1. **QR Entry (`/quick-print`):**
   - Customer scans the Aman Computer shop QR code (or clicks `Quick Print` / `Scan & Print Now`).
   - System displays shop status (`Ready` or `Temporarily Unavailable / Maintenance`), supported formats (**PDF, JPG, PNG**), approved configurable limits (**5 files/order**, **15 MB/file**, **30 MB/order**, **100 pages/order**, **10 orders / 100 MB daily guest quota** per `P1-DEC-05`), and the privacy/automatic post-print deletion notice.
   - Server issues a short-lived anonymous guest draft/session identifier (never treated as an authenticated customer account).
2. **Upload & Server Validation (`/quick-print`):**
   - Customer selects files via native picker (`Choose Files` / `Browse Files`) or drag-and-drop. Multi-file upload is **enabled** (`P1-DEC-05`).
   - Frontend gives immediate type/size feedback; uploads transfer directly to private temporary draft storage via short-lived scoped upload intent.
   - Server validates actual magic bytes/MIME, size, PDF readability/password protection, image dimensions/orientation, runs ClamAV malware scan, extracts page count, and generates bounded preview + deletion manifest entries.
   - `Continue` activates only when at least one valid file exists.
3. **Print Setup (`/quick-print/configure`):**
   - Supported options are fetched dynamically from server/active printer configuration (never hardcode printer capabilities).
   - Customer configures: Paper Size (dynamic per active Admin-configured printers), Print Type (B&W / Colour), Sides (Single / Duplex), and Copies (`- / +`, max **50 copies** per `P1-DEC-06`). Advanced print controls (page range, orientation, scaling, margins) are **disabled in v1**.
   - **No printer name, model, or printer selector is ever shown.**
   - Server calculates authoritative quote in **exact integer paise** (no rounding to whole rupees; actual unit rates remain configurable in `/admin/pricing`).
   - **Locked Calculation Rule (`P1-DEC-07`):**
     - Single-sided physical sheets per copy: `total_pages`
     - Duplex physical sheets per copy (including odd-page documents): `CEIL(total_pages / 2)` charged at the configured Duplex sheet rate
     - Total physical sheets: `physical_sheets_per_copy * copies`
     - Line total (paise): `total_physical_sheets * configured_sheet_rate_paise` (exact paise; no rupee rounding)
     - *Symbolic Example (no invented rates):* For a **3-page** PDF printed **Duplex** with **2 copies** at a configured Duplex rate of `R` paise/sheet: `CEIL(3 / 2) = 2` physical sheets/copy × `2` copies = `4` physical sheets → `4 * R` exact paise.
   - Display clearly states: *"Quote / print-charge reference only. No payment is collected by this website."*
4. **Review & Idempotent Submit (`/quick-print/review`):**
   - Customer reviews files, page/sheet counts, print settings, quote snapshot, optional **Name** and **Phone** fields (enabled by default per `P1-DEC-04`, configurable in `/admin/settings`), shop collection instructions, and automatic deletion notice.
   - Customer clicks `Submit Print Order` (protected by client-generated idempotency key; button disabled while processing).
   - Server revalidates files, settings, and printer rule compatibility, locks an immutable quote/settings snapshot, creates the order + print job + transactional outbox event, and generates a high-entropy `public-token`.
   - **Order immediately enters the automatic print queue without Admin approval.**
5. **Tracking & Collection (`/order/[public-token]`):**
   - Customer tracks real persisted server status events:
     `Order received -> Files validated -> Queued -> Bridge received job -> Printing -> Print completion confirmed -> Documents deleted -> Ready for collection -> Collected`.
   - Customer can `Refresh Status`, `Download Order Summary` (metadata only; no document bytes), `Contact Shop`, or `Cancel Request` (only before bridge dispatch).
   - Customer collects physical printouts at Aman Computer; shop/Admin marks physical collection separately from print completion.

---

## 2. State Machines (Authoritative Definitions)

### 2.1 Order Lifecycle States (Arch §8, §19.4)
- **Happy Path:** `DRAFT -> VALIDATING -> READY_TO_SUBMIT / QUOTED -> SUBMITTED -> QUEUED -> DISPATCHED -> PRINTING -> PRINT_COMPLETED -> DOCUMENTS_PURGING -> COMPLETED`
- **Exception States:** `VALIDATION_FAILED`, `ROUTING_BLOCKED`, `BRIDGE_OFFLINE` / `BRIDGE_DISCONNECTED`, `PRINTER_OFFLINE`, `PRINT_FAILED`, `PARTIALLY_PRINTED`, `PRINT_OUTCOME_UNCERTAIN` / `OUTCOME_UNCERTAIN`, `DELETION_PENDING` / `PURGE_PENDING`, `DELETION_FAILED` / `PURGE_FAILED`, `CANCELLED`, `EXPIRED`.

### 2.2 Print Job Lifecycle States (Arch §8)
`CREATED`, `READY`, `QUEUED`, `CLAIMED`, `DISPATCHED_TO_BRIDGE`, `SUBMITTED_TO_QZ`, `PRINTING`, `COMPLETED`, `FAILED`, `TIMED_OUT`, `NEEDS_RECONCILIATION`, `CANCELLED`.

### 2.3 Separate Physical Collection Lifecycle (Arch §19.4)
`NOT_READY -> READY_FOR_COLLECTION -> COLLECTED`
- `PRINT_COMPLETED` confirms physical print completion; `COMPLETED` confirms both print completion and verified active-storage purge; `COLLECTED` is recorded only when the customer physically picks up the printout.

### 2.4 Document Deletion Lifecycle States (Arch §8)
`NOT_READY`, `PENDING`, `IN_PROGRESS`, `PURGED`, `PARTIAL_FAILURE`, `FAILED`, `RETRY_SCHEDULED`.

---

## 3. Admin Operational Workflow (One Super Admin)

1. **Routine Operations (Zero Per-Order Approval):**
   - Normal valid orders route and print automatically without Admin intervention.
   - Admin monitors `/admin` dashboard KPIs, Bridge/QZ health, and printer availability.
2. **Pre-Print Configuration:**
   - Register Windows PC via one-time Bridge pairing challenge (`/admin/print-system`).
   - Run **automatic Windows printer discovery** (`Discover Printers` via Bridge/QZ in `/admin/printers`) to import detected Windows printer queues and driver details without manual typing of printer names/models; review/verify capabilities, designate default printer, enable physical printers, and configure deterministic routing rules and explicit fallbacks.
   - Set pricing rules in exact integer paise (`/admin/pricing`), upload/retention limits (`/admin/settings`), and generate shop QR (`/admin/qr-codes`).
3. **Exception Handling & Recovery:**
   - **Routing Blocked:** Update/enable compatible printer or rule; re-evaluate queued job.
   - **Uncertain Outcome (`NEEDS_RECONCILIATION`):** Inspect physical printer tray/spooler at shop PC before taking action; mark confirmed printed (triggers purge) or trigger audited reprint if physically absent.
   - **Deletion Exception (`/admin/files`):** Inspect object-level error category (never document preview) and trigger `Retry Deletion` or `Escalate`.
   - **Collection Tracking:** Mark order `COLLECTED` when customer picks up prints at shop counter.

---

## 4. Cancellation, Partial Print, Failure & Reprint Policy

| Scenario | Locked Architecture Rule | Approved Configurable Threshold (`P1-DEC-09`) |
|---|---|---|
| **Customer Cancellation** | Allowed via `Cancel Request` **only** while order/job is not yet claimed/dispatched to the Local Print Bridge (`QUEUED` / pre-dispatch). Once claimed or dispatched, cancellation is blocked and customer sees shop contact guidance. | — |
| **Admin Cancellation** | Allowed before safe dispatch or when resolving an unrecoverable failure. Triggers purge of draft/order files per deletion policy and logs audit event with reason. | — |
| **Partial Print (Multi-file)** | Track status per file/print job (`PARTIALLY_PRINTED`). Record exact succeeded vs failed files. **Never silently reprint already-succeeded files.** Surface reconciliation action to Admin. | — |
| **Print Failure (Confirmed No Output)** | If Bridge/Spooler confirms no physical pages were produced (e.g., pre-spool error, offline before submission), mark `PRINT_FAILED`, retain files privately, alert Admin, and allow controlled retry up to ceiling. | **2 retries max**; **5-minute** stuck-job lease timeout; **48-hour** unresolved retention ceiling |
| **Uncertain Physical Outcome** | Because QZ acceptance does not guarantee physical pages emerged, any mid-print disconnect, timeout, paper jam, or ambiguous spooler result transitions job to `NEEDS_RECONCILIATION` / `PRINT_OUTCOME_UNCERTAIN`. **Never auto-retry.** Retain documents privately until Admin reconciles or retention deadline expires. | **0 auto-retries**; **48-hour** unresolved retention deadline before Admin-reviewed expiry/purge |
| **Admin-Authorized Reprint** | Restricted Admin action requiring an explicit reason and immutable audit log entry. Only permitted while documents have not yet been purged (or after Admin verifies physical failure during reconciliation). | — |
