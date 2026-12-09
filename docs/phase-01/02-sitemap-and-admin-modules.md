# AC Scan2Print — Phase 01: Sitemap & Admin Module Mapping

**Document Status:** Locked (`P1-DEC-02` & `P1-DEC-03` Approved; `/contact` map link gated by `P1-DEC-10`)  
**Phase:** PHASE 01 — Product Discovery and Scope Lock (Task 1)  
**Source Authorities:** Architecture MD §3, §3.1, §3.2, §3.3, §5; UI/UX MD §6.1, §6.2, §7, §8, §9, §17

---

## 1. Public Website Sitemap (8 Routes)

| Route | Page | Purpose | Primary CTAs / Links | Top Navbar? (UI/UX §6.1) |
|---|---|---|---|---|
| `/` | Home | Explain AC Scan2Print and drive Quick Print | `Scan & Print Now` (`/quick-print`), `Watch Demo` (`/demo`), `See How It Works` (`/how-it-works`), `View Pricing` (`/pricing`), `Contact Shop` (`/contact`) | Yes (`Home`) |
| `/features` | Features | Explain QR entry, validation, options, routing, status, cleanup, and bridge | `Quick Print` | Yes (`Features`) |
| `/how-it-works` | How It Works | Explain 4-step Scan QR → Upload → Set Options → Print flow | `Quick Print` | Yes (`How It Works`) |
| `/pricing` | Pricing | Show transparent print-charge rate structure and quote rules (non-payment) | `Quick Print` | Yes (`Pricing`) |
| `/demo` | Demo | Demonstrate sample journey using clearly labelled demo data | `Quick Print` | Linked via Hero `Watch Demo` CTA & Footer (`P1-DEC-03` Approved) |
| `/about` | About Us | Aman Computer background and service trust | `Quick Print`, `Contact Shop` | Yes (`About`) |
| `/support` | Support / FAQ | Supported files, print options, delays, errors, deletion & collection FAQ | `Contact Shop`, `Quick Print` | Yes (`Support`) |
| `/contact` | Contact Us | Real shop address, hours, and configured contact channels (`Get Directions` disabled until verified map URL is supplied in `P1-DEC-10`) | `Quick Print`, `Get Directions` (disabled until verified URL) | Linked via Footer & CTAs (`P1-DEC-03` Approved) |

**Approved Navigation Decision (`P1-DEC-03`):**
- Architecture MD §3.1 defines all 8 public routes above, including `/demo` and `/contact`.
- Per Owner approval, the top navbar keeps the **7 items** from UI/UX MD §6.1 (`Home`, `Features`, `How It Works`, `Pricing`, `About`, `Support`, `Quick Print`), while `/demo` and `/contact` remain full active routes accessible through CTAs (`Watch Demo`, `Contact Shop`) and the footer. `Get Directions` remains disabled until a verified Google Maps URL is supplied (`P1-DEC-10`).

---

## 2. Customer Quick Print Portal Sitemap (4 Routes)

| Route | Page | Purpose | Access Control | Prohibited Elements |
|---|---|---|---|---|
| `/quick-print` | Quick Print | QR landing & multi/single document upload + draft creation | Guest anonymous draft session + Turnstile/rate limit | No forced signup, no printer list, no payment UI |
| `/quick-print/configure` | Print Setup | Document preview & print settings (paper, B&W/Colour, Single/Duplex, copies) + live server quote | Valid draft session with >= 1 valid file | No printer selector, no printer names/models, no payment controls |
| `/quick-print/review` | Review & Submit | Final file list, settings, quote snapshot, optional customer details, auto-delete notice, idempotent submit | Valid configured draft | No UPI, cash, UTR, payment gateway, or Admin approval notice |
| `/order/[public-token]` | Order Status | Real persisted status timeline, quote/charge reference, collection instructions, purge status, receipt download (metadata only) | High-entropy unguessable `public-token` only (never sequential ID) | No internal printer names, device credentials, technical logs, or payment status |

**Explicitly Excluded Routes:** No `/payment`, `/checkout`, `/upi`, or `/utr` route exists anywhere in the application.

---

## 3. Admin Portal Sitemap (11 Modules)

Protected by Firebase Auth (email/password) + server-side Super Admin allowlist verification. One Super Admin role only; no Staff role.

| Route (Arch §3.3) | Module | Primary Operational Responsibilities | Prohibited Elements |
|---|---|---|---|
| `/admin` | Dashboard | Real-time KPIs (Orders Today, Queued, Printing, Completed, Failed/Attention, Pending Deletion, Deletion Failures, Bridge/Printer Health), recent orders, live queue, activity | No fabricated/sample KPIs in production |
| `/admin/orders` | Print Orders | Search/filter orders, inspect details/quote snapshot/rule decision/attempts, cancel pre-dispatch, safe retry, Admin-authorized reprint (with reason & audit), mark physical collection | No payment approval/rejection, no UTR review, no document download post-purge |
| `/admin/customers` | Optional Customer Details | View voluntarily submitted customer name/phone and linked orders; privacy-safe authorized export | No forced customer registration data |
| `/admin/files` | Temporary File Operations / Deletion Exceptions | Monitor deletion exceptions (`PARTIAL_FAILURE`, `FAILED`, `RETRY_SCHEDULED`), retry purge, view object-level deletion logs, escalate | **Not a document archive.** No routine `Download` button; no routine document previews |
| `/admin/printers` | Printer Management | Discover printers via Bridge/QZ, register identity/capabilities, set default, enable/disable, test print, edit & validate deterministic routing rules | Never exposed to customers |
| `/admin/print-system` | QZ Tray & Local Bridge | One-time device pairing challenge, revoke device, heartbeat/diagnostics, QZ connectivity test, logs | Never display device secrets after provisioning; never expose QZ private key |
| `/admin/pricing` | Pricing Management | Configure paper size, print type, side mode, integer paise unit rates, effective dates, preview calculation | No payment gateway or revenue-collected claims |
| `/admin/qr-codes` | QR Management | Generate, download PNG/SVG, copy link, regenerate, deactivate shop QR pointing to `/quick-print` | QR must never point to `/admin/*` |
| `/admin/reports` | Reports & Analytics | Date/volume/status/utilization/duration/deletion success reports; CSV export & print report; quoted charges labelled strictly as quotes | Never label quoted print charges as collected revenue |
| `/admin/notifications` | Notifications | Alerts for new orders, printer offline, bridge disconnected, stalled queue, processing/print failures, uncertain outcomes, deletion failures | — |
| `/admin/settings` | Settings & Activity Logs | Shop profile/hours, supported file types/limits, draft/unresolved retention, print limits, notices, deletion policy, alert prefs, security settings, immutable audit logs | No Staff user management |

**Approved Structure Decision (`P1-DEC-02`):** The 11 Admin modules use **11 dedicated `/admin/*` sub-routes** with shared sidebar navigation (`AdminShell`).
