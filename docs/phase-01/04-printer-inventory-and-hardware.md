# AC Scan2Print — Phase 01: Printer Inventory, Shop Hardware & Completion Policy

**Document Status:** `P1-DEC-08` Explicitly Pending; Host OS/Specs & Automatic Discovery Approach Recorded  
**Phase:** PHASE 01 — Product Discovery and Scope Lock (Tasks 7, 8, 10)  
**Source Authorities:** Architecture MD §0.1 #4–5, #11–12, §5.6–5.7, §10, §11, §15 (Phase 01 Tasks 7, 8, 10), §19.6–19.7

> **Strict Integrity Rule:** No shop PC counts, printer models, Windows driver names, connection types, capabilities, or test results have been invented or inferred. Every unprovided field is marked `PENDING OWNER INPUT`, `UNKNOWN`, `UNCONFIRMED`, or `NOT VERIFIED`.

---

## 1. Shop Windows PC Inventory (`P1-DEC-08` — Task 8)

### Topology & Connectivity Rules (Locked)
- **Local Print Runtime:** Existing QZ Tray installation on shop Windows PC(s).
- **Local Connectivity Layer:** Node.js + TypeScript Windows Local Print Bridge packaged as an auto-starting Windows service (e.g., WinSW), communicating outbound over HTTPS/WebSocket to the cloud API (no public inbound router port opened).
- **Device Pairing:** One-time short-lived pairing challenge initiated by Super Admin in `/admin/print-system`, issuing a device-specific credential (never a shared hardcoded secret; revocable immediately).
- **QZ Tray Certificate Approach (Proposed Free-First Default):** **Self-managed root certificate** is recorded as the proposed free-first silent-printing certificate approach, subject to implementation and security verification during Phases 11 and 15–16.

### Shop Windows PC Inventory Records

- **Total Number of Shop Windows PCs:** `PENDING (P1-DEC-08)` *(1 host specification recorded below; total PC count not fabricated or assumed)*

#### PC Record: `PC-01`
| Field | Recorded Value |
|---|---|
| **PC ID** | `PC-01` |
| **PC Name / Location** | `PENDING (P1-DEC-08)` |
| **Windows Version** | `Windows 11 Home Single Language, 64-bit` *(Confirmed)* |
| **Processor & Memory** | `Intel i5-12450H, 16 GB RAM` *(Confirmed)* |
| **Installed QZ Tray Version** | `PENDING (P1-DEC-08)` |
| **Local Print Bridge Installation Status** | `PENDING (P1-DEC-08 / Phase 11 Packaging)` |
| **QZ Silent Printing Certificate Approach** | Self-managed root certificate *(proposed free-first; subject to implementation and security verification)* |
| **Auto-Start Service Target** | Windows Service (WinSW) |

*(Additional PC records `PC-02`+ will be added only if confirmed.)*

---

## 2. Actual Printer Inventory & Automatic Discovery Policy (`P1-DEC-08` — Task 7)

### Automatic Windows Printer Discovery (Intended Approach)
- **Onboarding Mechanism:** **Automatic Windows printer discovery** via the Windows Local Print Bridge and QZ Tray (`Discover Printers` in `/admin/printers`), capturing **detected Windows printer queues and driver details** directly from the shop Windows PC.
- **No Manual Typing Required:** Manual typing of Windows printer names or models is **not required**. Once queues and driver metadata are auto-detected, Admin reviews the discovered list, enables/disables physical shop printers (filtering out any non-physical virtual queues), assigns optional Admin display names, confirms capabilities, designates the default printer, and configures routing rules.
- **Capability Integrity:** Do not infer capabilities from a printer's model name. Capabilities remain `UNKNOWN` until verified from Windows/QZ driver properties and hardware checks.

### Detected Printer Queues & Hardware Inventory Status (`PENDING — P1-DEC-08`)

- **Active Physical Printer Count:** `PENDING (P1-DEC-08)`
- **Detected Windows Printer Queues & Driver Details:** Preserved as an automatic-discovery slot; no active printer connections, printer counts, or fabricated models are assumed.

| Field | Allowed Values / Format | Current State (`PRT-*`) |
|---|---|---|
| **Printer ID** | Internal reference assigned on discovery | `PENDING (P1-DEC-08)` |
| **Admin Display Name** | Optional friendly shop label (Admin-only; never shown to customers) | `PENDING (P1-DEC-08)` |
| **Detected Windows Spooler / QZ Printer Name** | Auto-discovered Windows queue name | `PENDING (Auto-discovered via Bridge/QZ)` |
| **Detected Driver Details / Make & Model** | Auto-discovered Windows driver metadata | `PENDING (Auto-discovered via Bridge/QZ)` |
| **Connection Type** | `USB` / `LAN` | `PENDING (P1-DEC-08)` |
| **Supported Paper Sizes** | Verified list | `PENDING (P1-DEC-08)` |
| **Colour Support** | `YES` / `NO` / `UNKNOWN` | `UNKNOWN` |
| **Auto-Duplex Support** | `YES` / `NO` / `UNKNOWN` | `UNKNOWN` |
| **Maximum Concurrent Jobs (if verified)** | Positive integer or unverified | `PENDING (P1-DEC-08)` |
| **Default Printer** | `YES` / `NO` / `UNCONFIRMED` | `UNCONFIRMED` |

---

## 3. Deterministic Routing Rules Policy (Arch §5.6, §10, §19.7)

1. Customers select **print attributes only** (paper size, B&W/Colour, Single/Duplex, copies). Customers never see or choose a printer.
2. The server evaluates customer attributes against Admin-saved printer rules ordered by **Priority** and checks live Bridge/printer health:
   - Paper size must be supported by the target printer.
   - Colour jobs must route **only** to a Colour-capable printer (never silently downgrade to B&W).
   - Duplex jobs must route **only** to a Duplex-capable printer (never silently fall back to Single-sided unless an Admin-approved explicit fallback rule permits it and quote reflects actual sheets).
3. If no unambiguous compatible online printer rule matches:
   - Block routing (`ROUTING_BLOCKED` / `PRINTER_OFFLINE`), keep the job safe without loss, and immediately surface an Admin notification.

---

## 4. Physical Print Completion Verification (`P1-DEC-08` — Task 10)

**Non-Negotiable Rules (Arch §0.1 #11, §8, §19.4):**
1. **A QZ Tray `job submitted` acknowledgement must never be treated as proof of successful physical printing.** It proves only that QZ Tray handed the payload to the Windows Print Spooler.
2. **Do not claim that a printer reports paper-out, offline, jam, or completion correctly unless tested on the actual hardware.**
3. While any signal is unverified or ambiguous, failed/uncertain outcomes must route to `NEEDS_RECONCILIATION` / `PRINT_OUTCOME_UNCERTAIN` and **must never trigger auto-retry or document deletion**.

### Completion Signal Tiers
- **Tier 1 (Strongest Verified Signal):** QZ Tray printer status listener + Windows Print Spooler job-state polling + Bridge verification window confirming clean job completion with no `PAPER_OUT`, `OFFLINE`, `JAM`, or error flags.
- **Tier 2 (Ambiguous / Interrupted / Unverified):** Any spooler error, paper-out, door-open, offline transition, Bridge disconnect mid-job, timeout, or unverified driver signal → transitions to `NEEDS_RECONCILIATION` / `PRINT_OUTCOME_UNCERTAIN`, retains documents privately, alerts Admin, and blocks auto-retry and purge.

### Per-Printer Physical Completion Verification Matrix

Allowed status values only: `VERIFIED`, `NOT VERIFIED`, `UNKNOWN`, `NOT SUPPORTED`.

#### Verification Record: `PRT-01` *(repeat per physical printer)*
| Verification Signal / Capability | Allowed Statuses | Current Status | Notes / Hardware Test Evidence |
|---|---|---|---|
| **Windows Spooler completion reporting** | `VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED` | `NOT VERIFIED` | `PENDING OWNER INPUT` & Phase 16 hardware test |
| **QZ Tray job acknowledgement** | `VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED` | `NOT VERIFIED` | Dispatch handoff only; **never proof of physical print** |
| **Paper-out detection** | `VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED` | `UNKNOWN` | Must be tested on actual printer before relying on auto-status |
| **Offline detection** | `VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED` | `UNKNOWN` | Must be tested with printer powered off / unplugged |
| **Paper-jam detection** | `VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED` | `UNKNOWN` | Must be tested or confirmed against driver capabilities |
| **Partial-print detection** | `VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED` | `UNKNOWN` | Multi-page / multi-file interruption verification pending |
| **Actual physical completion confirmation** | `VERIFIED` / `NOT VERIFIED` / `UNKNOWN` / `NOT SUPPORTED` | `NOT VERIFIED` | Defines trusted trigger for `PRINT_COMPLETED` & purge |

---

## 5. `P1-DEC-08` Dependency Tracker (No Additional Input Requested Now)

*Per owner instruction, `P1-DEC-08` remains explicitly `PENDING` without requesting manual printer-name entry. Automatic Windows printer discovery will populate Windows printer queues and driver details during Bridge/QZ verification.*

| Category | Item | Current State |
|---|---|---|
| **Shop Windows PC (`PC-01`)** | OS & Hardware Specs | **Recorded:** `Windows 11 Home Single Language, 64-bit`; `Intel i5-12450H, 16 GB RAM` |
| **Shop Windows PCs** | Total PC count, PC name/location, QZ Tray version, Bridge installation status | `PENDING (P1-DEC-08)` |
| **Printer Discovery** | Discovery workflow approach | **Locked:** Automatic Windows printer discovery via Bridge + QZ Tray (no manual typing required) |
| **Printer Inventory** | Active printer count, detected queues/driver details, USB/LAN connections, paper sizes, Colour/Duplex support, max concurrent jobs, default printer | `PENDING (P1-DEC-08)` / `UNKNOWN` / `UNCONFIRMED` |
| **Physical Completion Signals** | Spooler completion, QZ ack, paper-out, offline, jam, partial-print, actual physical completion confirmation | `NOT VERIFIED` / `UNKNOWN` (`P1-DEC-08`) |
