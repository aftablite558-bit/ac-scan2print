# AC Scan2Print — Phase 02: Admin Interface Specification (All 11 Modules)

**Document ID:** `P2-AD-01`  
**Phase:** PHASE 02 — UX, Visual System & Component Specification (Task 04)  
**Status:** Complete (Design Only — One Super Admin Only; Preserves `P1-DEC-08` Pending Hardware Status)  
**Source Authorities:** Architecture MD §3.3, §5, §8, §10, §11, §12, §13, §14, §19.3–19.8; Phase 01 `02-sitemap-and-admin-modules.md`, `04-printer-inventory-and-hardware.md`, `05-deletion-and-retention-policy.md`; UI/UX MD §9, §16; Animation MD §6, §10

> **Role & Scope Contract:** There is **one Super Admin role only**. Never add Staff roles, multi-user role switchers, payment/UPI/UTR approvals, or routine post-purge document downloads.

---

## 1. Visual Foundation & Global Admin Patterns (`UI/UX §9`)

- **Surface Treatment:** **Material C Deep Smoked Glass** (`--color-surface-smoked: rgba(7,23,42,0.78)` with `blur(16px)` and `1px solid rgba(220,247,255,0.20)`). Zero 3D distortion behind tables, forms, or numbers (`UI/UX §9`, `Anim §6.4`).
- **Global Empty, Loading & Error States:**
  - **Empty State (`No data yet`):** Per `Arch §5.2` and `UI/UX §9 / §8.2`, unpopulated metrics and tables must show real DB empty states (`"No data yet"` or exact `0` counts)—never hardcoded fake orders or demo numbers.
  - **Loading State:** Non-shifting `LoadingSkeleton` matching exact card/table row height.
  - **Error / Network Unavailable State:** High-contrast inline alert banner with error summary, affected subsystem, and explicit `Retry` button. Never wipe unsaved filter inputs on transient poll failures.
- **Badge & Status Rule (`UI/UX §4 / §3.1`, §11):** Every operational status badge pairs a `16px` Lucide icon + semantic hue + plain text label.
- **Confirmation Dialogs (`ConfirmDialog`):** Required before destructive or physically impactful actions (`Cancel Order`, `Retry`, `Reprint` [mandatory reason input + audit log], `Revoke Device`, `Disable/Delete Printer`, `Deactivate QR`, `Escalate Deletion`).
- **Action Feedback (`ToastProvider` + Inline Audit Confirmation):** Every mutation displays clear immediate inline loading state on its trigger, followed by an explicit server-confirmed toast/banner upon completion.

---

## 2. Explicit Specification of Mandatory Operational & Exception States

The Admin interface explicitly distinguishes and visualizes all 11 required operational states (`Task 04`):

| Operational State | Primary Admin Modules | Visual Badge & Banner Treatment | Required Admin Actions & Guardrails |
|---|---|---|---|
| **1. Printer Offline (`PRINTER_OFFLINE`)** | `/admin`, `/admin/printers`, `/admin/orders`, `/admin/notifications` | Red/Amber `StatusBadge` (`WifiOff` + `Printer Offline`) + inline card banner showing `Last heartbeat` age and number of paused queued jobs waiting for that printer. | Block automatic silent downgrade (`Arch §5.6`, `§19.7`). Actions: `Enable/Disable`, `View Queue`, `Re-assign Rule`, `Run Diagnostics`. |
| **2. Bridge Disconnected (`OFFLINE` / `DEGRADED` / `UNREGISTERED` / `REVOKED`)** | `/admin`, `/admin/print-system`, `/admin/notifications`, `AdminTopbar` | Global topbar compact indicator shifts to `#FF647C` (`Bridge Offline • Last seen Xm ago`). `/admin/print-system` shows full diagnostic banner explaining no cloud jobs are dispatching. | Actions: `Reconnect` guidance, `Run Diagnostics`, `Refresh Status`, `Register Device` (if unregistered/revoked). |
| **3. Printer Discovery Results (`Discover Printers`)** | `/admin/printers`, `/admin/print-system` | Clicking `Discover Printers` opens `PrinterDiscoveryList` showing **automatically discovered Windows printer queues and driver details** returned by Bridge/QZ—requiring **zero manual typing** of printer names or models (`P1-DEC-08` auto-discovery policy). Distinguishes likely virtual queues (tagged `Verify Physical Printer`) vs enabled shop queues. | Admin can `Adopt / Enable` a discovered queue, assign an optional Admin display name, inspect driver-reported traits, or leave non-physical queues `Disabled`. |
| **4. Unknown Printer Capabilities (`P1-DEC-08` Integrity)** | `/admin/printers`, `/admin/print-system` | Unverified attributes render an explicit neutral/amber `UNKNOWN` or `NOT VERIFIED` badge (`HelpCircle` icon): e.g., `Colour: UNKNOWN`, `Auto-Duplex: UNKNOWN`, `Completion Signal: NOT VERIFIED`. **Never infer capability from printer model names (`04-printer-inventory-and-hardware.md`).** | Routing engine forbids sending `Colour` or `Duplex` jobs to a printer whose capability is `UNKNOWN` until Admin verifies and confirms `YES` during hardware validation. |
| **5. Print Queue (`CREATED`..`PRINTING`)** | `/admin`, `/admin/orders`, `/admin/printers` | Dedicated `PrintQueueTable` & queue counters showing distinct persisted lifecycle tags: `QUEUED` (Cyan), `CLAIMED` (Cyan), `DISPATCHED_TO_BRIDGE` (Cyan), `SUBMITTED_TO_QZ` (Cyan + helper tooltip *"Handed to QZ — not physical proof"*), `PRINTING` (Cyan Pulse), `COMPLETED` (Green). | Live Realtime subscription updates row status with `Refresh` fallback button. |
| **6. Stuck Jobs (`TIMED_OUT` / Stale Lease)** | `/admin`, `/admin/orders`, `/admin/notifications` | Amber/Red `ClockAlert` badge (`Stuck Job • Lease expired > 5m`) highlighting Bridge heartbeat status and elapsed time since `CLAIMED` / `DISPATCHED_TO_BRIDGE` (`P1-DEC-09` 5-min lease). | **Never silently auto-retry if QZ/spooler may have printed.** Transitions to `NEEDS_RECONCILIATION` when physical state is ambiguous. |
| **7. Failed Jobs (`PRINT_FAILED` / `FAILED`)** | `/admin`, `/admin/orders`, `/admin/notifications` | Red `XCircle` badge (`Print Failed`) + Bridge/Spooler failure reason category. Displays retry counter (`Attempt X of 2` per `P1-DEC-09`) and explicit note: *"Documents preserved privately (within 48h retention)."* | `Retry` button enabled **only** when Bridge/Spooler confirmed zero physical pages were output; otherwise Admin uses `Reprint` with mandatory audit reason. |
| **8. Uncertain Outcomes (`PRINT_OUTCOME_UNCERTAIN` / `PARTIALLY_PRINTED`)** | `/admin`, `/admin/orders`, `/admin/notifications` | High-contrast Amber `AlertTriangle` alert card (*"Outcome Uncertain — Auto-Retry & Purge Blocked"*). For multi-file `PARTIALLY_PRINTED`, displays **per-file breakdown table** showing which file IDs printed cleanly vs failed/uncertain (`Arch §19.4`). | Auto-retry and automatic purge are visibly **locked (`Blocked for safety`)** until Super Admin resolves state. |
| **9. Needs Reconciliation (`NEEDS_RECONCILIATION`)** | `/admin/orders` (`OrderDetailsDrawer`), `/admin/notifications` | Dedicated warning panel inside `OrderDetailsDrawer` requiring physical verification at Aman Computer counter before action. Provides two explicit, audited choices in `ConfirmDialog`:<br>1. `Confirm Printed Physically` *(reason logged -> triggers `PRINT_COMPLETED` & document purge)*<br>2. `Authorize Safe Reprint` *(reason required -> marks failed attempt & queues reprint only for unprinted files; never silently reprints already-succeeded files)*. | Every decision writes an immutable `admin_audit_logs` row with actor, timestamp, and reason. |
| **10. Deletion Failure (`PARTIAL_FAILURE` / `FAILED` / `DELETION_FAILED` / `RETRY_SCHEDULED`)** | `/admin`, `/admin/files`, `/admin/orders`, `/admin/notifications` | Dedicated `PurgeExceptionCard` & `/admin/files` table displaying: Order Ref, File/Object count & total bytes, Print Completion State, Deletion State badge (`RETRY_SCHEDULED [2/5]` / `FAILED`), Last Attempt timestamp, Next Backoff Window (`1m, 5m, 15m, 1h, 4h`), and Error Category (`Storage timeout`, `Object lock`, etc.). **Zero document thumbnail or download button.** | Actions: `Retry Deletion` (runs idempotent manifest purge + storage absence check), `View Deletion Log` (object key IDs & HTTP status only), `Escalate` (flags persistent failure). |
| **11. Retention & Purge Status (`NOT_READY`..`PURGED`, Deadlines)** | `/admin/orders`, `/admin/files`, `/admin/reports`, `/admin/settings` | Clear lifecycle badges on every order (`NOT_READY`, `PENDING`, `IN_PROGRESS`, `PURGED`) plus countdown indicators for active draft expiry (**2h**) and failed/uncertain unresolved retention (**48h** per `P1-DEC-09`). Settings & Files footers include honest provider backup limitation disclosure (`Arch §12`). | Completed orders clearly mark `PURGED • Verified absent from active storage` and disable any file actions while retaining minimal audit metadata for **180 days**. |

---

## 3. Module-by-Module Interface Specification (11 Modules + Login)

### 3.0 Admin Authentication Gate (`/admin` unauthenticated / `/admin/login`)
- **Fields:** Email, Password, `Show / Hide Password` toggle (`44×44px`).
- **Buttons:** `Sign In` (triggers Firebase Auth -> server ID token & Super Admin allowlist check), `Forgot Password` (if enabled), `Sign Out` (from `AdminTopbar`).
- **Error States:** Invalid credentials, unauthorized non-Super-Admin Firebase account (`403 — Access restricted to authorized Super Admin`), expired session redirect with clear prompt.

### 3.1 `/admin` — Dashboard (`Arch §5.2`, `UI/UX §9 / §8.2`)
- **8 KPI Cards (with real DB counts or `"No data yet"`):**
  1. `Orders Today` | 2. `Orders Queued` | 3. `Printing` | 4. `Completed`
  5. `Failed / Needs Attention` (clickable filter link to `/admin/orders?attention=true`) | 6. `Documents Pending Deletion` | 7. `Deletion Failures` (links to `/admin/files`) | 8. `Printer & Bridge Availability` (concise online/total summary or `PENDING DISCOVERY`).
- **7 Operational Widgets:**
  1. `SystemHealthCard` (Bridge heartbeat age, QZ Tray reachability, Active printers summary)
  2. `Live Print Queue` (active claimed/queued/printing jobs with jump-to-order link)
  3. `Recent Orders` (latest 5–10 orders, clickable rows)
  4. `Order Trend` chart (real daily counts)
  5. `Print Volume by Paper / Type` chart (A4/A3/B&W/Colour real distribution)
  6. `Document Purge Exceptions` summary card (unresolved `DELETION_FAILED` / `PARTIAL_FAILURE` count)
  7. `Recent Admin Activity` feed (latest audit entries)
- **Quick Header/Widget CTAs:** `View All Orders`, `Open Print Queue`, `Manage Printers`, `View Deletion Exceptions`, `View Reports`, `Refresh`.

### 3.2 `/admin/orders` — Print Orders (`Arch §5.3`, `UI/UX §9 / §8.3`)
- **`AdminFilterBar`:** Search (`Order Ref` / optional customer phone/name), Date range, Order status multi/select, Print type (`B&W`/`Colour`), Paper size, Attention toggle (`Needs Reconciliation` / `Failed` / `Stuck`).
- **`OrderQueueTable` Columns:** Reference (`monospace`), Created Time, Customer Details (optional name/phone or `Guest`), Files / Pages Count, Print Options (`Paper • Type • Sides • Copies`), Quoted Amount (`₹XX.XX` exact paise — labelled quote only), Order Status badge, Print Status badge, Deletion Status badge, Actions (`View`). Pagination (`20/50` rows/page + page total).
- **`OrderDetailsDrawer`:**
  - Tabs/Sections: Summary & Options | Immutable Quote Snapshot | Printer Rule Decision (`Admin-only`) | Per-File Print Job Attempts & Bridge Telemetry | Deletion Manifest Status (`NOT_READY`/`PURGED`/etc.) | Audit History.
  - Contextual Buttons:
    - `Cancel` (pre-dispatch only, requires reason confirm dialog)
    - `Retry` (enabled only if confirmed zero physical print output)
    - `Reprint` (restricted Admin action with mandatory reason input & audit log; blocked automatically after purge)
    - `Confirm Printed Physically` (reconciliation path for `NEEDS_RECONCILIATION`)
    - `Mark Collected` (updates physical `CollectionStatus` to `COLLECTED` separately from print state).
  - **Prohibition:** Zero file download/preview button once `PURGED`.

### 3.3 `/admin/customers` — Optional Customer Details (`Arch §5.4`)
- **Table Columns:** Guest Entry ID, Voluntarily Provided Name, Phone Number (masked/copyable per privacy config), Linked Orders Count, Last Order Timestamp, Actions (`View Customer`, `View Orders`).
- **Actions:** `View Customer` (detail modal showing non-document metadata of linked orders), `View Orders` (navigates to filtered `/admin/orders`), `Export` (authorized privacy-safe CSV of voluntarily submitted details only).
- **Empty State:** *"No optional customer details submitted yet."*

### 3.4 `/admin/files` — Temporary File Operations / Deletion Exceptions (`Arch §5.5`, `UI/UX §9 / §8.5`)
- **Explicit Banner:** *"Deletion Exception Monitor — This is not a document archive. Routine file browsing and downloads are disabled."*
- **Exception Table Columns:** Order Reference, File Count & Total Bytes, Processing State, Print Completion State, Deletion Status (`PARTIAL_FAILURE`, `FAILED`, `RETRY_SCHEDULED`, `PENDING`), Last Attempt & Retry Count (`e.g. 2/5`), Error Category, Actions (`Retry Deletion`, `View Deletion Log`, `Escalate`).
- **`View Deletion Log` Modal:** Displays random storage object key IDs (`obj_xxx`), step timestamps, HTTP/storage delete status, and Bridge local-cache cleanup result. Never displays thumbnails, document text, or download links.
- **Empty State (Desired Healthy State):** Green shield card *"All active document purges are up to date. Zero deletion exceptions."*

### 3.5 `/admin/printers` — Printer Management (`Arch §5.6`, `UI/UX §9 / §8.4`, `04-printer-inventory-and-hardware.md`)
- **Top Actions:** `Discover Printers` (primary Material D CTA), `Add Printer`, `Refresh`.
- **`PrinterDiscoveryList` Drawer/Panel:** Triggered by `Discover Printers` -> queries paired Local Print Bridge -> displays **detected Windows printer queues & Windows driver details** automatically without requiring manual typing (`P1-DEC-08`). Shows `Adopt / Register` button next to unconfigured queues and flags non-physical virtual queues (`Microsoft Print to PDF`, `OneNote`, etc.) with warning pills so Admin avoids registering virtual printers (`RSK-12`).
- **`PrinterStatusCard` Grid:**
  - Shows: Admin Display Name, Detected Windows Spooler/QZ Printer Name, Driver Details / Model, Connection Type (`USB`/`LAN`/`PENDING`), Supported Paper Sizes, Colour Badge (`YES`/`NO`/`UNKNOWN`), Auto-Duplex Badge (`YES`/`NO`/`UNKNOWN`), Completion Signal Status (`VERIFIED`/`NOT VERIFIED`/`UNKNOWN`), Default Badge (`YES`/`NO`/`UNCONFIRMED`), Status (`Online`/`Offline`/`Unknown`), Last Heartbeat, Active Queue Count.
  - Card Actions: `Edit` (capabilities/display name modal), `Set as Default`, `Enable / Disable`, `Test Print` (sends diagnostic test page & reports real verification result), `View Queue`.
- **`PrinterRuleEditor`:**
  - Rule Table Columns: Priority (`1, 2, 3...`), Paper Size, Print Type (`B&W`/`Colour`), Sides (`Single`/`Duplex`), Assigned Printer, Optional Explicit Fallback, Enabled Toggle, Actions (`Edit Rule`, `Disable Rule`).
  - Toolbar Buttons: `Add Rule`, `Set Priority`, `Validate Rules` (runs conflict/ambiguous/incompatible capability check — e.g. blocks assigning `Colour` rule to `B&W` or `UNKNOWN` printer), `Save Rules`.

### 3.6 `/admin/print-system` — QZ Tray & Local Bridge (`Arch §5.7`, `§11`, `UI/UX §9 / §8.4`)
- **Status Panels:**
  - **`BridgeHealthCard`:** Connection Badge (`ONLINE` / `DEGRADED` / `OFFLINE` / `UNREGISTERED` / `REVOKED`), Last Heartbeat timestamp, Registered Windows Device record (e.g. `PC-01` OS `Windows 11 Home Single Language, 64-bit` / `Intel i5-12450H, 16 GB RAM`, Bridge status `PENDING` until paired), Detected Printers count, Last Successful Job timestamp, Pending/Failed Jobs count.
  - **`QzTrayStatus` Card:** Reachable / Unreachable badge, Installed QZ Tray Version (`PENDING` until reported by paired Bridge), Certificate / Trust Status (noting proposed self-managed root cert status), `Test QZ Connection`, `Run Diagnostics`, `Reconnect`.
- **`DevicePairingPanel`:**
  - `Register Device`: Generates one-time short-lived pairing challenge code with countdown timer (explicit notice: *"Device credential is stored securely on the Windows PC and will never be displayed again after pairing."*).
  - `Revoke Device`: Destructive confirm dialog revoking device immediately (`Arch §11`).
- **`DiagnosticsPanel` & Logs:** `View Logs` displays structured non-document Bridge/QZ events (heartbeats, lease claims, QZ error codes — zero file contents).

### 3.7 `/admin/pricing` — Pricing Management (`Arch §5.8`, `P1-DEC-07`)
- **Rule Cards / Table (`PricingRuleCard`):**
  - Displays: Paper Size, Print Type (`B&W`/`Colour`), Side Mode (`Single-Sided`/`Duplex`), Billing Unit (`Per Physical Sheet`), Amount in exact integer paise + rupee display (e.g. `[Configured Rate — Paise]`), Effective Date, Active Status badge (`Active`/`Disabled`).
  - Note Banner: *"Exact paise rules locked (no rupee rounding). Odd-page Duplex charges CEIL(total_pages / 2) physical sheets. Quote is print-charge reference only."*
- **Actions:** `Add Price`, `Edit`, `Activate` / `Disable`, `Save Changes`, plus **`Preview Calculation`** interactive sandbox panel verifying sample sheet/copy quotes without touching live orders.

### 3.8 `/admin/qr-codes` — QR Management (`Arch §5.9`)
- **`QrCodeCard`:** Crisp high-contrast SVG QR code preview (white quiet zone for reliable scanning) encoding strictly the public `/quick-print` URL (`?qr=<token>` — never `/admin/*`), Destination URL text, Active/Inactive badge, Creation Date.
- **Buttons:** `Generate QR`, `Download PNG`, `Download SVG`, `Copy Link`, `Regenerate` (warns in confirm dialog that old QR link will deactivate), `Deactivate`.

### 3.9 `/admin/reports` — Reports & Analytics (`Arch §5.10`, `UI/UX §9 / §8.2`)
- **Filter Strip:** Date range picker, Status, Printer (Admin-only), Paper size + `Apply Filters`, `Reset Filters`, `Export CSV`, `Print Report`.
- **Report Views (Real DB values only; `"No data yet"` when empty):**
  - Quoted Print Charges total (**strictly labelled *"Quoted Print Charges (Reference Only — Not Collected Revenue)"***)
  - Orders by Date chart
  - Print Volume by Paper / Print Type chart
  - Completed / Failed / Uncertain Jobs breakdown
  - Printer Utilization chart (handles `UNKNOWN`/unpaired state gracefully)
  - Average Queue & Print Duration
  - Document Deletion Success / Failure Rate chart

### 3.10 `/admin/notifications` — Notifications (`Arch §5.11`)
- **8 Event Categories with Severity Badges:**
  - Info (`#19D9F2`): `New order`
  - Warning (`#FFBE55`): `Printer offline`, `Queue stalled`, `Print outcome uncertain`
  - Critical (`#FF647C`): `Bridge disconnected`, `File processing failed`, `Print job failed`, `Document deletion failed`, `Repeated deletion retry failure`
- **Actions:** Category & Unread filters, `Mark Read` per item, `Mark All Read`, `Open Related Order` (navigates directly to `/admin/orders` drawer or `/admin/files`), `Configure Alerts` modal (alert thresholds & in-app preferences).

### 3.11 `/admin/settings` — Settings & Activity Logs (`Arch §5.12`)
- **8 Settings Sections:**
  1. `Shop Profile & Hours` (`Aman Computer` details, hours, support contact, verified Google Maps URL for `P1-DEC-10`)
  2. `Supported File Types & Limits` (`PDF, JPG, PNG` default lock; 5 files / 15MB file / 30MB order / 100 pages / 10 orders & 100MB daily guest quota)
  3. `Upload Retention & Draft Expiry` (2h draft expiry, 48h failed/uncertain deadline, 180d minimal metadata retention)
  4. `Print Limits & Optional Customer Fields` (Max 50 copies, optional Name/Phone toggle, disabled v1 advanced controls flag)
  5. `Customer-Facing Notices` (Maintenance mode toggle/message, privacy & backup-limitation copy, collection instructions)
  6. `Automatic Deletion Policy` (Strict purge trigger rules, 5 retry attempts + exponential backoff summary)
  7. `Notification Preferences` (Stalled queue minutes, heartbeat offline threshold 2m, critical alert badges)
  8. `Security Settings` (Super Admin allowlist email display [read-only/protected], session expiry hours, Turnstile enforcement toggle)
  - Actions: `Save Settings` (writes before/after audit record).
- **`AuditLogTable`:**
  - Columns: Timestamp, Actor (`Super Admin` / `System Worker`), Action, Target Entity, Reason, `View Details` (opens before/after JSON diff modal), `Export Logs`. Zero document bytes or file contents logged.
