# AC Scan2Print — Phase 02: Spatial Glass Placement Map

**Document ID:** `P2-SG-01`  
**Phase:** PHASE 02 — UX, Visual System & Component Specification (Task 06)  
**Status:** Complete (Design Only — Every Spatial-Glass Element Mapped With Material, Lighting, Semantic Fallback, WebGL Fallback & Reduced Motion)  
**Source Authorities:** Architecture MD §6.1, §6.2, §20.2, §20.4; UI/UX MD §5 (`4.1`–`4.7`), §6, §7, §8, §9, §14 (`13.1`); Animation MD §3, §5, §6, §12, §13.4, §14, §20–25

> **Strict Placement Rule (`Arch §6.2`, `§20.4`, `UI/UX §8`):** The homepage hero is the **primary real-time 3D showcase**. Expensive 3D refraction and floating spheres are **never** applied to every card, form field, data table, preview pane, QR code, or Customer Quick Print upload/configure/review workflow.

---

## 1. Architecture §20.2 `SGC-*` Allocation Audit (Used vs Explicitly Not Used)

| Architecture Contract ID | Component Family | Placement Status in AC Scan2Print | Assigned Route(s) & Location |
|---|---|---|---|
| **`SGC-DOCK`** | Reusable spatial glass dock | **USED (Bounded)** | `PublicNavbar` floating header (`/` & 7 public routes); Hero `QuickPrint` 4-step indicator dock inside `HeroQuickPrintPreview` (`/`). **NOT USED** in Customer Portal task steps or Admin Sidebar/Tables. |
| **`SGC-TILE`** | Individual spatial glass control/icon tile | **USED (Bounded)** | Hero `HeroQuickPrintPreview` `PDF / JPG / PNG` format tiles (`/`), `/how-it-works` 4-step icon markers, `/features` primary story cards icons, and `/quick-print/configure` `PrintOptionCard` (`B&W/Colour`, `Single/Duplex`, `Paper Size` CSS-glass fallback tiles). **NOT USED** in dense Admin tables/rows (`UI/UX §5 / §4.7` uses bare SVG there). |
| **`SGC-PANEL`** | Large grouped spatial glass surface | **USED (Bounded)** | `/` `HeroQuickPrintPreview` (`SpatialGlassPanel`), `/` Pricing Preview & Privacy highlight panel, `/quick-print/configure` `QuoteSummary` (CSS-frosted static surface, zero live shader). **NOT USED** behind text-heavy FAQ/Support bodies or Admin tables. |
| **`SGC-GROUP`** | Coordinated group of related controls | **USED (Bounded)** | `/` Hero format-tile strip (`PDF/JPG/PNG`), `/quick-print/configure` option card groups & `CopiesStepper` (`CSS-only static glass`), `/admin/printers` top action cluster (`CSS Smoked Glass`). |
| **`SGC-FLOAT`** | Decorative floating glass orb / ribbon element | **USED (Hero Showcase & Public Transitions ONLY)** | `/` Hero 3D `GlassOrb` spheres (`2–4` small periphery spheres) & `FluidRibbon`. **EXPLICITLY NOT USED** on `/quick-print/*`, `/order/*`, or any `/admin/*` module (`Arch §6.1`, `UI/UX §8`). |
| **`SGC-ICON`** | Precision crisp 2D SVG vector inside spatial surface | **USED System-Wide (DOM Layer Only)** | Crisp Lucide/custom SVG vectors rendered cleanly **above** glass layers across all routes; never distorted by shader displacement (`UI/UX §14`, `Anim §22`). |

---

## 2. Complete Spatial-Glass Placement Map

### Entry 1: `HERO-3D-SCENE` — Homepage Principal 3D Showcase (`HERO-01`)
- **Component ID:** `SG-MAP-01` (`HeroSection` 3D Backdrop + Principal Liquid Glass Object + `FluidRibbon` + `SGC-FLOAT` `GlassOrb`s)
- **Route & Location:** `/` (Home) — Behind above-the-fold 2-column hero composition (`z-index: 1`, `position: relative` container).
- **Glass Material Variant:** `MAT-01` Crystal Glass (principal organic liquid-glass form) + `MAT-04` Liquid Glass (deforming surface) + `MAT-02` Deep Blue Glass ambient depth fields (`Anim §3.1`, `§4`).
- **Visual Depth:** Strict 5-layer DOM/WebGL composition (`Anim §23.1`): `Layer 1` `#06101D->#07172A` backdrop -> `Layer 2` WebGL 3D liquid mesh & periphery orbs -> `Layer 3` CSS glass cards -> `Layer 4` sharp DOM typography & CTAs -> `Layer 5` focus rings & overlays.
- **Lighting & Reflection Treatment:** Canonical 7-light rig (`Anim §5.1`): Key (`LGT-01`), Fill (`LGT-02`), Rim (`LGT-03`), Cyan accent (`LGT-04`), Blue accent (`LGT-05`), restrained Warm Orange rim glint (`LGT-06`, `#FF8A45` strictly edge highlight only), and Environment reflection (`LGT-07`).
- **Static Appearance (`UI/UX §5`–`§7`):** Sculpted deep-navy translucent curves with luminous `#57F1FF` Fresnel rims and subtle bottom-right warm-orange reflection kept away from hero `h1` text legibility zones.
- **Animation MD Reference:** `AC-S2P-ANIM-001` §3, §4, §5, §6.1 (`HERO-01`), §7 (`MOTION-CINEMATIC` entrance, `MOTION-AMBIENT` slow deformation), §8.1 (desktop pointer parallax), §12, §13.
- **Semantic HTML / UI Fallback:** `<canvas aria-hidden="true">` with `pointer-events: none`; hero `<h1>`, supporting `<p>`, `Scan & Print Now` `<a href="/quick-print">`, and `Watch Demo` `<a href="/demo">` live cleanly in Layer 4 interactive DOM and mount immediately without waiting for WebGL (`Anim §13.3`).
- **WebGL Failure Fallback (`Anim §13.4`, `§24.3`):** Static multi-stop SVG + radial CSS gradient backdrop (`#06101D`, `#0A2340`, `#168BCE` bloom, static `FluidRibbon` SVG + 2 static subtle CSS crystal orb disks). Zero crash-retry loop.
- **Reduced-Motion Behaviour (`Anim §14`, `§24.4`):** Freezes `MOTION-AMBIENT` liquid vertex displacement & pointer parallax at frame 0 resting pose; keeps static crisp composition; skips `900ms` cinematic fly-in.

---

### Entry 2: `SGC-DOCK` (`PublicNavbar` Floating Bar)
- **Component ID:** `SG-MAP-02` (`PublicNavbar` / `CMP-MKT-01`)
- **Route & Location:** Top viewport bar on all 8 public routes (`/`, `/features`, `/how-it-works`, `/pricing`, `/demo`, `/about`, `/support`, `/contact`).
- **Glass Material Variant:** **Material A: Clear Crystal Glass** (`UI/UX §5 / §4.1`, `Anim §3.1 MAT-05 Edge-Lit Glass` on active pill & `Quick Print` button accent).
- **Visual Depth:** Floating sticky top bar (`z-index: 40`), `--shadow-ambient-sm`, `blur(14px) saturate(140%)`, `1px` `--color-glass-border`, `1px` top inner highlight (`--color-highlight-top`).
- **Lighting & Reflection Treatment:** Subtle top specular hairline + cyan `#19D9F2` glow strictly inside the active route pill and `Quick Print` Material D CTA. Zero orange glow across nav links.
- **Static Appearance (`UI/UX §7 / §6.1`):** Crisp capsule (`72px` desktop height, `radius: 999px`/`28px`), AC Scan2Print SVG logo left, 7 centered links, `Quick Print` CTA right.
- **Animation MD Reference:** `AC-S2P-ANIM-001` §6.2 (`NAV-01`), §20.4 (`SGC-DOCK`), §21 (`MOTION-MEDIUM` initial settle, `MOTION-NORMAL` active pill slide, `MOTION-FAST` hover/focus).
- **Semantic HTML / UI Fallback:** Native `<header><nav aria-label="Main navigation">` with `<a href>` links and semantic `<button aria-expanded>` mobile drawer trigger (`MobileNavigation`).
- **WebGL Failure Fallback:** Pure CSS `backdrop-filter` + layered translucent linear-gradient fill (`rgba(7,23,42,0.72)` fallback when `backdrop-filter` unsupported). Works identically with zero JS/WebGL canvas.
- **Reduced-Motion Behaviour:** Instant active pill highlight swap (`0ms`/`1ms`), instant sticky height switch, zero drawer slide wobble.

---

### Entry 3: `SGC-PANEL` + `SGC-GROUP` + `SGC-TILE` (`HeroQuickPrintPreview` Showcase Card)
- **Component ID:** `SG-MAP-03` (`HeroQuickPrintPreview` / `CMP-MKT-05`)
- **Route & Location:** `/` (Home) — Right column of Desktop Hero (or directly below Hero CTA on Mobile/Tablet).
- **Glass Material Variant:** **Material D: Liquid Edge Glass** perimeter (`UI/UX §5 / §4.4`, `Anim §3.1 MAT-04`) housing internal **Material A (`SGC-TILE`)** format tiles (`PDF`, `JPG`, `PNG`) and 4-step preview `SGC-DOCK` strip (`Upload -> Options -> Review -> Submit`).
- **Visual Depth:** Hero focal foreground container (`34–42px` radius, `--shadow-spatial-lg`, `z-index: 10`), 8-layer glass anatomy with optional localized SVG/shader edge displacement strictly on outer frame border (**zero distortion over inner helper text, step labels, or buttons**).
- **Lighting & Reflection Treatment:** Electric cyan `#57F1FF` left/top rim light + restrained `#FF8A45` warm-orange corner specular glint at bottom-right bevel; crisp inner `#F7FCFF` typography.
- **Static Appearance (`UI/UX §7 / §6.3`):** Interactive showcase card displaying AC Scan2Print Quick Print heading, 4-step progress preview, stylized dropzone illustration with 3 rounded-square `GlassControlTile` badges (`PDF`, `JPG`, `PNG` — strictly excluding `DOC` per `P1-DEC-05`), `Choose Files -> Quick Print` action link, and `"PDF, JPG, PNG • Max 15 MB/file • Auto-deleted after print"`.
- **Animation MD Reference:** `AC-S2P-ANIM-001` §6.1, §6.3 (`CARD-01`), §20.5 (`SGC-TILE`), §20.6 (`SGC-PANEL`), §20.7 (`SGC-GROUP`), §22 (`SGC-ICON-01`), §23.3.
- **Semantic HTML / UI Fallback:** Accessible `<section>` / `<article>` card; `Choose Files / Start Printing` is a standard `<a href="/quick-print">` button (never a fake file dropzone). Format tiles are semantic non-interactive `<figure>` / list items inside the showcase (`<li>` with crisp Lucide SVGs).
- **WebGL Failure Fallback:** Pure CSS translucent card (`rgba(10,35,64,0.68)`) + multi-stop gradient border mask + CSS specular highlights (`inset 0 1px 0`) preserving identical 34px geometry and contrast.
- **Reduced-Motion Behaviour:** Skips entrance stagger & scale settle (`opacity: 1` immediately); hover tilt/rim sweep disabled; static crisp highlights retained.

---

### Entry 4: `SGC-PANEL` (CSS Spatial) — Public Content, Features, Timeline, Pricing & Demo Cards
- **Component ID:** `SG-MAP-04` (`FeatureCard`, `HowItWorksTimeline`, `PricingCalculator`, `FAQAccordion`, Demo preview frame)
- **Route & Location:** `/`, `/features`, `/how-it-works`, `/pricing`, `/demo`, `/about`, `/support`, `/contact`.
- **Glass Material Variant:** **Material B: Frosted Blue Glass** (`UI/UX §5 / §4.2`, `Anim §3.1 MAT-02 / MAT-03`) — medium blur (`18–20px`), `rgba(10,35,64,0.56)` tint, fine border, zero live WebGL mesh.
- **Visual Depth:** Standard `20–28px` radius cards (`--shadow-ambient-md`), optional `GlassControlTile` icons at card headers (`SGC-TILE` static CSS).
- **Lighting & Reflection Treatment:** Restrained top specular edge (`rgba(247,252,255,0.28)`) and hover cyan rim (`rgba(87,241,255,0.45)`) on interactive cards/accordion rows. Zero warm-orange fill.
- **Static Appearance:** High-contrast readable cards over calm deep-navy background; zero refraction behind pricing tables or FAQ text (`UI/UX §5 / §4.6`, `Anim §23.3`).
- **Animation MD Reference:** `AC-S2P-ANIM-001` §6.3 (`CARD-01`), §9.1 (scroll reveal & `HowItWorksTimeline` connector), §21.2 (`MOTION-MEDIUM`/`MOTION-FAST`).
- **Semantic HTML / UI Fallback:** Native `<article>`, `<ol>`, `<button aria-expanded>`, and accessible calculator `<form>` controls.
- **WebGL Failure Fallback:** Built 100% with CSS & crisp SVGs — requires zero WebGL context (`Arch §6.2`).
- **Reduced-Motion Behaviour:** All scroll-revealed sections start visible (`opacity: 1, translateY: 0`), timeline connector displays static full state, accordion opens without smooth height animation.

---

### Entry 5: `SGC-PANEL` + `SGC-GROUP` + `SGC-TILE` (Task-Focused CSS Glass) — Customer Quick Print Portal
- **Component ID:** `SG-MAP-05` (`FileDropzone`, `PrintOptionCard`, `CopiesStepper`, `QuoteSummary`, `OrderReview`, `OrderStatusTimeline`, `CollectionStatus`)
- **Route & Location:** `/quick-print`, `/quick-print/configure`, `/quick-print/review`, `/order/[public-token]`.
- **Glass Material Variant:** **Material B: Frosted Blue Glass** (`UI/UX §8`, `Anim §3.1 MAT-03`) + **Material D Edge Accent strictly on primary CTA (`Continue` / `Submit Print Order`)**. **Zero WebGL, zero refractive displacement shaders, zero decorative `GlassOrb`s (`Arch §6.2`, `§20.4`).**
- **Visual Depth:** Calm single-layer task cards (`rgba(10,35,64,0.68)`, `blur(14px)` or solid fallback on mobile `Minimal` profile) over steady `#07172A` gradient backdrop. Document previews (`FilePreviewDialog`), quote numbers, and status timelines sit on high-opacity contrast backplates (`#06101D` at `85%`)—never distorted (`Arch §6.1`).
- **Lighting & Reflection Treatment:** Subtle top hairline bevel; selected `PrintOptionCard` (`SGC-TILE` / `SGC-GROUP`) illuminates with crisp `2px solid #19D9F2` border + subtle `rgba(25,217,242,0.14)` fill + `#36D69A`/`#19D9F2` checkmark.
- **Static Appearance (`UI/UX §8`):** Ultra-clean, readable mobile-first task surfaces with `>= 44×44px` controls, tabular numbers, and unobstructed text contrast (`> 10:1`).
- **Animation MD Reference:** `AC-S2P-ANIM-001` §6 (`Quick Print / Upload / Configure / Review / Tracking`), §6.4 (`FORM-01`), §10.1–10.3 (strict backend-synced upload/quote/print states), §20.5, §20.7, §24.3.
- **Semantic HTML / UI Fallback:** Native `<input type="file">`, `<fieldset>`/`<legend>` radio groups, `<input type="number">` spinbutton, semantic `<button type="submit">`, and `<ol>` status timeline.
- **WebGL Failure Fallback:** WebGL is **not initialized** on Customer Portal routes (`Arch §15 P3-Gate`), so WebGL failure cannot affect any customer task.
- **Reduced-Motion Behaviour:** Linear progress width reflects true % smoothly or updates cleanly without pulse shimmer; option selection & status badges swap instantaneously with clear text + icon updates.

---

### Entry 6: Material C Smoked Panels (`AdminShell`, KPIs, Tables, Drawers & Bridge Panels)
- **Component ID:** `SG-MAP-06` (`AdminSidebar`, `AdminTopbar`, `KpiCard`, `DataTable`, `OrderDetailsDrawer`, `PrinterStatusCard`, `BridgeHealthCard`, `PurgeExceptionCard`, `ConfirmDialog`)
- **Route & Location:** All 11 `/admin/*` sub-routes + Admin login gate.
- **Glass Material Variant:** **Material C: Deep Smoked Glass** (`UI/UX §5 / §4.3`, `§9 / §8.1`, `Anim §3.1 MAT-06 Smoked Glass`) — `rgba(7,23,42,0.80)`, `blur(16px)`, thin `#DCF7FF` (20%) border. Active sidebar item & primary operational CTA (`Discover Printers`, `Register Device`, `Retry Deletion`) use subtle Material A/Cyan edge pill (`#19D9F2`).
- **Visual Depth:** Flat, disciplined spatial hierarchy (`20–24px` panel radius, `0` background ribbons/orbs, `0` shader refraction behind tables/logs/numbers per `UI/UX §9`, `Anim §6.4`).
- **Lighting & Reflection Treatment:** High-legibility dark smoked surfaces with fine `1px` top inner bevel and semantic status rim accents (`#FFBE55` for `NEEDS_RECONCILIATION` / `UNKNOWN`, `#FF647C` for `OFFLINE` / `DELETION_FAILED`).
- **Static Appearance:** Serious operational control center built for high information density and zero visual fatigue (`UI/UX §19`).
- **Animation MD Reference:** `AC-S2P-ANIM-001` §6 (`Admin dashboard` Low–Medium, `Tables and forms` Low), §6.4 (`FORM-01`), §10.1–10.3, §24.3.
- **Semantic HTML / UI Fallback:** Native `<aside>`, `<nav>`, `<table>`, `<dialog>` / `role="alertdialog"`, semantic form inputs. Zero WebGL initialization on `/admin/*`.
- **WebGL Failure Fallback:** Pure CSS Smoked Glass (`rgba(7,23,42,0.92)` solid fallback if `backdrop-filter` disabled).
- **Reduced-Motion Behaviour:** Drawer & confirm dialogs appear with `0ms`/`1ms` instant transition; live queue/health updates update text badges without row bounce.
