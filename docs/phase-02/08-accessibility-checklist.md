# AC Scan2Print — Phase 02: Practical Accessibility & Usability Checklist

**Document ID:** `P2-AC-01`  
**Phase:** PHASE 02 — UX, Visual System & Component Specification (Task 08)  
**Status:** Complete (Design Only — WCAG 2.2 AA & Non-Visual / Non-WebGL Usability Gate)  
**Source Authorities:** Architecture MD §0.1 #14, §6.1, §6.2; UI/UX MD §4, §5, §10, §11, §14 (`13.1`), §18; Animation MD §8.3, §14, §17.3, §21.3, §22.4, §24.4

> **Core Accessibility Mandate (`UI/UX §11`, `Anim §14`):** Liquid Glass is a visual enhancement—never an excuse for low contrast, hidden controls, or missing feedback. **Zero essential status, error, or workflow step may depend solely on colour, animation, hover, or 3D WebGL.**

---

## 1. Semantic HTML & Document Structure
- [ ] **Landmarks:** Every page renders exactly one `<header>`, one `<main id="main-content">` (target of a first-focus `Skip to main content` link), `<nav aria-label="...">` for topbar/breadcrumbs/sidebar/stepper, and `<footer>` on public routes.
- [ ] **Heading Hierarchy:** Exactly one descriptive `<h1>` per route followed strictly by sequential `<h2>` and `<h3>` headings (never skip levels for visual styling).
- [ ] **Native Interactive Elements:** Use `<a href>` for route navigation (`Scan & Print Now`, `Watch Demo`, navbar items) and `<button type="button|submit">` for actions (`Choose Files`, `Remove File`, `− / +`, `Submit Print Order`, `Cancel Request`, `Retry Deletion`). Never attach click handlers to clickable `<div>` or `<span>`.
- [ ] **Group & Timeline Semantics:** Multi-option radio selections (`Paper Size`, `B&W/Colour`, `Single/Duplex`) use `<fieldset>` + `<legend>` + semantic `radiogroup`; `QuickPrintStepper`, `HowItWorksTimeline`, and `OrderStatusTimeline` use ordered lists (`<ol><li>`) with `aria-current="step"` on the active stage.
- [ ] **Tabular Data:** Admin queues, exception logs, and audit trails use native `<table>`, `<thead>`, `<th scope="col">`, and `aria-sort` on desktop/tablet (and structured semantic `<article>` lists when converted to mobile cards).

## 2. Keyboard Navigation & Focus Management
- [ ] **Full Keyboard Parity:** Every customer and Admin action (file selection, preview page steppers, copy increment/decrement, print option selection, quote check, order submit, drawer tabs, filter bars, confirmation dialogs, printer rule editor) operates 100% via `Tab`, `Shift+Tab`, `Enter`, `Space`, `Arrow` keys, and `Escape`.
- [ ] **Keyboard File Selection (`UI/UX §11`):** `FileDropzone` never relies solely on mouse drag-and-drop; the `Choose Files` / `Browse Files` control triggers the native `<input type="file">` cleanly on keyboard `Enter`/`Space`.
- [ ] **Dialog & Drawer Focus Trap (`UI/UX §11`):** `MobileNavigation`, `FilePreviewDialog`, `ConfirmDialog`, `OrderDetailsDrawer`, and `View Deletion Log` trap keyboard focus inside when open, close on `Escape` (unless an active submission/purge awaits lock), and restore focus back to the exact invoking button upon close.
- [ ] **No Focus Interception (`Anim §21.3`, §23.1`):** WebGL `<canvas>` elements, `AmbientBackground`, `FluidRibbon`, and decorative `GlassOrb` (`SGC-FLOAT`) elements have `pointer-events: none`, `aria-hidden="true"`, and are completely excluded from tab order.
- [ ] **Route Navigation Focus (`Anim §9.2`):** Page transitions immediately permit route navigation and move screen-reader/keyboard focus safely to the new route `<main>` or `<h1>`.

## 3. Visible Focus States (`Anim §8.3`, `§21.3`)
- [ ] **Universal High-Contrast Focus Ring:** Every focusable control displays `:focus-visible` styling using `--shadow-cyan-focus` (`2px` `#06101D` inner gap + `2–3px` solid `#57F1FF` ring, yielding `> 10:1` contrast against deep navy backgrounds).
- [ ] **No Colour/Glow-Only Focus:** Focus never relies solely on a faint translucent glow or subtle colour shift; the crisp outline remains visible over Material A, B, C, and D glass surfaces.

## 4. Form Labels, Optional Indicators & Descriptions
- [ ] **Explicit Label Association:** All inputs (`Name`, `Phone`, Admin `Email`/`Password`, `Copies`, `Search`, `Pricing` paise fields, `Reprint Reason`) bind `<label for="...">` explicitly (never placeholder-only labels).
- [ ] **Optional Customer Fields (`P1-DEC-04`, `UI/UX §3`):** On `/quick-print/review`, `Name` and `Phone` explicitly read `(Optional)` in their `<label>`, omit `required` / `aria-required`, and show no red/required asterisk.
- [ ] **Accessible Names on Icon-Only Controls (`UI/UX §14 / §13.1`):** Every `GlassIconButton` (`Close`, `Remove`, `Preview`, `Refresh`, `Show/Hide Password`, `−`, `+`, `Copy Link`, `Mobile Menu`) includes a clear dynamic `aria-label` (e.g., `"Remove sample_document.pdf"`, `"Increase copies to 3"`).

## 5. Error Identification & Recovery Descriptions (`UI/UX §11`, `Anim §10.3`)
- [ ] **Programmatic Error Binding:** Invalid fields and failed upload rows set `aria-invalid="true"` and link `aria-describedby` to an inline error message stating both *what failed* and *how to fix it* in plain language (e.g., *"File exceeds 15 MB per-file limit — split PDF or upload a smaller file."*).
- [ ] **Persistent Error Visibility (`Anim §10.3`):** Validation errors, `PRINT_FAILED`, `NEEDS_RECONCILIATION`, and `DELETION_FAILED` alerts stay visible until resolved or manually dismissed—never auto-hiding on a short timer.

## 6. Screen-Reader Announcements & Non-Visual Honesty (`Anim §10.2`, `§14`, `§22.4`)
- [ ] **Polite Live Updates (`aria-live="polite"`):** Upload milestones (`Started`, `Validated — 12 pages`), Quote recalculation completion (`"Updated quote total: ..."`), Print queue progression, and Admin `Mark Read` / `Settings Saved` updates announce cleanly without stealing focus.
- [ ] **Assertive Alerts (`role="alert"` / `aria-live="assertive"`):** File rejections (corrupt/encrypted/oversized/malware), submission failures, Bridge offline warnings, and Purge failure exceptions announce promptly.
- [ ] **Truthful Status Labels (`Anim §10.2`):** Screen-reader text for `SUBMITTED_TO_QZ` reads `"Sent to shop printer queue — awaiting physical completion"` (never `"Printed"`). Separate `READY_FOR_COLLECTION` status reads clearly under its own `CollectionStatus` region.
- [ ] **Decorative SVG Hiding (`UI/UX §13.3`):** Decorative icons inside cards paired with adjacent text, hero 3D illustrations, and `GlassOrb`s carry `aria-hidden="true"`.

## 7. Colour Contrast & Non-Colour Indicators (`UI/UX §4 / §3.1`, `§11`)
- [ ] **Text Contrast (`WCAG 2.2 AA`):**
  - Primary `#F7FCFF` on `#07172A` / `rgba(7,23,42,0.80)` Smoked Glass (`>= 14:1`, target `>= 4.5:1`).
  - Muted `#B9D0E2` on `#0A2340` / `rgba(10,35,64,0.68)` Frosted Glass (`>= 7.5:1`, target `>= 4.5:1`).
  - Cyan primary button labels maintain high contrast (`#06101D` deep obsidian text on `#19D9F2`–`#57F1FF` fill -> `> 10:1` contrast, instead of white-on-cyan which fails AA!).
- [ ] **Zero Moving/Busy Text Contrast Loss:** Background `FluidRibbon`s avoid passing brightly behind small body text; glass surfaces sitting behind forms and data tables use higher opacity (`>= 56%` Frosted / `>= 78%` Smoked) without surface refraction warping.
- [ ] **Colour + Icon + Text Pairing:** Every status badge (`Ready`, `Validating`, `Queued`, `Printing`, `Completed`, `Purged`, `Offline`, `Unknown`, `Needs Reconciliation`, `Failed`, `Deletion Failed`) always combines semantic colour, crisp Lucide icon, and plain text.
- [ ] **Accessible Charts (`/admin/reports`):** Every SVG `ReportChart` pairs visual bars/slices with numeric data labels or an accessible summary `<table>` fallback.

## 8. Touch Target Usability & Mobile Ergonomics (`UI/UX §5 / §4.7`, `§10.3`)
- [ ] **44×44 CSS px Minimum:** All interactive targets (`GlassButton`, `GlassIconButton`, `CopiesStepper` `−`/`+`, `PrintOptionCard`, `FAQAccordion` header, mobile menu trigger, table action icons, pagination controls) measure at least `44×44 CSS px` (`48–52px` height for primary mobile actions).
- [ ] **Spacing Between Targets:** Adjacent action buttons (`Preview` & `Remove`, `Retry` & `Cancel`, pagination `Prev`/`Next`) preserve at least `8–12px` gap to prevent accidental mis-taps on `360px` screens.
- [ ] **Zero Hover-Only Interactions (`UI/UX §10.3`, `Anim §8.2`):** Popovers (`HelpPopover`), full filename inspection, and Admin table actions never rely exclusively on `:hover`; every tooltip/detail opens via tap/focus.

## 9. Reduced-Motion Support (`Anim §14`, `§24.4`)
- [ ] **`prefers-reduced-motion: reduce` Honored Globally:**
  - Stops WebGL vertex wave deformation (`MOTION-AMBIENT`), camera parallax, orb floating, and hover lifts.
  - Converts entrance reveals, dock/card transitions, and accordion expansions to immediate state changes (`0ms` / `1ms` opacity transitions).
  - Keeps progress bars, loading indicators (static/minimal spinner or text status), focus states, and error badges 100% visible without hiding workflow information (`Anim §14`).

## 10. Responsive Text Readability (`UI/UX §4 / §3.2`, `§10.3`)
- [ ] **Minimum Readable Floor:** Mobile body text is `>= 14px` (`15–16px` standard); form `<input>` and `<select>` font size is `>= 16px` on mobile to avoid unwanted browser auto-zoom on focus.
- [ ] **Reflow & Zoom Support:** All 24 routes remain free of horizontal overflow across `360px`, `390–430px`, `768px`, `1024px`, `1366px`, and `1440px+`, and at `200%` browser text zoom.
- [ ] **Tabular Numerals:** `tabular-nums` prevents horizontal digit jitter while `UploadProgress` or `CopiesStepper` quote calculations update live.

## 11. WebGL-Independent Usability (`Arch §6.2`, `§15 P3-Gate`, `Anim §13.4`, `§17.2`, `§24.3`)
- [ ] **Zero WebGL Dependency on Workflows:** WebGL is never loaded on `/quick-print*`, `/order/*`, or `/admin/*`. Disabling WebGL in browser flags or simulating `webglcontextlost` leaves every page, navigation bar, upload dropzone, configurator, order tracker, and Admin tool completely operational using the CSS Frosted/Crystal static fallback.
