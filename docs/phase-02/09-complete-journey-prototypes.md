# AC Scan2Print — Phase 02: Complete End-to-End Journey Prototypes

**Document ID:** `P2-JP-01`  
**Phase:** PHASE 02 — UX, Visual System & Component Specification (Task 09)  
**Status:** Complete (Design Prototypes & Low-Fidelity/Screen-State Blueprints Across All 8 Critical Journeys)  
**Source Authorities:** Architecture MD §4, §5, §8–12, §15 (Phase 02 Tasks 7–8), §16, §19.4–19.7; Phase 01 `03-customer-journey`, `04-printer-inventory`, `05-deletion-and-retention-policy`; UI/UX MD §7, §8, §9, §15, §16; Animation MD §6, §10

> **Sample Data & Integrity Notice:** Every order ID, filename, quote amount, rate, queue entry, and timestamp below is explicitly labelled **`SAMPLE DATA (NON-PRODUCTION)`**. Zero real customer PII, fabricated testimonials, verified hardware printer models (`P1-DEC-08` pending), or Phase 06 shop contact details (`P1-DEC-10` deferred) are invented.

---

## Prototype 1: Public Website Journey (`/` -> `/features` -> `/pricing` -> `/demo` -> `/contact` -> `/quick-print`)

**Goal:** Visitor discovers AC Scan2Print, checks transparent pricing & privacy guarantees, previews the flow on `/demo`, and enters `/quick-print`.

```text
+-----------------------------------------------------------------------------------+
| [AC Scan2Print Logo]   [Home*] Features  How It Works  Pricing  About  Support  [Quick Print >] |
+-----------------------------------------------------------------------------------+
| (Left 54% DOM Content)               | (Right 46% HeroQuickPrintPreview [SGC-PANEL]) |
| INSTANT DOCUMENT PRINTING            | +-----------------------------------------+ |
| Scan. Upload.                        | | Quick Print   [1.Upload->2->3->4]       | |
| Print. Instantly.                    | | +-------------------------------------+ | |
| A fast, simple and automated         | | |  [PDF]    [JPG]    [PNG]   (TILES)  | | |
| document printing service at your    | | |   Drop files or start quick print   | | |
| local shop.                          | | |     [ Choose Files -> Quick Print ] | | |
|                                      | | +-------------------------------------+ | |
| [ Scan & Print Now > ]  [Watch Demo] | | PDF, JPG, PNG • Max 15MB • Auto-purged| |
+--------------------------------------+ +-----------------------------------------+ |
| (Behind: 3D Crystal/Liquid Glass Showcase [HERO-01] + 2 periphery GlassOrbs)       |
+-----------------------------------------------------------------------------------+
| TRUST STRIP: [Fast Printing] [Secure & Private] [PDF/JPG/PNG Only] [Auto-Cleanup] |
+-----------------------------------------------------------------------------------+
```

1. **Step 1 (`/`):** User lands on `/` (`PublicNavbar` active cyan pill on `Home`). `Scan & Print Now` and Hero `Choose Files -> Quick Print` remain immediately clickable without waiting for 3D scene entrance (`Anim §13.3`).
2. **Step 2 (`/features` & `/how-it-works`):** User reviews 4-step `HowItWorksTimeline` (`Scan QR` -> `Upload` -> `Set Options` -> `Print & Purge`). Copy explicitly emphasizes server-side validation, automatic printer routing (no customer printer selection), and post-print purge.
3. **Step 3 (`/pricing`):** User enters **`SAMPLE DATA`**: `5 pages`, `A4`, `Black & White`, `Double-Sided (Duplex)`, `2 copies` into `PricingCalculator`. Calculator applies `CEIL(5 / 2) = 3` physical sheets/copy × `2` = `6` physical sheets × `[Admin Configured Rate — Sample ₹R/sheet]` in exact paise, paired with *"Quote / print-charge reference only — no payment collected on this website."*
4. **Step 4 (`/demo`):** Accessed via Hero `Watch Demo` or Footer (`P1-DEC-03`). Displays prominent banner: `DEMO MODE — SAMPLE DATA ONLY` cycling through simulated Upload -> Options -> Review -> Persisted Status/Purge screens.
5. **Step 5 (`/contact` & Entry):** Accessed via Footer or Support CTA. Displays `[Aman Computer Address — Pending Phase 06]`, `[Opening Hours — Pending Phase 06]`, and `[Get Directions (Disabled until verified Maps URL supplied)]`. Clicking `Quick Print` transitions cleanly into `/quick-print`.

---

## Prototype 2: Complete QR-to-Print Customer Journey (`/quick-print` -> `/configure` -> `/review`)

**Goal:** Walk-in customer scans shop QR on a `390px` mobile phone or desktop, uploads multi-file PDF/JPG documents (handling one invalid file safely), inspects exact-paise Duplex quote, optionally enters Name/Phone, and submits idempotently.

### Screen Sequence (`SAMPLE DATA`):
1. **Stage A (`/quick-print` — Shop Ready + Empty -> Multi-File Upload + Validation Error Recovery):**
   - Header: `Step 1 of 4 • Upload` | Shop Status: `Ready` (`#36D69A`). Limits: `PDF, JPG, PNG • Up to 5 files • 15 MB/file • 30 MB/order • 100 pages`.
   - Customer taps `Choose Files` (`FileDropzone`) and selects 2 files (`SAMPLE DATA`):
     - `locked_form.pdf` (`1.4 MB`) -> Uploads `100%` -> `VALIDATING` -> **`VALIDATION_FAILED`**: Inline `#FF647C` card: *"Password-protected PDFs cannot be printed automatically. Remove password and re-upload."* + `[Remove File]`.
     - `sample_assignment.pdf` (`2.1 MB`) -> Uploads `100%` -> `VALIDATING` (ClamAV clean, page count = **3 pages**) -> **`Ready (3 pages)`** (`#36D69A` badge) + `[Preview]` + `[Remove]`.
   - Customer removes `locked_form.pdf`. Valid draft remains preserved (`1 valid file, 3 pages`). `Continue` enables (`#19D9F2`).
2. **Stage B (`/quick-print/configure` — Dynamic Options + Live Quote):**
   - Customer taps `[Preview]` -> `FilePreviewDialog` opens showing Page `1 / 3` via PDF.js + notice *"Preview for layout check"*. Closes modal (`Esc` or `Close`).
   - Controls displayed (**Zero printer names/selectors; zero v1 disabled controls**):
     - **Paper Size:** `A4 [Selected]` (dynamic active sizes from server)
     - **Print Type:** `Black & White [Selected]` | `Colour`
     - **Print Sides:** `Single-Sided` | `Double-Sided (Duplex) [Selected]` (*"Counts CEIL(pages / 2) physical sheets"*)
     - **Copies:** `[−] 2 [+]` (min `1`, max `50`)
   - **`QuoteSummary` (Live Server Calculation — `SAMPLE DATA`):**
     - Pages: `3 pages` | Copies: `2` | Formula: `CEIL(3 / 2) = 2 sheets/copy × 2 copies = 4 physical sheets`
     - Rate (`Sample Admin Config`): e.g. `250 paise (₹2.50) / Duplex sheet` -> Exact total: **`1000 paise` (`₹10.00`)**
     - Notice: *"Quote / print-charge reference only. No payment is collected by this website."*
   - Customer clicks `Continue to Review`.
3. **Stage C (`/quick-print/review` — Review & Idempotent Submit):**
   - Shows `sample_assignment.pdf (3 pages)`, `A4 • Black & White • Duplex • 2 copies (4 physical sheets)`, `₹10.00 (Quote Reference)`.
   - Optional fields (`P1-DEC-04`): `Your Name (Optional)`: `"Rohan (Sample)"`, `Phone Number (Optional)`: `"98XXXXXXXX"`.
   - `AutoDeleteNotice`: Documents deleted from active storage after confirmed print completion; backup retention caveat stated clearly.
   - Customer taps **`Submit Print Order`** -> Button disables (`"Submitting order..."`), sends client idempotency key `idem_9c2a...` -> Server revalidates, locks snapshot, creates order + automatic print job (`QUEUED`), and redirects to `/order/tok_sample_8f3a9c...`. **Zero payment modal; zero Admin approval wait.**

---

## Prototype 3: Customer Order Tracking Journey (`/order/[public-token]`)

**Goal:** Customer watches honest server-driven progression until confirmed completion, verified document deletion, and separate counter collection.

```text
+---------------------------------------------------------------------------+
| ORDER #AC-S2P-0421 (SAMPLE DATA)    [ Refresh Status ] [ Download Summary ]|
| Collection Status: [ READY FOR COLLECTION — Pick up at Aman Computer ]    |
+---------------------------------------------------------------------------+
| STATUS TIMELINE (Persisted Server Events Only)                            |
|  (✓) 10:42:05  Order Received                                             |
|  (✓) 10:42:06  Files Validated (1 file, 3 pages)                          |
|  (✓) 10:42:07  In Print Queue                                             |
|  (✓) 10:42:09  Sent to Shop Print System (QZ accepted — verified wait)    |
|  (✓) 10:42:18  Print Completion Confirmed (Verified physical print)       |
|  (✓) 10:42:21  Documents Purged (All source & derived files removed)      |
+---------------------------------------------------------------------------+
| Quote / Print-Charge Reference: ₹10.00 (Not a payment receipt)            |
| Print Settings: A4 • Black & White • Duplex • 2 copies (4 physical sheets)|
| [ Cancel Request ] -> Disabled ("Already sent to shop print system")      |
+---------------------------------------------------------------------------+
```

1. **Pre-Dispatch Cancellation Path (Alternate Branch):** While state is still `QUEUED` (not yet `CLAIMED`/`DISPATCHED`), customer taps `Cancel Request` -> `ConfirmDialog` confirms cancellation -> Order becomes `CANCELLED`, queued job cancelled cleanly, and draft files enter purge pipeline.
2. **Normal Completion & Separate Collection:**
   - At `SUBMITTED_TO_QZ`, UI honestly displays `"Sent to Shop Print System (Awaiting print confirmation)"` (`#19D9F2` cyan `Send` icon)—never premature green completion.
   - Once hardware completion signal verifies `PRINT_COMPLETED`, node 5 turns Green (`#36D69A`), purge worker deletes manifest objects and verifies absence -> Node 6 turns Green (`Documents Purged`), and `Order` becomes `COMPLETED`.
   - Top `CollectionStatus` card switches to `READY_FOR_COLLECTION`. Later, when customer picks up printouts at shop counter and Admin clicks `Mark Collected`, `CollectionStatus` updates independently to `COLLECTED`.
   - `Download Order Summary` downloads a metadata-only summary (`#AC-S2P-0421`, settings, `₹10.00` quote ref, purge timestamp — zero file bytes).

---

## Prototype 4: Super Admin Operational Journey (`/admin` Setup & Routine Flow)

**Goal:** Single Super Admin authenticates, runs automatic Windows printer discovery without manual typing, sets rules/pricing/QR, and marks physical counter collection.

1. **Auth (`/admin` Login Gate):** Super Admin signs in via Firebase Email/Password -> Server verifies ID token against Super Admin allowlist -> Opens `/admin` Dashboard (`AdminShell`, Smoked Glass). Zero Staff switcher.
2. **Dashboard (`/admin`):** Reads 8 live KPI cards (e.g., `Orders Today: 14`, `Queued: 1`, `Printing: 0`, `Completed: 12`, `Needs Attention: 1`, `Pending Deletion: 0`, `Deletion Failures: 0`, `Bridge & Printers: Online / Pending Discovery` — **`SAMPLE DATA`**; shows `"No data yet"` if fresh DB).
3. **Auto-Discovery (`/admin/printers`):** Admin clicks `Discover Printers` -> `PrinterDiscoveryList` imports detected Windows printer queues & driver details automatically (zero manual typing):
   - Sample Discovered Row: `[Auto-Discovered Queue ID — e.g. Queue_01]` | Driver: `[Windows Driver Metadata]` | `Colour: UNKNOWN` | `Auto-Duplex: UNKNOWN` | `Completion Signal: NOT VERIFIED` (`P1-DEC-08` preserved cleanly).
   - Admin assigns optional friendly label, tests/verifies capabilities before enabling routing rules, clicks `Validate Rules` -> `Save Rules`.
4. **Pricing & QR (`/admin/pricing`, `/admin/qr-codes`):** Sets exact-paise sheet rates -> Generates Shop QR pointing strictly to `/quick-print` -> `Download SVG`.
5. **Counter Pickup (`/admin/orders`):** Opens completed order `#AC-S2P-0421` in `OrderDetailsDrawer` -> Clicks `Mark Collected` -> Collection state moves `READY_FOR_COLLECTION` -> `COLLECTED`, audit log recorded.

---

## Prototype 5: Print Queue Management Journey (`/admin/orders` & `/admin`)

**Goal:** Super Admin monitors active queue progression and resolves a `TIMED_OUT` stale-lease stuck job (> 5 minutes) or pre-dispatch cancellation.

1. **Queue View (`/admin/orders`):** Filters by `Order Status = QUEUED / DISPATCHED / PRINTING` + `Paper = A4`.
2. **Stuck Job Detection (`P1-DEC-09` 5-min Lease):** Sample Order `#AC-S2P-0425` stays `CLAIMED` for `05m 14s` without heartbeat completion -> Queue watchdog transitions job to `TIMED_OUT` / `NEEDS_RECONCILIATION` and raises a critical Warning alert in `AdminTopbar` + `/admin/notifications`.
3. **Pre-Dispatch Cancellation:** For a queued order `#AC-S2P-0426` (`QUEUED`, un-claimed), Admin opens `OrderDetailsDrawer` -> clicks `Cancel` -> enters mandatory reason in `ConfirmDialog` (`"Customer requested cancellation at counter"`) -> job cancelled, files queued for purge, audit log saved.

---

## Prototype 6: Printer & Bridge Offline Recovery Journey (`/admin/print-system` & `/admin/printers`)

**Goal:** Shop Windows PC loses connectivity or a printer goes offline; Admin diagnoses, re-pairs or revokes if needed, and restores queue dispatch without job loss.

1. **Incident Alert:** `BridgeHealthCard` and `AdminTopbar` switch to `#FF647C` `Bridge Offline • Last heartbeat 2m 40s ago` (`P1-DEC-09` 2m offline threshold). Active queued orders show `BRIDGE_DISCONNECTED` / `PRINTER_OFFLINE` honestly; customer files remain retained privately in Supabase Storage (`> 0` data loss).
2. **Diagnosis (`/admin/print-system`):** Admin opens `DiagnosticsPanel` (`PC-01`: `Windows 11 Home Single Language, 64-bit` / `Intel i5-12450H, 16 GB RAM`; QZ status `Unreachable`) and clicks `View Logs` -> sees outbound WebSocket drop/WinSW restart message.
3. **Recovery / Re-Pairing:**
   - **Scenario A (Temporary Disconnect):** Admin restarts shop internet / QZ Tray -> clicks `Test QZ Connection` & `Refresh Status` -> Bridge heartbeat resumes (`ONLINE`), queued jobs resume dispatching safely after lease reconciliation.
   - **Scenario B (Compromised/Replaced PC Credential):** Admin clicks `Revoke Device` -> `ConfirmDialog` revokes token immediately -> clicks `Register Device` -> enters short-lived one-time pairing challenge on Windows Bridge service -> new device credential stored locally (hidden from UI after pairing).
4. **Printer Offline Recovery (`/admin/printers`):** For `PRINTER_OFFLINE` + `ROUTING_BLOCKED`, Admin turns printer on / reconnects USB-LAN, clicks `Refresh` -> `Test Print` -> updates rule/status -> blocked queued job automatically resumes routing.

---

## Prototype 7: Failed & Uncertain Print Recovery Journey (`/admin/orders` Reconciliation)

**Goal:** Safely differentiate confirmed zero-output failures (`PRINT_FAILED`, eligible for retry) from physically ambiguous outcomes (`PRINT_OUTCOME_UNCERTAIN` / `PARTIALLY_PRINTED` -> `NEEDS_RECONCILIATION`, auto-retry & purge blocked).

1. **Case A — Confirmed Non-Printed Failure (`PRINT_FAILED`):**
   - Sample Order `#AC-S2P-0430` (`2 files`) failed *before* spooler handoff (`Bridge error: Spooler unavailable prior to submit`). Attempt `1 of 2` auto-retry also fails cleanly -> Job pauses at `PRINT_FAILED`.
   - Admin resolves printer issue, opens `OrderDetailsDrawer`, verifies `Confirmed 0 physical pages output`, clicks `Retry` -> `ConfirmDialog` logs Admin trigger and re-queues safely.
2. **Case B — Ambiguous / Partial Outcome (`PARTIALLY_PRINTED` & `NEEDS_RECONCILIATION`):**
   - Sample Order `#AC-S2P-0431` (`File 1: notes.pdf`, `File 2: cover.jpg`). `File 1` reports `COMPLETED`; `File 2` disconnects mid-QZ-spool -> Order enters `PARTIALLY_PRINTED` / `NEEDS_RECONCILIATION`.
   - **`OrderDetailsDrawer` Behaviour:**
     - Prominent Amber Reconciliation Banner: *"Auto-retry and document purge are BLOCKED. Inspect physical output tray at shop counter before acting."*
     - Per-file table shows `File 1: COMPLETED` (reprint locked by default so already-printed file is not duplicated) and `File 2: NEEDS_RECONCILIATION`.
     - **Path 1 (Paper IS in tray):** Admin selects `Confirm Printed Physically` for `File 2` + reason `"Physically verified 2 copies in tray"` -> emits `PRINT_COMPLETED`, triggers active storage purge, moves order to `COMPLETED`.
     - **Path 2 (Paper JAMMED / Missing):** Admin selects `Authorize Safe Reprint (File 2 only)` + mandatory reason `"Paper jam cleared after page 1; File 1 intact"` -> audits decision and queues **only `File 2`** (`Arch §19.4`).
     - *(If unresolved past **48 hours** [`P1-DEC-09`]: retention job flags expiry review/purge and logs minimal audit outcome.)*

---

## Prototype 8: Document Deletion Exception Handling Journey (`/admin/files`)

**Goal:** Recover cleanly when active storage deletion fails after `PRINT_COMPLETED`, ensuring zero premature `COMPLETED` status and zero exposed file downloads/previews.

```text
+-----------------------------------------------------------------------------+
| TEMPORARY FILE OPERATIONS / DELETION EXCEPTIONS     [/admin/files]          |
| [!] Operational Exception Module Only — Not a document archive.             |
|     Routine document downloads and previews are disabled for privacy.       |
+-----------------------------------------------------------------------------+
| Order Ref    | Objects | Print State     | Deletion State        | Actions  |
| #AC-S2P-0435 | 3 (4.2M)| PRINT_COMPLETED | RETRY_SCHEDULED (2/5) | [Retry]  |
|  Sample Data |         |                 | Next try: +15m backoff| [Log]    |
|              |         |                 | Err: Storage 503      | [Escalate]
+-----------------------------------------------------------------------------+
```

1. **Incident Trigger (`SAMPLE DATA`):** Order `#AC-S2P-0435` finishes printing (`PRINT_COMPLETED`). Purge worker deletes `preview_1.webp` and `bridge_tmp`, but Supabase Storage returns `503` deleting `orig_9a2b.pdf`.
2. **Honest State & Backoff:**
   - Order status stays at `DELETION_FAILED` / `DELETION_PENDING` (**must NOT transition to `COMPLETED`** per `Arch §9 #17`).
   - Customer `/order/[public-token]` sees `"Print Completed — Cleanup Delayed (Admin alerted)"`.
   - `/admin/files` lists `#AC-S2P-0435`: `3 objects (4.2 MB)` | `RETRY_SCHEDULED (Attempt 2 of 5)` | Exponential schedule (`1m, 5m, 15m, 1h, 4h` per `P1-DEC-09`).
3. **Inspection & Recovery:**
   - Admin clicks `View Deletion Log` -> `ModalSheet` displays object IDs & attempt HTTP status (`obj_9a2b -> FAILED 503`, `obj_9a2c -> PURGED`)—**zero document preview, text, or download link**.
   - Admin clicks `Retry Deletion` -> Worker idempotently deletes remaining `obj_9a2b`, calls active-storage absence check (`404 Not Found` confirmed), marks manifest `PURGED`, transitions Order to `COMPLETED`, and removes `#AC-S2P-0435` from active exceptions list.
   - *(Alternate Branch: If 5 automatic + manual retries fail, Admin clicks `Escalate` -> `ConfirmDialog` flags persistent manual intervention + audit entry.)*
