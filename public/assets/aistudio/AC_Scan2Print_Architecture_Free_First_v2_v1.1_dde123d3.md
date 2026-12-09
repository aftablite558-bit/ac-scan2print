# AC Scan2Print --- End-to-End Architecture & Phase-wise Implementation Blueprint

**Document version:** 1.1  
**Update scope:** Spatial Liquid Glass architecture integration; existing product scope, business rules, routes, data model and print workflow are preserved unless explicitly noted.  
**Companion specifications:** Architecture defines product/system behaviour; UI/UX defines visual appearance and component placement; Animation defines motion, 3D materials and interaction physics.

**Product:** AC Scan2Print --- Aman Computer\
**Architecture:** Modular Monolith + Supabase Cloud + Windows Local
Print Bridge + Existing QZ Tray\
**Operating model:** Scan QR → Upload → Configure → Submit → Print
automatically → Purge documents\
**Payment model:** No payment collection or payment workflow in the
website\
**Admin model:** One Super Admin; Admin configures printers and system
settings, but does not approve individual orders.

------------------------------------------------------------------------

# 0. Final Locked Product Decisions

These are the current source-of-truth decisions.

  ---------------------------------------------------------------------
  Area                               Final decision
  ---------------------------------- ----------------------------------
  Customer entry                     Customer scans the shop QR code
                                     and opens the Quick Print website

  Customer account                   Guest flow; no forced customer
                                     signup

  Customer journey                   Upload documents, select print
                                     options, review price, submit
                                     print order

  Payment                            No UPI, no Cash, no payment
                                     gateway, no UTR, no payment screen

  Per-order Admin approval           Not required

  Print trigger                      Valid customer order submission
                                     automatically makes the job
                                     eligible for the print queue

  Admin                              One Super Admin; no Staff role

  Authentication                     Firebase Auth for Admin; verify
                                     tokens server-side

  Backend                            Supabase PostgreSQL, private
                                     Storage, Realtime and Edge
                                     Functions

  Printer selection                  Admin only; customer never sees or
                                     selects a printer

  Printer routing                    Saved Admin printer rules select a
                                     compatible printer

  Printing                           Reuse the existing QZ Tray
                                     installation on the shop Windows
                                     PC

  Local connectivity                 Authenticated Windows Local Print
                                     Bridge communicates with cloud and
                                     QZ Tray

  Document deletion                  After confirmed successful
                                     physical print completion,
                                     permanently purge uploaded
                                     originals and all derived document
                                     files from active storage

  Failed/uncertain print             Do not delete source documents
                                     until resolved; retain temporarily
                                     for safe retry/reconciliation
                                     under a defined retention policy

  Order history                      Retain only necessary non-document
                                     metadata; never retain document
                                     content or previews after purge

  Architecture                       Modular Monolith; no premature
                                     microservices
  ---------------------------------------------------------------------

## 0.1 Non-negotiable rules

1.  Remove UPI, Cash, UTR, payment gateway, payment approval and payment
    status from the customer workflow.
2.  Do not create a print job until file validation and server-side
    order validation pass.
3.  On valid `Submit Print Order`, automatically enqueue the print job;
    no per-order Admin action.
4.  Customer must never see printer names, models, routing rules or a
    printer selector.
5.  Printer routing is based only on Admin-saved rules and detected
    printer capabilities.
6.  Never expose Supabase service-role credentials, device credentials
    or QZ signing private keys in frontend code.
7.  Keep uploaded documents in private storage.
8.  Purge originals, converted print files, previews, thumbnails and
    temporary document fragments after confirmed print completion.
9.  Do not purge documents when printing failed or the physical outcome
    is uncertain. Mark the job for recovery/reconciliation.
10. Keep a minimal order audit record after document purge: order
    reference, selected print settings, price quote if applicable,
    timestamps, job state and deletion result. Do not keep file bytes,
    preview images or document text.
11. A QZ Tray "job submitted" acknowledgement is not necessarily proof
    that every physical page printed. Define the strongest completion
    signal available for the actual printer/driver and test it on
    hardware.
12. QZ Tray, Local Bridge, Windows PC and printer must be online for
    printing.
13. Never display fake live status or fabricated statistics.
14. Respect keyboard accessibility and reduced-motion preferences.

------------------------------------------------------------------------

# 1. End-to-End System Architecture

``` text
CUSTOMER PHONE / DESKTOP
        |
        | Scan shop QR / open direct URL
        v
NEXT.JS CUSTOMER WEB APP
        |
        | HTTPS: upload + create print order
        v
SERVER-SIDE APPLICATION LAYER
        |
        +---------------- Firebase Auth (Admin identity only)
        |
        +---------------- Supabase
                              |
                 +------------+-------------+
                 |            |             |
             PostgreSQL   Private Storage  Realtime
                 |            |             |
                 +------------+-------------+
                              |
                    FILE VALIDATION ENGINE
                              |
                     SERVER-SIDE PRICE QUOTE
                              |
                    CUSTOMER SUBMITS ORDER
                              |
                    AUTOMATIC PRINT QUEUE
                              |
                    ADMIN PRINTER RULE ENGINE
                              |
                    AUTHENTICATED LOCAL BRIDGE
                              |
                    EXISTING QZ TRAY RUNTIME
                              |
                    WINDOWS PRINTER DRIVER
                              |
                         PHYSICAL PRINT
                              |
                  PRINT COMPLETION CONFIRMATION
                              |
                   DOCUMENT PURGE WORKER
                              |
             DELETE ORIGINALS + DERIVATIVES + TEMP FILES
                              |
                    VERIFY STORAGE DELETION
                              |
                 ORDER STATUS = COMPLETED / PURGED
```

## 1.1 System boundaries

### Customer Web App

-   Public information pages.
-   QR entry and Quick Print journey.
-   Document upload and validation feedback.
-   Print configuration.
-   Price estimate.
-   Order submission.
-   Order status and receipt/reference.

### Admin App

-   Protected login.
-   Order monitoring (no per-order approval).
-   Printer registration and mapping.
-   Print queue monitoring and recovery.
-   Pricing and supported-option configuration.
-   QR management.
-   Reports, notifications and audit logs.
-   Document deletion status/exception monitoring; no routine document
    archive.

### Cloud Backend

-   Authoritative order and price records.
-   Private document storage.
-   File validation and processing.
-   Automatic print eligibility after valid order submission.
-   Admin-defined printer routing.
-   Persistent print queue and status events.
-   Automatic document purge after confirmed completion.

### Local Printing System

-   Windows background bridge.
-   Device registration and heartbeat.
-   Secure job retrieval.
-   Existing QZ Tray communication.
-   Printer result reporting.
-   Reconnect and controlled recovery.

------------------------------------------------------------------------

# 2. Technology Stack

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Web                     Next.js + React +       Public site, customer
                          TypeScript              portal and Admin UI

  Styling                 Tailwind CSS            Design system

  Accessible UI           shadcn/ui               Dialogs, menus, forms,
                                                  tables and primitives

  Motion                  GSAP + Framer Motion    Selective motion and
                                                  transitions

  3D                      Three.js / React Three  Optional marketing hero
                          Fiber                   only

  Backend                 Supabase                PostgreSQL, Storage,
                                                  Realtime, Edge
                                                  Functions

  Database                PostgreSQL              Orders, files, printer
                                                  rules, jobs and audit

  Authentication          Firebase Auth           Admin identity

  Preview                 PDF.js                  Browser-side document
                                                  preview

  Processing              PDFium or equivalent    Server-side validation,
                                                  page count and print
                                                  preparation

  Printing                Existing QZ Tray        Local print execution

  Local Bridge            Node.js Windows         Cloud-to-local job
                          background service      delivery and QZ Tray
                                                  coordination

  Hosting                 Vercel                  Next.js application

  Monitoring              Sentry + structured     Application and bridge
                          logs                    errors

  Source control          Git + GitHub            Versioning and releases
  -----------------------------------------------------------------------

Use shadcn/ui as the accessible foundation and customize it. Do not load
every animation library on every route. Three.js must not slow down
Quick Print, upload, configuration or order tracking.

------------------------------------------------------------------------

# 2.1 Free-First Technology and Hosting Plan

## Objective

Build and launch the first usable AC Scan2Print version with **₹0
recurring software subscription cost wherever technically and
commercially possible**. This is a free-first target, not a promise of
unlimited free production hosting. Free services have quotas, fair-use
terms, inactivity rules and feature restrictions. Recheck provider
pricing and terms immediately before deployment.

## Recommended free-first stack

  --------------------------------------------------------------------------------
  Layer            Recommended choice         Cost target Important limitation
  ---------------- -------------------- ----------------- ------------------------
  Frontend         Existing React +                Free / Do not migrate
  framework        TypeScript + Vite          open-source frameworks just to chase
                   codebase, if this                      a free host.
                   product is being                       
                   integrated into the                    
                   current Aman                           
                   Computer repo;                         
                   otherwise Next.js                      
                   only if standalone                     
                   is confirmed                           

  UI and styling   Tailwind CSS,                   Free / Check each
                   shadcn/ui, Radix UI        open-source component/package
                                                          licence.

  Motion           CSS animations +     Free core usage / Avoid unnecessary
                   Framer Motion; GSAP        open-source animation libraries and
                   only where needed        licence terms heavy 3D on the print
                                                          workflow.

  3D               Three.js / React                Free / Optional marketing-only
                   Three Fiber                open-source enhancement; omit from
                                                          Quick Print routes.

  Database         Supabase PostgreSQL   \$0 within quota 500 MB database per
                   Free                                   project; free projects
                                                          can pause after 1 week
                                                          of inactivity.

  File storage     Supabase Storage      \$0 within quota 1 GB file storage and
                   Free                                   limited egress;
                                                          document-heavy usage can
                                                          exhaust this quickly.

  Realtime         Supabase Realtime      Included within Monitor usage and
                                         free-plan limits connection limits.

  Backend          Supabase Edge           Free allowance Keep functions short and
  functions        Functions                              bounded; heavy PDF
                                                          conversion/scanning may
                                                          need the local Bridge or
                                                          another compute
                                                          environment.

  Admin            Firebase             \$0 for supported No-cost limits and
  authentication   Authentication           no-cost usage provider terms apply;
                   (email/password) on                    never use Firebase
                   Spark                                  client auth alone as
                                                          Admin authorization.

  Bot protection   Cloudflare Turnstile              Free Add server-side
                                                          verification; CAPTCHA
                                                          alone is not rate
                                                          limiting.

  DNS / CDN /      Cloudflare Free                    \$0 Use the included
  HTTPS                                                   `pages.dev` /
                                                          `workers.dev` hostname
                                                          initially. A custom
                                                          domain normally requires
                                                          buying/owning a domain.

  Frontend hosting Cloudflare Pages for   \$0 within plan Best fit for a static
                   a static React/Vite             limits SPA. If keeping Next.js
                   build                                  server features, deploy
                                                          using a compatible
                                                          Cloudflare
                                                          Workers/OpenNext path
                                                          and test compatibility;
                                                          do not assume a static
                                                          Pages deploy supports
                                                          all Next.js server
                                                          features.

  API edge layer   Cloudflare Workers     \$0 within plan Current documented free
  (optional)       Free                            limits allowance includes up to
                                                          100,000 requests/day and
                                                          10 ms CPU per request;
                                                          not suitable for
                                                          long-running PDF
                                                          conversion.

  Print runtime    Existing QZ Tray         Core software Silent printing may
                   installation                    free / require a trusted
                                              open-source signing certificate or a
                                                  licence self-managed root
                                                          certificate. The
                                                          self-managed route
                                                          avoids a vendor
                                                          certificate purchase but
                                                          adds certificate
                                                          installation/trust
                                                          management.

  Local Print      Node.js +                       Free / The Bridge is custom
  Bridge           TypeScript, packaged       open-source software that must be
                   as a Windows service                   developed, secured,
                   using a free service                   tested and maintained.
                   wrapper such as                        
                   WinSW                                  

  PDF preview      PDF.js                          Free / Browser preview is not
                                              open-source proof that the printer
                                                          output will match
                                                          exactly.

  PDF processing   PDFium or another               Free / Pin versions and verify
                   licence-compatible         open-source redistribution/licence
                   open-source tool                       obligations. Do not
                                                          assume every PDF library
                                                          is interchangeable.

  Malware scanning ClamAV                          Free / Signature updates and
                                              open-source scan resources need
                                                          maintenance. Scan before
                                                          a document is eligible
                                                          for printing.

  Source control   Git + GitHub Free      \$0 within plan Keep secrets out of Git;
                                                   limits Actions minutes/storage
                                                          are quota-limited.

  Error tracking   Sentry Developer      \$0 within quota Optional. Do not upload
                   Free tier, if                          document contents,
                   current quotas are                     filenames containing
                   sufficient                             personal data, signed
                                                          URLs or secrets to
                                                          telemetry.

  Uptime checks    Self-hosted Uptime       Software free Self-hosting on the same
                   Kuma, or manual                        shop PC cannot
                   health checks during                   independently prove that
                   pilot                                  the PC or internet is
                                                          online.

  Notifications    In-app order                       \$0 SMS, WhatsApp Business
                   status + Admin                         API and reliable
                   dashboard                              transactional email may
                                                          incur charges; exclude
                                                          them from the initial
                                                          free build.

  Domain           Provider subdomain                 \$0 A branded custom domain
                   initially                              is usually a separate
                                                          purchase.

  Backups          Scheduled database       Software free Storage media and
                   exports to an                          off-site backup are not
                   encrypted                              guaranteed free.
                   local/offline                          Supabase Free does not
                   location during                        include automatic
                   pilot                                  backups.
  --------------------------------------------------------------------------------

## Preferred deployment topology for the first free pilot

``` text
CUSTOMER PHONE
      |
      | HTTPS
      v
CLOUDFLARE DNS / CDN / TURNSTILE
      |
      v
CLOUDFLARE PAGES
Static React + Vite customer/admin frontend
      |
      +--------------------------+
      |                          |
      v                          v
FIREBASE AUTH                 SUPABASE EDGE FUNCTIONS
(Admin email/password)        Validation, quote, order API,
                              queue coordination, status API
      |                          |
      +-------------+------------+
                    |
                    v
             SUPABASE POSTGRES
             Orders / queue / audit
                    |
                    v
             PRIVATE STORAGE
             Temporary documents
                    |
                    v
        AUTHENTICATED WINDOWS BRIDGE
        Node.js service on shop PC
                    |
                    v
                 QZ TRAY
                    |
                    v
          WINDOWS PRINTER DRIVER
                    |
                    v
              PHYSICAL PRINTER
```

**Architecture note:** The current blueprint names Next.js and Vercel,
while the earlier AC Scan2Print implementation context used an existing
React/Vite + Express + SQLite Aman Computer dashboard repository. These
are not automatically the same deployment. Before implementation, lock
one choice: (a) standalone Next.js product, or (b) integrate AC
Scan2Print into the existing React/Vite repository while preserving the
current dashboard. For the free-first deployment described above, a
static React/Vite frontend on Cloudflare Pages is the simplest path. Do
not silently migrate the existing dashboard or replace its database.

## What is genuinely free vs. only free within limits

### Free software / no mandatory subscription for the basic component

-   React, Vite, TypeScript, Tailwind CSS, Radix UI and shadcn/ui.
-   Node.js and the custom Local Print Bridge source code.
-   Git and the basic GitHub Free plan.
-   PDF.js and ClamAV.
-   QZ Tray core software under its published open-source licence.
-   Three.js / React Three Fiber if the optional 3D section is used.
-   Cloudflare Turnstile.
-   Uptime Kuma when self-hosted.

### Free cloud tiers, not unlimited

-   Supabase Free: suitable for development and a controlled pilot, not
    a guarantee of uninterrupted business-critical operation. The
    project can pause after inactivity; database, storage, egress and
    backup allowances are limited.
-   Firebase Spark: suitable for the limited Admin authentication use
    case while within supported no-cost limits.
-   Cloudflare Pages / Workers: suitable for the frontend and
    lightweight edge/API tasks within the published limits.
-   Sentry Developer: optional and quota-limited.
-   GitHub Actions: free allowance is limited by account/repository
    plan.

### Costs that may still occur

-   Custom domain purchase and renewal.
-   QZ Tray vendor signing certificate if choosing the vendor-managed
    silent-printing route instead of a properly managed self-signed/root
    certificate.
-   Paid Supabase plan if uptime, backups, capacity or usage
    requirements exceed the Free plan.
-   SMS, WhatsApp Business API, transactional email provider or paid
    notification service.
-   Dedicated cloud compute for heavy PDF conversion, malware scanning
    or sustained background jobs if the free edge runtime is
    insufficient.
-   Off-site backup storage, additional disk, UPS, internet connection,
    electricity, printer maintenance, paper and ink/toner.
-   Paid monitoring/support if the business requires guaranteed response
    times or service-level commitments.

## Free-first operating safeguards

1.  Keep Supabase Storage private. Use short-lived signed URLs only
    where absolutely required; never expose permanent public document
    URLs.
2.  Set strict per-file size, page-count, total-order-size and daily
    guest quotas. Reject excess uploads before they consume expensive
    resources.
3.  Use Cloudflare Turnstile plus server-side rate limits and
    per-session quotas. Do not rely on CAPTCHA alone.
4.  Configure hard usage alerts where available. Review Supabase
    database, storage and egress usage weekly during the pilot.
5.  Keep the first release limited to PDF, JPG and PNG. Add more formats
    only after validation and printer testing.
6.  Do not use cloud edge functions for long-running PDF rendering or
    conversion. Keep the cloud API lightweight; run resource-heavy
    processing in a bounded, isolated worker/Bridge process.
7.  Use a queue with bounded concurrency and a maximum retry count.
    Never auto-retry a job whose physical print outcome is uncertain.
8.  Do not promise 24/7 availability on a free tier. Define a clear
    maintenance/unavailable state if the cloud project pauses or quotas
    are exhausted.
9.  Do not store document bytes in database rows, logs, analytics or
    monitoring events.
10. Keep an encrypted offline database backup and test restoration. A
    backup stored only on the same Windows PC is not disaster recovery.
11. Configure provider spend controls / disable paid upgrades where
    available, so an unexpected bill is not silently incurred.
12. Keep a migration path documented for paid hosting/database capacity.
    Moving to a paid tier must not require rewriting the print workflow.

## Free-tier suitability decision

  -----------------------------------------------------------------------
  Stage                   Free-first plan         Suitability
  ----------------------- ----------------------- -----------------------
  Local development       All listed open-source  Recommended
                          tools + local           
                          Supabase/Node tooling   

  Internal testing        Free cloud tiers + test Recommended
                          printer                 

  Controlled shop pilot   Free tiers with strict  Conditional
                          quotas, daily health    
                          checks and manual       
                          backup verification     

  Business-critical,      Do not rely on free     Not recommended without
  always-on production    tiers alone             an uptime, backup and
                                                  capacity plan
  -----------------------------------------------------------------------

**Decision:** Build the product so the software stack has no mandatory
paid licence for its core workflow. Use free cloud tiers for development
and a controlled pilot. Before treating it as a business-critical
production service, verify uptime, backups, quota headroom, support and
legal terms.

------------------------------------------------------------------------

# 3. Route and Page Architecture

The current sitemap has 8 public pages, 3 customer workflow pages plus a
status page, and 11 Admin modules. The Admin modules may be tabs within
the dashboard rather than separate top-level routes.

## 3.1 Public website --- 8 pages

  -----------------------------------------------------------------------
  Route                   Page                    Purpose
  ----------------------- ----------------------- -----------------------
  `/`                     Home                    Explain the service and
                                                  direct users to Quick
                                                  Print

  `/features`             Features                Explain supported
                                                  printing capabilities

  `/how-it-works`         How It Works            Explain scan-to-print
                                                  steps

  `/pricing`              Pricing                 Show transparent print
                                                  rates

  `/demo`                 Demo                    Demonstrate sample
                                                  journey using clearly
                                                  labelled demo data

  `/about`                About Us                Aman Computer
                                                  information

  `/support`              Support / FAQ           Explain files, print
                                                  options, delays, errors
                                                  and collection

  `/contact`              Contact Us              Shop details and
                                                  contact channels
  -----------------------------------------------------------------------

## 3.2 Customer portal --- 4 pages

  ----------------------------------------------------------------------
  Route                      Page                  Purpose
  -------------------------- --------------------- ---------------------
  `/quick-print`             Quick Print           QR entry and upload

  `/quick-print/configure`   Print Setup           Preview and select
                                                   print options

  `/quick-print/review`      Review & Submit       Final summary, quote
                                                   and submit print
                                                   order

  `/order/[public-token]`    Order Status          Track printing and
                                                   document deletion
                                                   status
  ----------------------------------------------------------------------

There is **no payment route**. Use an unguessable public token for order
access; do not expose sequential database IDs as public credentials.

## 3.3 Admin --- 11 modules

  Route                    Module
  ------------------------ -------------------------------------------------
  `/admin`                 Dashboard
  `/admin/orders`          Print Orders
  `/admin/customers`       Optional Customer Details
  `/admin/files`           Temporary File Operations / Deletion Exceptions
  `/admin/printers`        Printer Management
  `/admin/print-system`    QZ Tray & Local Bridge
  `/admin/pricing`         Pricing Management
  `/admin/qr-codes`        QR Management
  `/admin/reports`         Reports & Analytics
  `/admin/notifications`   Notifications
  `/admin/settings`        Settings & Activity Logs

There is no Payment Management module.

------------------------------------------------------------------------

# 4. Customer Portal --- Screen, Button and State Specification

## 4.1 QR entry / Quick Print

**Components/cards** - AC Scan2Print identity. - `Start Printing`
primary CTA. - Supported formats card. - Privacy and automatic deletion
note. - Help/contact link.

**Buttons** - `Start Printing` → opens upload flow. - `How It Works` →
workflow explanation. - `Help` → FAQ. - `Contact Shop` → configured
contact channel.

**States** - Ready. - Shop temporarily unavailable / maintenance. -
Invalid or expired QR link, where applicable.

## 4.2 Upload screen

**File card displays** - Filename, type and size. - Upload progress. -
Validation/processing status. - Preview action. - Remove action. -
Validation error if any.

**Buttons** - `Choose Files` → opens file picker. - `Browse Files` →
accessible alternative. - `Remove File` → removes file from the current
draft. - `Retry Upload` → retries a failed upload. - `Cancel Upload` →
cancels active upload. - `Continue` → enabled only when at least one
valid file exists.

**Validation** - Initially support PDF, JPG and PNG unless Admin enables
more. - Validate actual file content/MIME, not only extension. - Enforce
server-side file-size limits. - Reject corrupt, password-protected or
unsupported files with clear messages. - Support multi-file upload only
if enabled in settings.

## 4.3 Print setup screen

**Customer controls** - Paper size: only supported/configured sizes. -
Print type: B&W or Colour, if available. - Sides: Single or Duplex, if
available. - Copies: positive integer within Admin-configured limit. -
Optional page range only if implemented and tested. - Live estimated
price.

**Buttons** - `Preview` → opens document preview. - `Remove` → removes a
draft file. - `− / +` → adjusts copies within limits. -
`Continue to Review` → validates and advances. - `Back to Upload` →
returns without losing draft.

**Never show** - Printer name. - Printer model. - Printer selection
dropdown. - Local printer status. - Payment method or payment controls.

## 4.4 Price summary card

Display: - File/page count. - Copies. - Paper size. - B&W/Colour. -
Single/Duplex. - Line-item total. - Any configured fees/discounts. -
Final estimated total.

**Rules** - Server calculates the authoritative quote. - Frontend
estimate is display-only. - Store the agreed price snapshot when the
order is submitted. - Duplex billing is calculated per physical sheet
(not per printed side). The website only calculates and stores a
quote/print-charge reference; it does not collect or verify payment. -
No payment is collected by this website. Price is a quote/print-charge
reference only. No payment is collected, recorded as paid, or verified
by this website.

## 4.5 Review & Submit screen

**Review cards** - Uploaded file list and page counts. - Selected print
settings. - Price estimate. - Shop collection instructions. - Automatic
document deletion notice.

**Buttons** - `Edit Files` → returns to upload. - `Edit Print Options` →
returns to configuration. - `Submit Print Order` → server revalidates
the draft, locks the quote/settings, creates the order and automatically
enqueues the print job. - `Cancel` → discards the draft according to
draft cleanup policy.

**Submit behaviour** - Use an idempotency key to prevent duplicate
orders on double-click/retry. - Disable the button while submission is
processing. - Return a secure order reference/token after successful
creation. - Do not ask for UPI, cash, UTR or Admin approval.

## 4.6 Order status page

**Timeline** - Order received. - Files validated. - Queued. - Bridge
received job. - Printing. - Print completion confirmed. - Documents
deleted. - Ready for collection (separate from print completion).

**Cards** - Order reference. - Print settings. - Current status. - Quote
/ print-charge reference (not a payment status). - Collection
instructions. - Document deletion status.

**Buttons** - `Refresh Status`. - `Download Receipt` or
`Download Order Summary` (metadata only; no document attachment). -
`Contact Shop`. - `Cancel Request`, only while the job is safely
cancellable and not dispatched.

**Failure states** - File rejected. - Printer unavailable. - Bridge
disconnected. - Print failed. - Print outcome uncertain. - Deletion
pending/failed.

Explain the next step in plain language. Never expose internal printer
names, device credentials or technical logs.

------------------------------------------------------------------------

# 5. Admin Dashboard --- Modules, Cards and Buttons

## 5.1 Admin login

Fields: email, password, show/hide password.

Buttons: - `Sign In` → Firebase Auth; server verifies token and Admin
authorization. - `Show / Hide Password`. - `Forgot Password`, if
enabled. - `Sign Out`.

Only the authorized Super Admin may access privileged functions. A
Firebase account alone does not grant Admin rights.

## 5.2 Dashboard

**KPI cards** - Orders Today. - Orders Queued. - Printing. -
Completed. - Failed / Needs Attention. - Documents Pending Deletion. -
Deletion Failures. - Printer / Bridge Availability.

**Widgets** - Recent orders. - Live print queue. - Printer/bridge
health. - Order trend. - Print volume by paper/type. - Recent Admin
activity. - Document purge exceptions.

**Buttons** - `View All Orders`. - `Open Print Queue`. -
`Manage Printers`. - `View Deletion Exceptions`. - `View Reports`. -
`Refresh`.

Use real database values only. Empty states should say "No data yet".

## 5.3 Print Orders

Filters: order reference, date, order status, print type, paper size and
attention state.

Table columns: reference, created time, optional customer details,
files/pages count, print options, quoted amount, order status, print
status and deletion status.

Buttons: - `View` → order details. - `Cancel` → only before dispatch and
if safe. - `Retry` → only when system confirms no physical print
occurred and retry is safe. - `Reprint` → restricted Admin action with
reason and audit log; never automatic after uncertain output.

Order detail includes print options, quote snapshot, status timeline,
printer rule decision (Admin-only), print attempts, deletion events and
audit history. Do not provide document download after purge.

## 5.4 Optional Customer Details

Store only details the customer voluntarily provides, such as name or
phone, if required for collection updates. Do not force account
creation.

Buttons: - `View Customer`. - `View Orders`. - `Export`, only if
authorized and privacy-safe.

## 5.5 Temporary File Operations / Deletion Exceptions

This is an operational exception module, not a document archive.

Show: - Order reference. - File count and total bytes. - Processing
state. - Print completion state. - Deletion state. - Last deletion
attempt. - Error category (not document content).

Buttons: - `Retry Deletion` → retries purge for confirmed-completed
jobs. - `View Deletion Log` → shows object identifiers/status, not file
contents. - `Escalate` → flags persistent deletion failure.

Do not add a routine `Download` button. Do not retain files for staff
browsing after successful completion.

## 5.6 Printer Management

**Printer cards** - Admin display name. - Detected printer identity. -
Type and capabilities. - Supported paper sizes. - Colour and duplex
support. - Default status. - Online/offline/unknown. - Last heartbeat. -
Queue count.

Buttons: - `Discover Printers`. - `Add Printer`. - `Edit`. -
`Set as Default`. - `Enable / Disable`. - `Test Print`. - `View Queue`.

**Printer rule editor** - Paper size. - B&W/Colour. - Single/Duplex. -
Assigned printer. - Priority. - Optional explicit fallback.

Buttons: `Add Rule`, `Edit Rule`, `Save Rules`, `Validate Rules`,
`Set Priority`, `Disable Rule`.

If no unambiguous rule matches, block routing and notify Admin. Never
silently send a Colour job to B&W or Duplex job to a printer without
that capability.

## 5.7 QZ Tray & Local Bridge

Status cards: - Bridge connected/disconnected. - Last heartbeat. - QZ
Tray reachable/unreachable. - Registered Windows device. - Detected
printers. - Last successful job. - Pending/failed jobs.

Buttons: - `Register Device`. - `Revoke Device`. - `Reconnect`. -
`Refresh Status`. - `View Logs`. - `Run Diagnostics`. -
`Test QZ Connection`.

Pair devices with a short-lived one-time challenge. Never display device
secrets after provisioning. Keep QZ signing private key protected.

## 5.8 Pricing Management

Pricing cards: paper size, print type, side mode, unit, amount,
effective date and enabled state.

Buttons: - `Add Price`. - `Edit`. - `Preview Calculation`. -
`Save Changes`. - `Activate`. - `Disable`.

Use server-side calculation and store price snapshots on submitted
orders. The website displays the amount but does not collect payment.

## 5.9 QR Management

QR card: QR image, destination URL, active state and creation date.

Buttons: - `Generate QR`. - `Download PNG`. - `Download SVG`. -
`Copy Link`. - `Regenerate`. - `Deactivate`.

QR points to the public Quick Print URL, never an Admin route.

## 5.10 Reports & Analytics

Reports: - Orders by date. - Print volume by paper/print type. -
Completed/failed/uncertain jobs. - Printer utilization. - Average queue
and print duration. - Document deletion success/failure rate. - Quoted
print charges, clearly labelled as quotes/charges and not collected
revenue.

Buttons: `Apply Filters`, `Export CSV`, `Print Report`, `Reset Filters`.

## 5.11 Notifications

Types: - New order. - Printer offline. - Bridge disconnected. - Queue
stalled. - File processing failed. - Print job failed. - Print outcome
uncertain. - Document deletion failed.

Buttons: `Mark Read`, `Mark All Read`, `Open Related Order`,
`Configure Alerts`.

## 5.12 Settings & Activity Logs

Settings groups: - Shop profile and hours. - Supported file types and
size limits. - Upload retention and draft expiry. - Print limits and
pricing. - Customer-facing notices. - Automatic deletion policy. -
Notification preferences. - Security settings.

Activity log: actor, action, target, timestamp, before/after values
where appropriate and reason for sensitive actions.

Buttons: `Save Settings`, `Export Logs`, `View Details`.

------------------------------------------------------------------------

# 6. Design System and Reusable Components

## Visual direction

Premium, precise print technology --- not a generic neon template.

-   Obsidian/near-black for selected hero and Admin surfaces.
-   Warm white/soft neutral for customer workflow.
-   Cyan/teal as primary accent.
-   Muted slate for secondary text.
-   Green for confirmed success, amber for pending, red for errors.
-   Use glow selectively; prioritize readability and trust in upload and
    review screens.

## Component inventory

**Global** - `SiteHeader`, `MobileNavigation`, `SiteFooter` -
`PageContainer`, `SectionHeading`, `Breadcrumbs` - `StatusBadge`,
`EmptyState`, `ErrorState`, `LoadingSkeleton` - `ConfirmDialog`,
`ToastProvider`, `HelpPopover`

**Customer** - `ShopQrEntryCard`, `UploadDropzone`, `UploadedFileCard` -
`FilePreviewDialog`, `PrintOptionsPanel`, `CopiesStepper` -
`PaperSizeSelect`, `PrintTypeToggle`, `SidesToggle` -
`PriceBreakdownCard`, `OrderReviewCard`, `OrderTimeline` -
`ReceiptCard`, `AutoDeleteNotice`

**Admin** - `AdminSidebar`, `AdminTopbar`, `KpiCard`, `DataTable` -
`FilterBar`, `OrderDetailPanel`, `PrinterCard` - `PrinterRuleEditor`,
`BridgeHealthCard`, `PrintQueueTable` - `DeletionStatusCard`,
`DeletionExceptionTable` - `PricingRuleCard`, `QrCodeCard`,
`ActivityLogTable`, `ReportChart`

**Bridge/device** - `DevicePairingPanel`, `BridgeStatusIndicator` -
`QzTrayStatus`, `PrinterDiscoveryList` - `JobAttemptTimeline`,
`DiagnosticsPanel`

## Button standards

Every button has default, hover, focus, pressed, disabled and loading
states, keyboard support and accessible name.

  Variant       Use
  ------------- --------------------------------------------
  Primary       Continue, Submit Print Order
  Secondary     Back, Preview, View Details
  Ghost         Low-emphasis navigation
  Destructive   Cancel, Delete, Revoke
  Success       Mark resolved, where appropriate
  Icon-only     Search, close, menu; always labelled
  Loading       Prevent duplicate submission while waiting

## Card standards

Use distinct patterns for KPI summaries, files, order review,
printer/device health, deletion exceptions, tables and warnings. Avoid
identical cards everywhere and excessive nested glass panels.


## 6.1 Spatial Liquid Glass component architecture

This section defines implementation boundaries and reusable component contracts.
It does not define exact visual styling, page placement, shader values or motion
curves; those belong to the companion UI/UX and Animation specifications.

| Architecture ID | Component responsibility | Allowed implementation boundary |
|---|---|---|
| `SGC-DOCK` | Reusable dock/container for grouped navigation or actions | Render only where the UI/UX specification assigns it; must not hide essential navigation or actions |
| `SGC-TILE` | Individual spatial glass action/control surface | Wrap an existing semantic button/control; must preserve its action, label and state |
| `SGC-PANEL` | Larger glass surface for related content or controls | Container only; existing business logic remains in the underlying page/component |
| `SGC-GROUP` | Related controls presented as one visual group | Must preserve each control's independent value, validation and accessibility semantics |
| `SGC-FLOAT` | Decorative or contextual floating glass element | Non-interactive by default; must not cover content or intercept input |
| `SGC-ICON` | Icon presentation contract inside spatial controls | SVG/icon remains crisp 2D; glass/refraction belongs to its container/material, not the icon paths |

### Component rules

- These IDs are reusable presentation components, not new product features,
  routes, database entities, roles or workflow states.
- Existing buttons, forms, menus, tabs and navigation retain their current
  semantic HTML, keyboard behaviour, accessible names and business actions.
- Do not introduce a dock, floating control or glass panel on a page unless
  the UI/UX MD specifies its placement and purpose.
- Do not place a visual glass layer above document previews, file content,
  validation messages, order totals or other information whose legibility is
  operationally important.
- Do not create one WebGL renderer/context per icon, tile or panel. Spatial
  surfaces should share the approved rendering infrastructure.
- Decorative floating elements must not be focusable unless they perform a
  documented action.
- No new customer printer selector, payment UI, staff role or per-order Admin
  approval is introduced by these components.

## 6.2 Spatial rendering and application boundaries

- Three.js / React Three Fiber and shader-based rendering are optional
  presentation infrastructure. They must be loaded only on routes/components
  that actually use spatial materials.
- Keep the customer upload, print configuration, review/submit and order
  status workflows lightweight. No full-screen 3D scene or expensive
  continuous rendering is permitted in these critical task flows.
- If a specified spatial control surface is used in a workflow route, it
  must be a bounded control material with a static/CSS fallback; it must not
  delay upload, validation, quote calculation, order submission or status
  visibility.
- Reuse shared renderer resources, materials and environment assets. Avoid
  duplicate WebGL contexts and unbounded animation loops.
- Rendering must respect `prefers-reduced-motion`, device capability and
  visibility/lifecycle state. Pause or reduce work when the component is
  off-screen, hidden or not interactive.
- If WebGL is unavailable, initialization fails, the device is constrained
  or the user requests reduced motion, preserve the same controls and
  information using the accessible non-WebGL fallback.
- The Animation MD owns exact material parameters, geometry, shader/refraction
  behaviour, motion tokens, interaction physics, renderer quality profiles
  and animation acceptance tests. The UI/UX MD owns exact placement,
  dimensions, visual hierarchy, typography, colour and responsive behaviour.
  This Architecture MD owns component boundaries and system-level constraints.

## Motion standards

-   Marketing hero: controlled cinematic motion.
-   Customer portal: subtle and fast feedback.
-   Admin: restrained transitions.
-   Respect `prefers-reduced-motion`.
-   No 3D on upload/review screens.
-   Motion must not delay essential tasks.

------------------------------------------------------------------------

# 7. Database Domain Model

Final schema and migrations are designed in the database phase.
Recommended domains:

## Identity

-   `admin_users`
-   `admin_audit_logs`
-   `device_registrations`

## Customer and orders

-   `customers` (optional/guest details)
-   `orders`
-   `order_items`
-   `order_status_events`

## Files

-   `files`
-   `file_processing_jobs`
-   `file_access_logs`
-   `document_deletion_jobs`
-   `document_deletion_events`

## Printing

-   `printers`
-   `printer_capabilities`
-   `printer_rules`
-   `print_jobs`
-   `print_job_attempts`
-   `print_queue_events`
-   `bridge_heartbeats`
-   `print_results`

## Configuration and communication

-   `pricing_rules`
-   `qr_codes`
-   `shop_settings`
-   `notifications`

## Reliability

-   `idempotency_keys`
-   `outbox_events`
-   `system_events`
-   `error_logs`

### Data rules

-   Use UUIDs or similarly unguessable internal IDs.
-   Public order access uses a separate secure token.
-   Store money as integer paise or a rigorously defined decimal type;
    never floating point.
-   Store an immutable order quote snapshot.
-   Record printer rule decision on each job.
-   Store print attempts separately from logical print jobs.
-   Store deletion state, timestamps and object identifiers, not
    document content.
-   Enforce uniqueness and valid states with database constraints.
-   After purge, retain only minimum operational metadata required for
    order history, accounting/charge reference and audit.
-   Never store document text, thumbnails or file bytes in logs.

------------------------------------------------------------------------

# 8. Order, Print and Deletion State Machines

## Order states

`DRAFT → VALIDATING → READY_TO_SUBMIT → QUEUED → PRINTING → PRINT_COMPLETED → DOCUMENTS_PURGING → COMPLETED`

Exception states: `VALIDATION_FAILED`, `ROUTING_BLOCKED`,
`PRINTER_OFFLINE`, `BRIDGE_DISCONNECTED`, `PRINT_FAILED`,
`PRINT_OUTCOME_UNCERTAIN`, `DELETION_PENDING`, `DELETION_FAILED`,
`CANCELLED`, `EXPIRED`.

## Print job states

`CREATED`, `READY`, `QUEUED`, `CLAIMED`, `DISPATCHED_TO_BRIDGE`,
`SUBMITTED_TO_QZ`, `PRINTING`, `COMPLETED`, `FAILED`, `TIMED_OUT`,
`NEEDS_RECONCILIATION`, `CANCELLED`.

## Document deletion states

`NOT_READY`, `PENDING`, `IN_PROGRESS`, `PURGED`, `PARTIAL_FAILURE`,
`FAILED`, `RETRY_SCHEDULED`.

## Reliability rule

A software "job submitted" response does not prove every physical page
emerged. The bridge should report the strongest completion evidence
available from QZ Tray, the Windows spooler and the printer. If the
result is uncertain, set `NEEDS_RECONCILIATION`; retain the document
temporarily and require safe recovery. Delete only after completion is
confirmed according to the tested hardware policy.

------------------------------------------------------------------------

# 9. Automatic Order and Print Flow

1.  Customer scans the shop QR and opens Quick Print.
2.  Customer uploads one or more documents.
3.  Server validates file content, size, format and processing result.
4.  Customer selects paper size, B&W/Colour, Single/Duplex and copies.
5.  Server calculates the quote.
6.  Customer reviews the files and settings.
7.  Customer clicks `Submit Print Order`.
8.  Server revalidates the order, creates an order record and print job,
    and writes an outbox event transactionally.
9.  Print queue automatically makes the job available to the
    authenticated Local Bridge.
10. Printer Rules Engine selects the Admin-configured compatible
    printer.
11. Local Bridge communicates with existing QZ Tray.
12. QZ Tray submits the job through the Windows printer driver.
13. Bridge reports print progress/result.
14. After confirmed successful physical completion, backend starts
    document purge.
15. Purge worker deletes original uploads, converted print files,
    previews, thumbnails and temporary document files from active
    storage.
16. Backend verifies deletion and records purge result.
17. Order becomes `COMPLETED` only when print completion and required
    active-storage purge are confirmed. If purge fails, mark
    `DELETION_FAILED`, alert Admin and retry automatically.
18. Customer sees "Print completed" and "Documents deleted" status.

There is no payment step and no per-order Admin approval step.

------------------------------------------------------------------------

# 10. Printer Rules and Routing

Admin configures: - Printer registration and display name. - Paper
support. - B&W/Colour capability. - Single/Duplex capability. - Default
printer. - Rule priority. - Optional explicit fallback. -
Enabled/disabled state.

Customer selects only supported print attributes; customer never submits
a printer ID.

The server evaluates customer print attributes against Admin rules and
selects a registered compatible printer. If no unambiguous rule matches,
block routing and notify Admin. Never silently route to an incompatible
printer.

------------------------------------------------------------------------

# 11. Local Print Bridge + Existing QZ Tray

## Local Bridge responsibilities

-   Run on the shop Windows PC.
-   Start automatically after reboot.
-   Register device securely.
-   Maintain authenticated connection/polling.
-   Send heartbeat and diagnostics.
-   Fetch only jobs assigned to this device.
-   Validate job authorization.
-   Communicate with existing QZ Tray.
-   Send dispatch acknowledgements and results.
-   Reconnect safely.
-   Keep local logs without unnecessarily recording document contents.

## Device pairing

1.  Admin clicks `Register Device`.
2.  Server creates a short-lived one-time pairing challenge.
3.  Bridge completes pairing.
4.  Server stores device identity and credential metadata.
5.  Admin sees device registered.
6.  Admin can revoke it if the PC is replaced or compromised.

## Bridge health

`ONLINE`, `DEGRADED`, `OFFLINE`, `UNREGISTERED`, `REVOKED`.

**Technical distinction:** QZ Tray is the local print runtime; the
bridge is the cloud-to-local delivery and recovery layer. A cloud server
cannot directly access the shop PC's localhost QZ endpoint. The bridge
or an authenticated persistent browser session on the shop PC must
perform local communication.

------------------------------------------------------------------------

# 12. Document Processing and Permanent Deletion Pipeline

## Before printing

1.  Customer selects a file.
2.  Frontend performs basic type/size checks for immediate feedback.
3.  Upload goes to private temporary/draft storage.
4.  Server validates actual content, MIME and size.
5.  Malware scan runs before print eligibility.
6.  PDF processor checks readability, page count and supported features.
7.  Image processor checks dimensions/resolution and orientation.
8.  Generate preview/thumbnail only as needed.
9.  Create print-ready file where needed.
10. Associate all source and derived objects with the order and deletion
    manifest.

## After confirmed successful printing

1.  Print subsystem emits a trusted `PRINT_COMPLETED` event.
2.  Backend verifies the event belongs to the expected job/device and is
    not a duplicate.
3.  Deletion worker loads every object in the order's deletion manifest.
4.  Delete original PDF/JPG/PNG uploads.
5.  Delete normalized/converted print files.
6.  Delete previews, thumbnails and page images.
7.  Delete temporary processing files and temporary fragments.
8.  Verify each object is absent from active Storage.
9.  Record object deletion result, timestamp and retry state without
    recording document content.
10. Mark deletion `PURGED` only when every required active object is
    deleted.
11. Update order status to `COMPLETED` after purge verification.

## If printing fails or outcome is uncertain

-   Do not delete source documents yet.
-   Keep them private and available only to the controlled recovery
    process.
-   Mark order `PRINT_FAILED` or `PRINT_OUTCOME_UNCERTAIN`.
-   Alert Admin.
-   Retry only when it is safe to establish that duplicate physical
    output will not occur.
-   Apply a short, configurable retention deadline to unresolved jobs.
-   If the retention deadline expires, follow the configured
    cancellation/deletion policy and record the outcome.

## Meaning of "permanent deletion"

The system must purge objects from active Supabase Storage and delete
associated derivatives. However, database/storage provider backups,
snapshots or disaster-recovery media may retain historical copies until
their configured retention window expires. Do not claim instantaneous
erasure from provider backups unless the backup design explicitly
guarantees it. Avoid placing document contents in logs or backups where
technically possible.

------------------------------------------------------------------------

# 13. Backend/API Module Boundaries

  ---------------------------------------------------------------------
  Module                             Operations
  ---------------------------------- ----------------------------------
  Public config                      Shop details, supported options,
                                     public pricing

  Uploads                            Create upload intent, finalize
                                     upload, inspect processing

  Documents                          Validate, count pages, preview,
                                     prepare print files

  Orders                             Create draft, calculate quote,
                                     submit order, get status by secure
                                     token

  Printers                           Discover, register, update
                                     capabilities, set default

  Printer rules                      Create/update/validate routing
                                     rules

  Print queue                        Create eligible job, claim job,
                                     acknowledge stage, report result

  Devices                            Pair, heartbeat, reconnect, revoke

  Deletion                           Create manifest, enqueue purge,
                                     delete objects, verify deletion,
                                     retry

  Reports                            Filter/export authorized
                                     operational summaries

  Settings                           Read/update shop, pricing, limits
                                     and retention configuration
  ---------------------------------------------------------------------

All APIs must validate input, authenticate and authorize protected
actions, rate-limit public endpoints, use idempotency for order
submission and print dispatch, and keep secrets server-side. Never trust
client-supplied price or printer ID.

------------------------------------------------------------------------

# 14. Notifications and Monitoring

## Customer events

-   Order received.
-   Files validated.
-   Order queued.
-   Printing started, where reliably known.
-   Print completed.
-   Documents deleted.
-   Print failed / needs shop assistance.
-   Deletion delayed, if customer needs to know.

## Admin events

-   New order.
-   Printer offline.
-   Bridge disconnected.
-   Queue stalled.
-   File processing failed.
-   Print job failed.
-   Print outcome uncertain.
-   Document deletion failed.
-   Repeated deletion retry failure.

Monitor frontend errors, API latency, database/storage/function
failures, bridge heartbeat age, QZ reachability, queue age, print
failure rate and deletion success/failure rate. Never log secrets or
document contents.

------------------------------------------------------------------------

# 15. Phase-wise Implementation Roadmap

Every phase must produce reviewable artifacts and pass its completion
gate before dependent work proceeds.

## PHASE 01 --- Product Discovery and Scope Lock

**Goal:** Remove business-rule ambiguity.

Tasks: 1. Confirm sitemap and Admin modules vs tabs. 2. Confirm guest
journey and optional customer details. 3. Confirm allowed formats and
file-size limits. 4. Confirm paper sizes, copy limits, colour and duplex
support. 5. Lock duplex billing as per physical sheet and define the
quote rounding rule. 6. Confirm that the website only calculates and
stores a quote/print-charge reference; it does not collect or verify
payment. 7. Inventory printers and capabilities. 8. Confirm number of
shop PCs/print devices. 9. Define cancellation, partial print, failure
and reprint policy. 10. Define successful-print confirmation method for
each actual printer. 11. Define immediate post-print purge and
unresolved-job retention policy. 12. Write acceptance criteria for every
action.

**Deliverables:** PRD, sitemap, customer journey, Admin workflow,
printer inventory, deletion policy, risk register.\
**Gate:** Owner approves all business rules; no payment flow appears in
scope.

## PHASE 02 --- UX, Visual System and Component Specification

**Goal:** Design the real product, not only the hero.

Tasks: 1. Define colour, typography, spacing, radius, shadow and motion
tokens. 2. Design desktop/tablet/mobile layouts. 3. Design customer
empty/uploading/processing/invalid/review/queued/printing/completed/deleted
states. 4. Design Admin tables, filters, printer offline, bridge
disconnected and deletion-failure states. 5. Specify buttons, cards,
inputs, dialogs, tables, badges and notifications. 6. Define keyboard
focus, labels and reduced-motion behaviour. 7. Prototype complete
customer journey. 8. Prototype print queue, recovery and deletion
exception workflows.

**Deliverables:** Design file, component inventory, responsive specs,
UI/UX specification, separate Animation specification, spatial-glass
component placement map, accessibility checklist.\
**Gate:** Critical screens and states reviewed; each spatial-glass
component has a documented placement, semantic fallback and motion reference.

## PHASE 03 --- Repository and Engineering Foundation

**Goal:** Establish maintainable code and environments.

Tasks: 1. Create GitHub repository and branch strategy. 2. Set up the
framework selected in the repository/deployment decision in Section 2.1.
3. Configure lint, format, type checks and tests. 4. Configure
Tailwind/design tokens. 5. Add accessible UI primitives selectively.
6. Add environment validation. 7. Separate local, preview and production
environments. 8. Configure previews for the selected host. 9. Add CI
build/lint/type/test checks. 10. Add error monitoring baseline. 11. Add
the shared spatial-rendering boundary only if required by the approved
UI/UX and Animation specifications; keep it lazy-loaded and optional.

**Deliverables:** App shell, CI, safe environment template, engineering
notes.\
**Gate:** Clean clone can install, test and build; non-WebGL routes and
fallback mode work without initializing the 3D renderer.

## PHASE 04 --- Database and Security Foundation

**Goal:** Establish authoritative data.

Tasks: 1. Design schema and relationships. 2. Create versioned SQL
migrations. 3. Add constraints, indexes and unique keys. 4. Configure
RLS for exposed tables. 5. Configure private Storage buckets. 6. Define
storage access policies. 7. Add secure server-side database access. 8.
Add audit/event tables. 9. Define backup and restore. 10. Test
cross-customer access denial. 11. Define document retention and cleanup
jobs.

**Deliverables:** ER diagram, migrations, RLS matrix, Storage matrix,
backup runbook.\
**Gate:** Automated tests prove customer and Admin data isolation.

## PHASE 05 --- Authentication and Authorization

**Goal:** Secure one Super Admin.

Tasks: 1. Configure Firebase email/password. 2. Verify ID tokens
server-side. 3. Maintain explicit Admin allowlist/authorization record.
4. Protect Admin routes and APIs. 5. Add session expiry and logout. 6.
Add password reset if enabled. 7. Log login and sensitive actions. 8.
Test expired/revoked tokens.

**Deliverables:** Auth flow, middleware, protected routes, tests.\
**Gate:** Arbitrary Firebase users cannot access Admin.

## PHASE 06 --- Public Website

**Goal:** Build marketing/information layer.

Pages: Home, Features, How It Works, Pricing, Demo, About, Support/FAQ,
Contact.

Home sections: 1. Header/navigation. 2. Cinematic hero and scan-to-print
story. 3. Quick Print CTA. 4. Supported options. 5. How it works. 6.
Pricing preview. 7. Privacy and automatic deletion explanation. 8. Shop
information. 9. FAQ preview. 10. Footer.

Buttons: `Quick Print`, `See How It Works`, `View Pricing`,
`Contact Shop`, `Get Directions` (only with verified map link).

**Gate:** Links work, mobile is verified, accessibility/performance
budgets pass; any spatial hero/control surfaces use the approved shared
renderer and have a tested static fallback.

## PHASE 07 --- Customer Portal and Draft Orders

**Goal:** Let customers prepare and submit orders without printer or
payment selection.

Tasks: 1. QR/direct entry. 2. Guest session and secure draft ID. 3.
Upload and progress. 4. File cards and preview. 5.
Paper/type/sides/copies controls. 6. Fetch supported options from
server. 7. Server-side quote calculation. 8. Draft order creation. 9.
Immutable quote/settings snapshot at submission. 10. Review screen and
validation. 11. Submit order using idempotency key. 12. Automatically
enqueue valid order after successful submission.

Buttons: `Choose Files`, `Remove`, `Preview`, `− / +`,
`Continue to Review`, `Back`, `Submit Print Order`.

**Gate:** Valid customer order automatically enters queue; no payment
route, payment choice or printer selector exists.

## PHASE 08 --- Document Processing and Automatic Deletion

**Goal:** Ensure files are safe and printable, then purge them after
successful printing.

Tasks: 1. Validate file content and MIME. 2. Enforce limits. 3. Malware
scan. 4. PDF page count and preview. 5. Image orientation/resolution
checks. 6. Handle corrupt/password-protected files. 7. Generate
print-ready files and deletion manifest. 8. Delete all original and
derived objects after confirmed print completion. 9. Verify
active-storage deletion. 10. Retry deletion failures and alert Admin.
11. Apply a separate retention policy to failed/uncertain jobs.

**Gate:** Invalid files cannot print; completed jobs trigger verified
purge of every active document object.

## PHASE 09 --- Admin Dashboard

**Goal:** Complete operational control without per-order approval.

Modules: Dashboard, Orders, Optional Customers, Temporary File/Deletion
Exceptions, Printers, QZ/Bridge, Pricing, QR, Reports, Notifications,
Settings/Logs.

Implement search, filters, sorting, pagination, detail views,
confirmation dialogs, empty/loading/error/success states and audit
trails.

There are no payment approvals, payment rejections, cash confirmations
or UTR review screens.

**Gate:** Admin can manage settings and resolve technical exceptions;
normal orders print without Admin intervention.

## PHASE 10 --- Printer Discovery and Rules Engine

**Goal:** Admin-only deterministic routing.

Tasks: discover via bridge/QZ, register identity, store capabilities,
configure paper/type/sides/default/priority/fallback, validate conflicts
and test rules.

**Gate:** Correct compatible printer is selected from saved Admin rules;
unmatched jobs are blocked and surfaced to Admin.

## PHASE 11 --- Local Print Bridge and QZ Tray

**Goal:** Secure cloud-to-shop communication.

Tasks: define device protocol, one-time pairing, secure credentials,
Windows background service, auto-start, authenticated
polling/connection, heartbeat, QZ integration, signing/trust, printer
discovery, acknowledgements, reconnect and diagnostics.

**Gate:** Only registered devices receive assigned jobs; secrets are
protected; QZ test succeeds on shop PC.

## PHASE 12 --- Persistent Print Queue and Recovery

**Goal:** Observable, recoverable print dispatch.

Tasks: persistent jobs, transactional outbox, unique IDs/idempotency,
claim lease, dispatch acknowledgement, attempt records, timeout,
controlled retry, stale-job detection, reconciliation state and
Admin-authorized reprint.

**Gate:** No silent job loss; ambiguous physical outcomes require
reconciliation, not blind retry.

## PHASE 13 --- Document Purge Worker and Retention Controls

**Goal:** Make automatic deletion reliable and auditable.

Tasks: 1. Create deletion manifest for every source/derived object. 2.
Trigger purge only from trusted confirmed-completion event. 3. Delete
all manifest objects from active Storage. 4. Verify absence after
deletion. 5. Make purge idempotent. 6. Retry transient failures with
bounded backoff. 7. Alert Admin on permanent failures. 8. Retain only
deletion metadata and minimal order records. 9. Apply configured cleanup
to expired drafts and failed/uncertain orders. 10. Document provider
backup-retention limitation.

**Gate:** Successful test print results in all active document objects
being deleted and verified; failed print does not prematurely delete
recovery files.

## PHASE 14 --- Tracking, Notifications and Reports

**Goal:** Accurate status for customer and Admin.

Tasks: persisted status timeline, customer status page, Admin alerts,
queue/printer health, print volume, failed jobs, deletion
success/failure and printer utilization.

**Gate:** Status is driven by persisted server events, not optimistic UI
assumptions.

## PHASE 15 --- Security, Quality and Performance Testing

Test RLS, Admin auth, token expiry, upload abuse, MIME spoofing, signed
URL expiry, rate limits, device revocation, secret exposure, guest
order, multi-file upload, pricing, order idempotency, printer routing,
QZ dispatch, recovery, document purge, deletion retry, keyboard
navigation, reduced motion and mobile responsiveness.

**Gate:** Critical security, regression and end-to-end tests pass;
spatial controls pass reduced-motion, keyboard, WebGL-failure, fallback,
mobile and performance checks defined in the Animation MD.

## PHASE 16 --- Real Hardware Acceptance

Test actual Windows PC and printers: QZ installed/running, bridge
startup after reboot, internet outage/reconnect, printer offline,
configured paper sizes, B&W/Colour, Single/Duplex, copies, multi-file
order, large permitted PDF, corrupt PDF, out-of-paper reporting where
supported, restart during queue/dispatch, ambiguous outcome, duplicate
submit, missing printer rule, confirmed completion and deletion
verification.

**Gate:** Physical output, recovery and deletion behaviour match
documented policy; test evidence recorded.

## PHASE 17 --- Production Deployment and Operations

Tasks: production domain/HTTPS, secrets, Cloudflare deployment (or
another commercially permitted host selected after quota review),
reviewed migrations, Edge Functions, Firebase Admin config, private
Storage policies, bridge install/pairing, QZ trust/signing, printer
rules, backups/restore, Free-tier error monitoring where quotas permit,
otherwise structured application/Bridge logs, smoke tests, rollback plan
and Admin training.

**Gate:** Signed production checklist, active monitoring, verified
backup and successful real print + document purge.

------------------------------------------------------------------------

# 16. Final Customer-to-Printer Workflow

``` text
CUSTOMER SCANS SHOP QR
        |
        v
   OPEN QUICK PRINT
        |
        v
   UPLOAD DOCUMENT(S)
        |
        v
    SERVER VALIDATION
        |
        v
   SELECT PRINT OPTIONS
   Paper / Colour / Sides / Copies
        |
        v
    SERVER CALCULATES QUOTE
        |
        v
    REVIEW PRINT ORDER
        |
        v
    SUBMIT PRINT ORDER
        |
        v
    AUTOMATIC PRINT QUEUE
        |
        v
    ADMIN-SAVED PRINTER RULE
        |
        v
    AUTHENTICATED LOCAL BRIDGE
        |
        v
          QZ TRAY
        |
        v
    WINDOWS PRINTER DRIVER
        |
        v
       PHYSICAL PRINT
        |
        v
  PRINT COMPLETION CONFIRMED
        |
        v
  BACKEND PURGES ALL DOCUMENT FILES
        |
        v
  VERIFY ACTIVE-STORAGE DELETION
        |
        v
    ORDER STATUS COMPLETED
        |
        v
    CUSTOMER COLLECTS PRINT
```

No UPI, no Cash, no payment gateway, no UTR, no payment screen and no
per-order Admin approval.

------------------------------------------------------------------------

# 17. Production Release Checklist

## Product and UX

-   [ ] All agreed routes implemented.
-   [ ] Guest customer journey works.
-   [ ] Customer cannot see or select printer.
-   [ ] No payment or UTR flow exists.
-   [ ] Every button has correct behaviour and loading/error states.
-   [ ] Mobile and accessibility checks pass.

## Orders

-   [ ] Valid submission automatically creates print job.
-   [ ] Idempotency prevents duplicate order creation.
-   [ ] Price/print settings snapshot is stored.
-   [ ] Customer sees accurate status.

## Documents

-   [ ] Private storage.
-   [ ] File validation and malware scanning.
-   [ ] Page count and preview.
-   [ ] Original and derived file manifest.
-   [ ] Successful print triggers purge.
-   [ ] Purge verifies all active objects deleted.
-   [ ] Failed/uncertain jobs retain documents only under controlled
    retention.
-   [ ] Backup-retention limitation documented.

## Printing

-   [ ] Admin printer discovery.
-   [ ] Admin printer rules.
-   [ ] No ambiguous routing.
-   [ ] QZ Tray connected.
-   [ ] Bridge authenticated.
-   [ ] Physical test prints passed.
-   [ ] Print completion signal tested for actual printer.

## Reliability and security

-   [ ] Persistent print queue.
-   [ ] Idempotency and duplicate protection.
-   [ ] Recovery/reconciliation tested.
-   [ ] Audit trail.
-   [ ] RLS and Admin authorization verified.
-   [ ] Secrets protected.
-   [ ] Backup/restore tested.
-   [ ] Monitoring and rollback active.

------------------------------------------------------------------------

# 18. Definition of Done

The system is not complete merely because the homepage looks finished or
the dashboard loads.

AC Scan2Print is production-ready only when: 1. A real customer scans
the QR and submits a valid print order. 2. The backend validates files
and settings. 3. A valid submitted order automatically enters the
persistent print queue. 4. The server selects a printer using
Admin-saved rules. 5. The shop PC securely receives the job through
Local Print Bridge. 6. Existing QZ Tray sends the job to the correct
Windows printer. 7. The system records reliable completion or marks an
uncertain outcome for reconciliation. 8. After confirmed successful
printing, all active document originals and derivatives are deleted and
deletion is verified. 9. Customer and Admin see accurate persisted
status. 10. Security, recovery and real-hardware tests pass.

**Final operating principle:** Customer scans QR → uploads → configures
→ submits → backend queues → Admin-configured printer is selected →
Local Bridge → existing QZ Tray → physical print → confirmed completion
→ automatic document purge → order completed.

------------------------------------------------------------------------

# 19. Free-First Scope Lock and Additional Reliability Requirements

## 19.1 Features intentionally excluded from the initial free release

Do not add these until a real operational need and budget are approved:

-   Paid email/SMS/WhatsApp notifications.
-   Paid analytics or session replay.
-   Paid PDF conversion APIs.
-   Paid cloud antivirus APIs.
-   Paid print-management SaaS.
-   Paid queue/broker service.
-   Paid CDN/WAF add-ons.
-   Paid AI features or AI document processing.
-   Paid custom domain (use provider subdomain during pilot).
-   Paid QZ vendor certificate unless the business chooses that route.

The absence of these services must not break the core QR → upload →
configure → submit → print → purge workflow.

## 19.2 Guest abuse protection

-   Create a short-lived anonymous draft/session identifier; do not
    treat it as an authenticated customer identity.
-   Apply IP/session rate limits, Turnstile verification, maximum files
    per order, maximum bytes per order, maximum pages per order and
    daily limits.
-   Use server-side validation for every limit; frontend checks are only
    UX.
-   Expire abandoned drafts and purge their temporary files
    automatically.
-   Avoid retaining raw IP addresses longer than operationally
    necessary; document the privacy/retention policy.

## 19.3 File safety and local cleanup

-   Validate file signature, MIME type, extension, size, page count and
    PDF integrity on the server/isolated processing layer.
-   Run ClamAV or an equivalent maintained scanner before a file becomes
    print-eligible. Record scan result and signature timestamp, not
    document contents.
-   Use random internal object keys; never use customer filenames as
    storage paths.
-   Keep all object storage private and use short-lived, scoped access.
-   After successful print confirmation, purge originals, generated
    PDFs, rasterized pages, previews, thumbnails, temporary fragments
    and app-owned Bridge temporary files.
-   Do not manually delete active Windows spooler files. Let the Windows
    Print Spooler manage active spool files; clean only app-owned
    temporary files after the job is safely finished.
-   Do not claim deletion from printer internal memory, OS backups,
    provider backups or snapshots unless the relevant platform actually
    supports and verifies that operation. State the retention limitation
    in the privacy notice.

## 19.4 Print completion, partial jobs and collection

Track status at both order and individual print-job/file level. A
multi-file order may partially succeed.

Suggested order lifecycle:

`DRAFT → VALIDATING → QUOTED → SUBMITTED → QUEUED → DISPATCHED → PRINTING → PRINT_COMPLETED → DOCUMENTS_PURGING → COMPLETED`

Separate collection lifecycle:

`NOT_READY → READY_FOR_COLLECTION → COLLECTED`

Exception states include:

`VALIDATION_FAILED`, `BRIDGE_OFFLINE`, `PRINTER_OFFLINE`,
`PRINT_FAILED`, `PARTIALLY_PRINTED`, `OUTCOME_UNCERTAIN`,
`PURGE_PENDING`, `PURGE_FAILED`, `CANCELLED`, `EXPIRED`.

-   `PRINT_COMPLETED` means all required print jobs have a confirmed
    completion result according to the tested printer/driver signal.
-   `COMPLETED` means the required print completion and active-storage
    purge checks have passed.
-   `COLLECTED` is a separate event and must not be inferred from
    printing.
-   For partial printing, record each file/job result and show Admin a
    clear reconciliation action. Never silently reprint successful
    files.
-   QZ job submission is not proof that physical paper emerged.
    Reconcile uncertain jobs before retrying.

## 19.5 Print settings and pricing rules

-   Support only settings that the selected printer can actually
    perform: paper size, colour/B&W, simplex/duplex, orientation,
    scaling, margins, copies and (if tested) page range/collation.
-   Do not silently substitute an unsupported setting. Show a clear
    error or apply a documented Admin-configured fallback.
-   Calculate duplex charges per physical sheet, not per printed side.
-   Multiply by copies and apply the configured rounding rule in paise.
-   Store a quote snapshot: page count per file, copies, sides, paper
    size, colour mode, physical-sheet count, unit rates, line totals and
    final quoted amount.
-   The website does not accept money. The quote is informational and is
    not a payment confirmation.

## 19.6 Local Bridge security and recovery

-   Pair the Bridge to the cloud using a one-time enrollment code, then
    issue a device-specific credential. Never ship a shared permanent
    secret in the installer.
-   Support credential rotation and immediate device revocation from
    Admin.
-   Use outbound HTTPS/WebSocket connections from the shop PC; do not
    expose a public inbound port on the shop router.
-   Verify every job belongs to the paired Bridge and configured shop.
-   Store credentials in Windows-protected storage where practical.
-   Start the Bridge automatically after Windows reboot; use a free
    Windows service wrapper such as WinSW if needed.
-   Maintain heartbeat, last-seen time, software version and queue
    lease.
-   Detect stale leases and stuck jobs. A Bridge restart must reconcile
    in-flight jobs before retrying.
-   Keep a bounded local queue/cache. Encrypt locally cached documents
    where practical and purge app-owned local copies after confirmed
    completion.
-   If internet is unavailable, pause new cloud dispatch and preserve
    job state. Do not claim cloud status updates while disconnected.

## 19.7 Printer routing and queue policy

-   Admin defines printer capability profiles and routing rules.
-   Match paper size, colour capability, duplex capability and other
    enabled settings before dispatch.
-   If no compatible printer is online, keep the order queued with a
    clear unavailable status; never route to an incompatible printer
    silently.
-   Configure maximum concurrent jobs per printer, queue priority,
    stuck-job timeout and retry ceiling.
-   Keep a per-attempt record with job ID, printer rule ID, Bridge ID,
    timestamps and result category. Do not log document contents.

## 19.8 Privacy, retention and recovery

-   Publish a concise privacy notice explaining guest uploads, temporary
    processing, automatic deletion after successful print and
    backup/provider retention limitations.
-   Order access uses high-entropy public tokens; do not use sequential
    IDs.
-   Keep signed download links short-lived and scoped to a single
    object.
-   Restrict Admin file exception access and log every privileged
    action.
-   Define retention for abandoned drafts and failed/uncertain jobs.
-   Test Windows PC reboot, Bridge crash, QZ Tray restart, internet
    outage, printer jam/offline, database restore and storage deletion
    retry.
-   Maintain a documented manual fallback process for when the free
    cloud tier pauses or reaches quota.

------------------------------------------------------------------------

# 20. Spatial Liquid Glass Cross-Document Integration Contract

This section connects the Architecture, UI/UX and Animation specifications.
It does not supersede the existing locked product decisions or authorize
new product functionality.

## 20.1 Source-of-truth ownership

| Concern | Authoritative document |
|---|---|
| Product scope, routes, business rules, workflows, states, APIs, data, security and deployment boundaries | This Architecture MD |
| Page layouts, component placement, visual hierarchy, typography, colours, responsive behaviour and icon system | UI/UX Design Specification |
| 3D geometry, liquid-glass materials, shaders, refraction, lighting, motion timing, interaction physics, rendering profiles and motion tests | Animation & 3D Specification |

If documents conflict, do not silently choose or invent a replacement. Report
the exact section IDs and conflicting statements, then request a decision.

## 20.2 Required component mapping

The UI/UX specification must identify where each of the following is used,
or explicitly mark it as not used:

- `SGC-DOCK`
- `SGC-TILE`
- `SGC-PANEL`
- `SGC-GROUP`
- `SGC-FLOAT`
- `SGC-ICON`

The Animation specification defines how an approved instance behaves.
The Architecture layer ensures that these are presentation components only
and that existing application actions and states remain authoritative.

## 20.3 Implementation rules for AI coding tools

Before implementing a phase:

1. Read this Architecture MD for the relevant route, workflow, data and
   integration constraints.
2. Read only the relevant UI/UX sections for the target screens and
   component placement.
3. Read only the relevant Animation sections for materials, interactions,
   rendering and motion.
4. Reuse the documented component IDs, tokens and contracts. Do not create
   parallel glass systems or replace the existing design system.
5. Do not infer a new route, feature, field, state, role, database table,
   payment flow or printer-selection control from a visual reference.
6. If a required decision is absent or contradictory, stop that dependent
   implementation and report the missing decision with the relevant section
   references.

## 20.4 Non-regression requirements

- The product remains a guest QR-to-print workflow with no website payment
  collection or payment workflow.
- One Super Admin remains the only privileged application role.
- Printer selection and routing remain Admin/system controlled.
- Valid submitted orders remain automatically eligible for the print queue;
  no per-order Admin approval is added.
- Existing print, recovery, collection and document-purge state semantics
  remain unchanged.
- Spatial rendering must never become a dependency for uploading, validating,
  quoting, submitting, tracking or printing an order.
- No visual effect may obscure document information, operational status,
  prices/quotes, accessible labels or critical actions.

## 20.5 Version 1.1 change log

- Added architecture contracts for `SGC-DOCK`, `SGC-TILE`, `SGC-PANEL`,
  `SGC-GROUP`, `SGC-FLOAT` and `SGC-ICON`.
- Clarified that spatial glass is a presentation layer, not a product feature
  or business-logic layer.
- Expanded the 3D technology boundary from marketing-only use to approved
  spatial-glass surfaces while preserving lightweight critical print flows.
- Added shared-renderer, lazy-loading, lifecycle, reduced-motion and
  non-WebGL fallback requirements.
- Added cross-document authority, AI implementation and non-regression rules.
- Updated relevant implementation phase deliverables and acceptance gates.
- Preserved existing routes, product decisions, database domains, APIs,
  workflow states, security rules, free-first deployment constraints and
  print/purge behaviour.

---

# 21. Official Pricing and Licence References

These references are for rechecking current terms before deployment.
Provider quotas and commercial-use terms can change.

-   Supabase pricing: https://supabase.com/pricing
-   Supabase free-plan and billing behaviour:
    https://supabase.com/docs/guides/platform/billing-on-supabase
-   Supabase egress limits:
    https://supabase.com/docs/guides/storage/serving/bandwidth
-   Cloudflare Workers limits:
    https://developers.cloudflare.com/workers/platform/limits/
-   Cloudflare Pages limits:
    https://developers.cloudflare.com/pages/platform/limits/
-   Firebase pricing plans:
    https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
-   Firebase Authentication usage limits:
    https://firebase.google.com/docs/auth
-   Vercel Hobby plan restrictions: https://vercel.com/docs/plans/hobby
-   QZ Tray licensing: https://qz.io/docs/licensing
-   QZ Tray FAQ / silent printing certificate note:
    https://github.com/qzind/tray/wiki/FAQ
-   ClamAV: https://www.clamav.net/
-   PDF.js: https://mozilla.github.io/pdf.js/
-   Uptime Kuma: https://github.com/louislam/uptime-kuma
-   WinSW: https://github.com/winsw/winsw

**Final cost rule:** Do not label a service "free forever" or
"unlimited". Record the exact plan, quota, account owner, billing
status, alert threshold and fallback behaviour in the deployment
checklist.


---

**Architecture v1.1 integrity note:** This revision adds spatial-glass component and rendering integration contracts only. It does not replace the selected stack, migrate the repository, add payment processing, change the customer journey, alter printer routing, or change order, print, collection, retention or document-purge business rules.
