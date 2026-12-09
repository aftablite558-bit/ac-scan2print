# AC Scan2Print — Phase 02: Customer Workflow Screen & State Specification

**Document ID:** `P2-CW-01`  
**Phase:** PHASE 02 — UX, Visual System & Component Specification (Task 03)  
**Status:** Complete (Design Only — Zero Payment UI, Zero Printer Selection)  
**Source Authorities:** Architecture MD §0.1, §4, §8, §9, §12, §19.4–19.5; Phase 01 `01-prd-and-scope-lock.md`, `03-customer-journey-and-admin-workflow.md`; UI/UX MD §3, §8, §15, §16; Animation MD §6, §10

---

## 1. Non-Negotiable Customer Interface Guardrails

1. **Zero Payment UI:** Never render UPI QR codes, cash selection, UTR inputs, payment gateways, payment verification spinners, "Pay Now" buttons, or payment status badges on any customer route (`Arch §0.1 #1`, `UI/UX §3`).
2. **Zero Printer Identity Exposure:** Never display printer names, printer models, USB/LAN identifiers, routing rules, or a printer selector dropdown (`Arch §0.1 #4`, `UI/UX §8 / §7.2`).
3. **Quote Reference Role Only:** Every quote summary must carry the visible caption: *"Quote / print-charge reference only. No payment is collected by this website."* (`Arch §4.4`, `P1-DEC-07`).
4. **Calmer Visual Surface:** Customer routes use deep navy ambient backdrop + **Material B Frosted Blue Glass** (`#0A2340`) with zero WebGL hero scenes (`UI/UX §8`, `Anim §6`).
5. **Strict Truthfulness:** Customer UI reflects persisted server states only (`Arch §0.1 #13`, `Anim §10.2`). QZ Tray dispatch acknowledgement never appears as "Printed". Physical printing and customer collection are strictly separate statuses.

---

## 2. Customer Route & Screen Map (4 Routes)

| Route | Screen | Architecture States Mapped | Primary Components (`UI/UX §13`) |
|---|---|---|---|
| `/quick-print` | QR Entry & Document Upload | Ready, Maintenance, Invalid QR, Empty, Dragging, Uploading, Paused/Retrying, Uploaded, Validating, Valid, `VALIDATION_FAILED`, Upload Failed, Removing | `QuickPrintStepper`, `FileDropzone`, `FileUploadRow`, `UploadProgress`, `FileValidationStatus`, `AutoDeleteNotice` |
| `/quick-print/configure` | Print Setup & Live Quote | Loading Options, Options Ready, Quote Recalculating, Option Unavailable, `DRAFT` Preserved | `PaperSizeSelect`, `PrintTypeToggle`, `SidesToggle`, `CopiesStepper`, `FilePreviewDialog`, `QuoteSummary` |
| `/quick-print/review` | Review & Idempotent Submit | Ready to Submit (`READY_TO_SUBMIT` / `QUOTED`), Submitting, Duplicate Guarded, Error / Draft Preserved, `CANCELLED` | `OrderReview`, `QuoteSummary`, Optional Name/Phone Inputs, `AutoDeleteNotice`, `SubmitOrderButton` |
| `/order/[public-token]` | Order Status & Deletion Tracking | `QUEUED`, `DISPATCHED`, `PRINTING`, `PRINT_COMPLETED`, `DOCUMENTS_PURGING`, `COMPLETED`, `ROUTING_BLOCKED`, `PRINTER_OFFLINE`, `BRIDGE_DISCONNECTED`, `PARTIALLY_PRINTED`, `PRINT_FAILED`, `PRINT_OUTCOME_UNCERTAIN`, `DELETION_PENDING`, `DELETION_FAILED`, `CANCELLED`, `EXPIRED`; Collection: `NOT_READY`, `READY_FOR_COLLECTION`, `COLLECTED` | `OrderStatusTimeline`, `CollectionStatus`, `ReceiptCard`, `AutoDeleteNotice`, `ConfirmDialog` (`Cancel Request`) |

---

## 3. Screen-by-Screen State Specifications

### 3.1 Screen 1 — `/quick-print` (QR Entry & Upload)

**Visual Layout:**
- `QuickPrintStepper` (`1. Upload [Active]` -> `2. Options` -> `3. Review` -> `4. Track`).
- Top shop availability strip (`StatusBadge`).
- Material B Frosted Blue Glass upload card containing supported limits pill/list: **Formats: `PDF, JPG, PNG`** | **Max `5` files/order** | **Max `15 MB`/file, `30 MB`/order** | **Max `100` pages/order** (`P1-DEC-05`).
- `FileDropzone` with prominent `Choose Files` button (`Material D` edge accent) + secondary keyboard-focusable file picker label.
- File list area (`FileUploadRow` items) + `AutoDeleteNotice` footer strip + `Continue` primary CTA.

**Complete State Matrix:**

| Screen / Control State | Trigger | Visual Appearance & UI Feedback | Screen Reader & Interaction Rule |
|---|---|---|---|
| **Shop Ready** | Public config API returns active shop & online/available status | Calm blue-tinted header chip (`Ready to print • Guest session active`). Upload zone enabled. | Normal interactive entry (`Tab` moves straight to `Choose Files`). |
| **Shop Maintenance / Unavailable** | Cloud tier paused, shop closed/disabled, or critical outage (`Arch §2.1`, `UI/UX §4.1`) | Amber/Red `ErrorState` banner replaces dropzone: *"Quick Print is temporarily paused. Please contact Aman Computer counter for assistance."* Upload disabled. | Focuses status heading; offers `Contact Shop` & `How It Works` links. |
| **Invalid / Expired QR** | Unrecognized/deactivated `?qr=` token (`Arch §4.1`) | Clear warning banner: *"This QR code link is inactive. Ask at Aman Computer counter or use Quick Print below if active."* | Never shows 404 stack trace or internal DB details. |
| **Empty (No Files Selected)** | Initial draft state (`DRAFT`) | Dropzone displays crisp upload icon (`28px`), *"Drag & drop PDF, JPG, or PNG files here"*, and `Choose Files` button. File list empty; `Continue` button disabled with helper hint *"Add at least 1 valid file to continue"*. | `aria-disabled="true"` on `Continue` with `aria-describedby` hint. |
| **File Selection / Dragging Over** | User drags file over dropzone or opens picker (`File picker open`) | Dropzone border shifts to `2px dashed #57F1FF` with subtle `rgba(25,217,242,0.10)` inner glow. | No content shift; dropzone dimensions stay locked. |
| **Uploading** | Scoped upload intent active (`Uploading`) | `FileUploadRow` enters (`MOTION-MEDIUM`), displays safe display filename, byte size, linear `UploadProgress` bar (`0–100%` actual XHR/fetch progress), speed/status text (`"Uploading 64%"`), and accessible `Cancel Upload` button (`44×44px`). | Live progress milestone announcements at `25%`, `50%`, `100%`; `Cancel Upload` aborts request cleanly. |
| **Upload Interrupted / Failed** | Network drop or timeout mid-upload (`Upload failed`) | Row border shifts subtle `#FF647C`, inline badge `Upload Failed` (danger icon + text), plain message *"Connection lost while uploading"*, plus `Retry Upload` and `Remove File` buttons. Other valid files in draft stay intact (`UI/UX §8 / §7.1`). | `role="alert"` announces failure per file without wiping draft. |
| **Upload Success -> Processing / Validating** | Transfer complete -> server validation + ClamAV + PDF/Image check (`VALIDATING`) | Badge transitions to `Uploaded — Scanning & counting pages...` with restrained `FileValidationStatus` indicator (subtle `#19D9F2` progress pulse; stops cleanly on completion/timeout). | `aria-live="polite"` announces `"Validating filename..."`. `Continue` remains disabled until valid. |
| **Validation Success (`Valid`)** | Server confirms MIME, magic bytes, clean ClamAV scan, readable page count | Row shows crisp `#36D69A` `Ready` badge, confirmed page count (e.g., `12 pages`), `Preview` action (`FilePreviewDialog`), and `Remove File` action. `Continue` activates (`#19D9F2`). | `aria-live="polite"` announces `"filename validated, 12 pages ready."` |
| **Validation Failure (`VALIDATION_FAILED`)** | Server rejects file (Unsupported type, Spoofed MIME, >15MB file, >30MB order, >5 files, >100 pages, Corrupt PDF, Password-protected PDF, Malware, Daily guest quota exceeded) | Inline `#FF647C` card banner on that row: specific plain-language error (e.g., *"Password-protected PDFs cannot be printed automatically. Remove password and re-upload."* or *"File exceeds the 15 MB per-file limit."*). `Continue` stays disabled if zero valid files remain, or excludes invalid file until removed. `Remove File` button prominent. | Exact rule + remediation shown inline (`UI/UX §11`). Never shows raw MIME parser/ClamAV stack errors. |
| **Removing** | Customer clicks `Remove File` | Row enters brief disabled fade (`MOTION-FAST`), calls backend draft cleanup, removes row and updates draft totals. | Focus moves safely to next file row or `Choose Files` button (`UI/UX §11`). |

---

### 3.2 Screen 2 — `/quick-print/configure` (Print Setup & Live Quote)

**Visual Layout:**
- `QuickPrintStepper` (`1. Upload [Done]` -> `2. Options [Active]` -> `3. Review` -> `4. Track`).
- Validated files bar at top: filename chip, page count, `Preview` (opens modal with rendered PDF.js / image preview from short-lived scoped URL; closes cleanly), `Remove` (disabled or confirmation if removing last file returns to Step 1).
- Option Control Groups (`Material B` cards with `12–24px` radii):
  1. **Paper Size (`PaperSizeSelect`):** Dynamic grid of supported Admin-configured sizes fetched from `/api/public/config` (e.g., `A4`, `A3`, `Legal` — rendered strictly from server active printer config; never hardcoded).
  2. **Print Type (`PrintTypeToggle`):** Two large `GlassControlTile` / `PrintOptionCard` choices (`Black & White` vs `Colour`, rendered only if at least one active printer rule supports each).
  3. **Print Sides (`SidesToggle`):** Two cards: `Single-Sided` (`1 page per physical sheet`) vs `Double-Sided (Duplex)` (`2 pages per physical sheet • Odd final page counts as 1 sheet`).
  4. **Copies (`CopiesStepper`):** Compact row with large `−` button (`44×44px`), numeric `input` (`1` to `50` max per `P1-DEC-06`), `+` button (`44×44px`). *(Advanced controls: page range, orientation, scaling, margins are **omitted in v1** per `P1-DEC-06`).*
- Sticky **`QuoteSummary`** panel showing:
  - Total pages across files, Copies, Physical sheets formula (`CEIL(total_pages / 2) × copies` for Duplex; `total_pages × copies` for Single), Unit rate (`₹X.XX / sheet`), Exact-paise quoted total (`₹XX.XX`, zero rupee rounding).
  - Mandatory non-payment caption: *"Quote / print-charge reference only. No payment is collected by this website."*
  - Navigation: `Back to Upload` (preserves draft) + `Continue to Review`.

**Screen States:**
- **Options Loading:** Skeleton placeholders inside Option groups & QuoteSummary (no layout shift).
- **Quote Recalculating:** Subtle inline spinner + muted label `"Updating quote..."` on QuoteSummary total while server API calculates exact paise; `Continue to Review` waits cleanly until latest quote arrives (`Anim §10.1`).
- **Unsupported / Unavailable Combination:** If a paper/colour/duplex combination has no active Admin printer rule or pricing rule, disable that tile with explicit inline text (*"Currently unavailable at shop"*) rather than allowing an unprintable order to pass silently.

---

### 3.3 Screen 3 — `/quick-print/review` (Review & Submit)

**Visual Layout:**
- `QuickPrintStepper` (`1. Upload [Done]` -> `2. Options [Done]` -> `3. Review [Active]` -> `4. Track`).
- **`OrderReview` Card (Material B):**
  - File summary list (Filename, File type, Validated page count).
  - Print Settings summary (Paper Size, B&W/Colour, Single/Duplex, Copies, Total Physical Sheets). **Zero printer identity or routing rule details.**
  - Optional Customer Details (`P1-DEC-04`, shown if enabled in `shop_settings`):
    - `Your Name (Optional)` — text input, never marked required, zero asterisk.
    - `Phone Number (Optional)` — numeric/tel input with helper *"Optional — only for counter collection call if needed"*.
  - Shop Collection Instructions (`Aman Computer` counter pickup note; `P1-DEC-10` hours once configured).
  - **`AutoDeleteNotice` Card:** Explains clearly:
    - *"Your documents are kept in private storage solely for printing and are automatically deleted after confirmed physical print completion."*
    - Honest limitation disclosure (`Arch §12`, `05-deletion-and-retention-policy.md`): *"Automated system backups or printer internal buffers may retain transient technical copies until their scheduled cycle expires."*
- **Final Quote & Submit Card (`Material D` edge accent on CTA):**
  - Locked Quote Reference amount (`₹XX.XX` from exact paise) + *"Print-charge reference only — no payment collected here."*
  - `SubmitOrderButton` (`Submit Print Order` — triggers server revalidation + idempotency key + auto-enqueue).
  - Secondary buttons: `Edit Files` (`/quick-print`), `Edit Print Options` (`/quick-print/configure`), `Cancel` (opens `ConfirmDialog` to discard draft & purge temp files).

**Screen States:**
- **Ready (`READY_TO_SUBMIT` / `QUOTED`):** All controls enabled; idempotency UUID generated per form attempt.
- **Submission in Progress:** Button disabled, label shifts to `"Submitting order..."` with subtle spinner; duplicate clicks/Enter keys blocked (`Arch §4.5`, `UI/UX §8 / §7.3`).
- **Submission Error (Network / Stale Options / Draft Expired / Rules Changed):** Preserves draft data if recoverable; inline alert banner explains exact cause (*"Draft expired after 2 hours"* or *"Selected print option became unavailable — please adjust options"*) with direct recovery button (`Retry Submit` or `Edit Print Options`).
- **Submission Success:** Redirects directly to `/order/[public-token]` (no intermediate payment screen).

---

### 3.4 Screen 4 — `/order/[public-token]` (Order Status & Deletion Tracking)

**Visual Layout:**
- **Header Banner:** Unguessable public order reference (e.g., `Order #AC-9F4K2M` — never sequential ID), timestamp, and current high-contrast `StatusBadge` + `Refresh Status` & `Download Order Summary` (exports metadata-only summary: ref, settings, quote snapshot, timestamps, deletion status — zero file bytes) buttons.
- **Collection Status Strip (`CollectionStatus` — Strict Separation from Print Status per `Arch §19.4`):**
  - Displays distinct counter pickup state: `NOT_READY` (*"Not ready for pickup yet"*), `READY_FOR_COLLECTION` (*"Printed & verified — ready to collect at Aman Computer counter"*), or `COLLECTED` (*"Collected at counter"*).
- **Vertical Persisted Timeline (`OrderStatusTimeline`):**
  1. **Order Received** (`SUBMITTED` + timestamp)
  2. **Files Validated** (`VALIDATED`)
  3. **In Print Queue** (`QUEUED` — *"Automatically queued for shop printing"*)
  4. **Sent to Shop Print System** (`DISPATCHED_TO_BRIDGE` / `SUBMITTED_TO_QZ` — honest label: *"Received by shop print bridge — awaiting printer completion"*; **never claims paper emerged**)
  5. **Printing** (`PRINTING` — shown only if verified spooler/bridge telemetry confirms active printing)
  6. **Print Completion Confirmed** (`PRINT_COMPLETED` — triggered strictly by verified hardware completion signal)
  7. **Documents Deleted** (`DOCUMENTS_PURGING` -> `PURGED` / `COMPLETED` — *"Source & derived document files permanently removed from active storage"*)
- **Order Reference & Settings Card:** Print options summary + Quote/Print-Charge Reference (`₹XX.XX` — *"No payment collected by website"*) + `AutoDeleteNotice` badge.
- **Bottom Utility Row:** `Cancel Request` (`Destructive` variant — **visible/enabled ONLY while state is `QUEUED` and not claimed/dispatched**; blocked with `"Order already sent to print queue — contact shop counter"` once claimed) and `Contact Shop` link.

**Complete Customer Order State Matrix (`Arch §8`, `§19.4`, `UI/UX §16`):**

| Authoritative State | Visual Tone & Icon | Customer-Facing Headline & Honest Next Step | Deletion & Action Rule |
|---|---|---|---|
| `QUEUED` | Cyan (`#19D9F2`) + `Clock` | **Queued for Printing:** *"Your order is automatically in the shop print queue."* | `Cancel Request` available (via confirm modal). |
| `DISPATCHED` / `SUBMITTED_TO_QZ` | Cyan (`#19D9F2`) + `Send` | **Sent to Shop Print Queue:** *"Received by shop computer and queued with printer driver."* *(Note: Explicitly does NOT say "Print complete")* | `Cancel Request` disabled (*"Already sent to printer queue"*). |
| `PRINTING` | Cyan (`#57F1FF`) + `Printer` | **Printing in Progress:** *"Your document is printing at the shop."* | Documents active in storage until confirmed completion. |
| `PRINT_COMPLETED` | Green (`#36D69A`) + `CheckCircle2` | **Print Confirmed — Purging Files:** *"Physical printing confirmed. Removing temporary document files..."* | Active purge in progress; collection moves to `READY_FOR_COLLECTION`. |
| `DOCUMENTS_PURGING` / `PURGE_PENDING` | Cyan/Amber + `ShieldCheck` | **Cleaning Up Temporary Files:** *"Removing uploaded documents from active storage."* | Auto-refreshes until `PURGED`. |
| `COMPLETED` (`PURGED`) | Green (`#36D69A`) + `ShieldCheck` | **Completed & Documents Deleted:** *"Your print job finished and all uploaded document files have been deleted from active storage."* | Separate `CollectionStatus` card tells customer whether counter pickup is `READY_FOR_COLLECTION` or `COLLECTED`. |
| `ROUTING_BLOCKED` / `PRINTER_OFFLINE` / `BRIDGE_DISCONNECTED` | Amber (`#FFBE55`) + `AlertTriangle` | **Waiting for Shop Printer / System:** *"The shop print system is temporarily offline or needs attention. Your files remain safe — please check with the Aman Computer counter."* | **Zero internal printer names or Bridge logs exposed.** Files remain safe until resolved or retention expires. |
| `PRINT_FAILED` | Red (`#FF647C`) + `XCircle` | **Printing Did Not Complete:** *"A printing error occurred before completion. Your files have NOT been deleted — please speak with the Aman Computer counter."* | Offers `Contact Shop` CTA; Admin handles retry/reconciliation. |
| `PARTIALLY_PRINTED` | Amber (`#FFBE55`) + `AlertCircle` | **Partially Printed:** *"Some files in your order completed while others need shop attention. Please check with the counter before re-uploading."* | Lists file-level honest statuses without printer names. |
| `PRINT_OUTCOME_UNCERTAIN` / `OUTCOME_UNCERTAIN` | Amber (`#FFBE55`) + `HelpCircle` | **Checking Print Output:** *"Print completion could not be verified automatically. Our shop counter is checking physical output before taking next steps."* | **Never shows "Success" animation or auto-retries.** Files retained privately up to 48h policy. |
| `DELETION_FAILED` / `PURGE_FAILED` | Amber (`#FFBE55`) + `AlertTriangle` | **Print Completed — File Cleanup Delayed:** *"Your printouts completed, and automatic cleanup is retrying to remove temporary files. Shop Admin has been alerted."* | Customer never misled into thinking purge finished when it failed (`Arch §14`). |
| `CANCELLED` | Muted (`#B9D0E2`) + `Ban` | **Order Cancelled:** *"This order was cancelled before printing and temporary files were queued for deletion."* | Summary remains viewable; cannot re-submit same token. |
| `EXPIRED` | Muted (`#B9D0E2`) + `TimerOff` | **Order / Draft Expired:** *"This unfinished or unresolved order expired past its retention window and associated files were removed."* | Links cleanly to `/quick-print` to start fresh. |
