# AC Scan2Print — Phase 02: Consolidated Design System Specification

**Document ID:** `P2-DS-01`  
**Phase:** PHASE 02 — UX, Visual System & Component Specification (Task 01)  
**Status:** Complete (Design Only — Preserves `P1-DEC-08` Pending Hardware Status)  
**Visual Direction:** Deep Blue Real-Time 3D Refractive Liquid Glass with Electric Cyan highlights and controlled Warm-Orange reflections (`UI/UX §2 / §1.1`, `Anim §1`)  
**Source Authorities & Hierarchy:**
1. **Architecture MD v1.1** (`AC_Scan2Print_Architecture_Free_First_v2_v1.1_dde123d3.md`) — product scope, routes, workflows, business rules, data, permissions.
2. **UI/UX MD v1.2** (`AC_Scan2Print_UI_UX_Design_Specification_Spatial_Liquid_Glass_v1.2_8350fea9.md`) — visual identity, tokens, glass materials, typography, spacing, icons, layouts. *(Supersedes v1.1 referenced in prompt; authoritative in workspace).*
3. **Animation MD v1.1** (`AC-S2P-ANIM-001`, `AC_Scan2Print_Animation_3D_Liquid_Glass_Specification_v1.1_4c25a084.md`) — motion tokens, 3D materials, lighting, interaction physics, performance & fallbacks. *(Supersedes v1.0 referenced in prompt; authoritative in workspace).*

---

## 1. Cross-Document Authority & Reconciled Decisions

Per Architecture §20.1, where companion specifications differ, the higher-precedence specification governs without inventing a competing system:

| Item | Conflict / Difference Observed | Binding Resolution | Authority |
|---|---|---|---|
| **Supported Format Tiles in Hero & Portal** | UI/UX §7 (`6.3`) lists `PDF/JPG/DOC` example tiles; Arch §2.1, §4.2, §19.1 (`P1-DEC-05`) restrict v1 to **PDF, JPG, PNG** only. | Render **PDF, JPG, PNG** format tiles only. Omit `DOC`. | Arch §2.1, §4.2; Phase 01 `P1-DEC-05` |
| **Public Routes & Top Navbar** | UI/UX §17 lists 7 public routes (omitting `/demo`); Arch §3.1 defines 8 public routes; `P1-DEC-03` locks 7 navbar items + CTAs/footer for `/demo` and `/contact`. | Include all **8 public routes** in layout & navigation specs (`7` navbar items + CTA/footer links for `/demo` and `/contact`). | Arch §3.1; Phase 01 `P1-DEC-03` |
| **v1 Print Configuration Controls** | UI/UX §8 (`7.2`) mentions orientation, scaling, margins, and page range; `P1-DEC-06` locks dynamic Paper Size, B&W/Colour, Single/Duplex, Copies (max 50) and disables advanced controls in v1. | Render only dynamic **Paper Size**, **Print Type (B&W/Colour)**, **Sides (Single/Duplex)**, and **Copies (1–50)** in customer portal v1. | Arch §4.3, §19.5; Phase 01 `P1-DEC-06` |
| **Pricing Units & Precision** | `P1-DEC-07` locks odd-page Duplex = `CEIL(total_pages / 2)` sheets and **exact paise** (no rounding to whole rupees); actual unit rates are configured later in `/admin/pricing`. | Display quotes calculated from server exact-paise snapshots (rendered cleanly in `₹` with two decimals, e.g., sample `₹XX.XX`, zero rupee rounding) and explicit non-payment notice. | Arch §4.4, §7, §19.5; Phase 01 `P1-DEC-07` |
| **Admin KPI Density** | Arch §5.2 defines 8 KPI cards and 7 dashboard widgets; UI/UX §9 (`8.2`) lists 4 primary KPIs. | Support all **8 Architecture KPI cards** in a 2-tier responsive grid (4 primary operational KPIs + 4 queue/deletion/health KPIs) inside Deep Smoked Glass panels. | Arch §5.2; UI/UX §9 (`8.2`) |
| **Hardware & Shop Profile Unknowns** | `P1-DEC-08` (hardware/QZ/bridge/printer inventory & completion signals) is `PENDING`; `P1-DEC-10` (real shop address/hours/phone/map URL) is deferred to Phase 06. | Use explicit `UNKNOWN` / `UNVERIFIED` / `PENDING DISCOVERY` UI states for printers/signals and placeholder brackets + disabled `Get Directions` for Phase 06 shop contact details. | Phase 01 `04-printer-inventory`, `08-owner-decision-sheet` |

---

## 2. Colour Tokens (`UI/UX §4 / §3.1`, `Anim §1.1`)

### 2.1 Core Palette Tokens

| Token Name | Value | Semantic Role | Authority |
|---|---|---|---|
| `--color-void` | `#06101D` | Deepest ambient canvas void & outer backdrop | UI/UX §4 (`3.1`) |
| `--color-navy-950` | `#07172A` | Primary page background across Public, Portal & Admin | UI/UX §4 (`3.1`) |
| `--color-navy-900` | `#0A2340` | Secondary section background & calm portal base | UI/UX §4 (`3.1`) |
| `--color-navy-800` | `#10385C` | Elevated deep-blue card / hover base | UI/UX §4 (`3.1`) |
| `--color-blue-glow` | `#168BCE` | Liquid blue ambient light field & secondary depth glow | UI/UX §4 (`3.1`), Anim §1.1 |
| `--color-cyan` | `#19D9F2` | Primary CTA accent, active route pill, selected option highlight | UI/UX §4 (`3.1`) |
| `--color-cyan-bright` | `#57F1FF` | Luminous edge highlights, active rim, keyboard focus indicator | UI/UX §4 (`3.1`) |
| `--color-cyan-deep` | `#087FAD` | Pressed/strong cyan fill & primary button depth gradient | UI/UX §4 (`3.1`) |
| `--color-orange` | `#FF8A45` | **Restrained warm reflection accent ONLY** (lighting/specular edge) | UI/UX §4 (`3.1`), §4 (`4.7`), Anim §1.1 |
| `--color-orange-soft` | `#FFB477` | Soft warm specular edge glint on showcase crystal glass | UI/UX §4 (`3.1`) |
| `--color-white` | `#F7FCFF` | Primary high-contrast foreground text & crisp SVG icons | UI/UX §4 (`3.1`) |
| `--color-text-muted` | `#B9D0E2` | Secondary labels, captions, helper copy, table headers | UI/UX §4 (`3.1`) |
| `--color-glass-border` | `rgba(220, 247, 255, 0.34)` | Crisp semi-luminous outer hairline border | UI/UX §4 (`3.1`) |
| `--color-glass-fill` | `rgba(164, 221, 255, 0.10)` | Base translucent liquid-glass fill | UI/UX §4 (`3.1`) |
| `--color-success` | `#36D69A` | Confirmed valid, completed print, purged, online device | UI/UX §4 (`3.1`) |
| `--color-warning` | `#FFBE55` | Queued/pending, outcome uncertain, needs reconciliation, offline attention | UI/UX §4 (`3.1`) |
| `--color-danger` | `#FF647C` | Validation failure, print failed, deletion failure, destructive actions | UI/UX §4 (`3.1`) |

### 2.2 Derived Surface & Border Tokens (Within Existing Palette)

| Token Name | Value | Usage | Authority |
|---|---|---|---|
| `--color-surface-smoked` | `rgba(7, 23, 42, 0.78)` | Material C / `MAT-06` Deep Smoked Glass fill for Admin panels & tables | UI/UX §5 (`4.3`), §9 (`8.1`) |
| `--color-surface-frosted` | `rgba(10, 35, 64, 0.56)` | Material B / `MAT-03` Frosted Blue Glass fill for workflow & feature cards | UI/UX §5 (`4.2`), §8 |
| `--color-surface-crystal` | `rgba(164, 221, 255, 0.08)` | Material A / `MAT-01` Clear Crystal Glass for nav & showcase tiles | UI/UX §5 (`4.1`) |
| `--color-surface-liquid` | `rgba(16, 56, 92, 0.42)` | Material D / `MAT-04` Liquid Edge Glass base behind hero Quick Print showcase | UI/UX §5 (`4.4`) |
| `--color-border-subtle` | `rgba(220, 247, 255, 0.18)` | Secondary dividers, table row hairlines, disabled controls | UI/UX §5 (`4.3`) |
| `--color-border-cyan` | `rgba(87, 241, 255, 0.65)` | Selected option card, focused glass container, active tab | UI/UX §4 (`3.1`), §8 (`7.2`) |
| `--color-highlight-top` | `rgba(247, 252, 255, 0.38)` | Inner 1px top specular highlight bevel on glass surfaces | UI/UX §5 (`4.5`) |
| `--color-highlight-warm` | `rgba(255, 138, 69, 0.22)` | Subtle warm-orange reflected edge rim on showcase surfaces only | UI/UX §5 (`4.4`), Anim §5.1 |

### 2.3 Strict Colour Rules
- **Electric Cyan (`#19D9F2` / `#57F1FF`)** is the sole primary interactive action & active-selection accent.
- **Warm Orange (`#FF8A45` / `#FFB477`)** is strictly an edge-reflection lighting accent; never use it as a second primary CTA colour or default button fill (`UI/UX §4 / §3.1`, `§5 / §4.7`).
- **Status Integrity:** Success (`#36D69A`), Warning (`#FFBE55`), and Danger (`#FF647C`) must **always** pair with both semantic text and a crisp Lucide icon (`UI/UX §4 / §3.1`, `§11`). Never rely on colour alone.
- **No Unapproved Hues:** No rainbow/spectrum gradients on routine panels; multi-tone refraction stays restrained on the hero showcase only (`UI/UX §14 / §13.1`).

---

## 3. Typography Hierarchy (`UI/UX §4 / §3.2`, `§10.3`)

- **Primary Font Stack:** `'Manrope', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- **Monospace / Reference Code Stack:** `'JetBrains Mono', 'Cascadia Mono', ui-monospace, SFMono-Regular, monospace` *(Strictly for Order Reference codes, public tokens in Admin logs, UUID prefixes, and Windows Spooler queue identifiers)*.
- **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums;` on all page counts, physical sheet counts, paise/rupee quotes, file sizes, timestamps, KPIs, queue counts, and report columns (`UI/UX §4 / §3.2`).

| Token | Role | Desktop Size | Mobile Size | Fluid `clamp()` Rule | Weight | Line Height | Tracking |
|---|---|---|---|---|---|---|---|
| `--type-hero` | Hero Display Heading (`h1`) | `64–76 px` | `38–46 px` | `clamp(2.375rem, 1.5rem + 3.2vw, 4.75rem)` | `750–800` | `1.06` | `-0.025em` |
| `--type-section` | Section Heading (`h2`) | `38–48 px` | `28–34 px` | `clamp(1.75rem, 1.25rem + 1.6vw, 3rem)` | `700` | `1.15` | `-0.02em` |
| `--type-page` | Portal / Admin Page Title (`h1`/`h2`) | `32–40 px` | `26–32 px` | `clamp(1.625rem, 1.2rem + 1.2vw, 2.5rem)` | `700` | `1.18` | `-0.015em` |
| `--type-card` | Card / Module Heading (`h3`) | `18–22 px` | `17–20 px` | `clamp(1.0625rem, 1rem + 0.35vw, 1.375rem)` | `650` (`600–700`) | `1.3` | `-0.01em` |
| `--type-body-lg` | Lead / Hero Subtitle | `18–20 px` | `16–18 px` | `clamp(1rem, 0.95rem + 0.25vw, 1.25rem)` | `400–500` | `1.55` | `0` |
| `--type-body` | Standard Body / Table Cell | `15–16 px` | `14–16 px` | `clamp(0.875rem, 0.85rem + 0.15vw, 1rem)` | `400` | `1.55` | `0` |
| `--type-label` | Form Label / Badge / Eyebrow | `12–14 px` | `12–14 px` | `0.75rem–0.875rem` | `600` | `1.35` | `0.02em` (`0.08em` uppercase eyebrow) |
| `--type-button` | Button / CTA Label | `14–16 px` | `14–16 px` | `0.875rem–1rem` | `650` | `1.2` | `0.01em` |

**Legibility Guardrail:** Minimum body font size is `14 px` on mobile. Never use sub-`400` light weights over translucent glass or gradient ribbons (`UI/UX §4 / §3.2`).

---

## 4. Spacing Scale & Layout Containers (`UI/UX §4 / §3.3`)

- **4 px Base Scale:**
  `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--space-8: 32px`, `--space-10: 40px`, `--space-12: 48px`, `--space-16: 64px`, `--space-20: 80px`, `--space-24: 96px`, `--space-30: 120px`.
- **Container Widths:**
  - Public Marketing `PageContainer`: `max-width: 1440px`, horizontal padding `clamp(18px, 6vw, 84px)` (Desktop `5–7vw`, Tablet `28–36px`, Mobile `18–22px`).
  - Customer Portal `QuickPrintShell`: `max-width: 1080px` (two-column configure/review + sticky quote column) or `max-width: 820px` (focused single-column upload & order tracking).
  - Admin Portal `AdminShell`: Fixed collapsible sidebar (`260px` expanded / `76px` collapsed desktop) + fluid main work area up to `1600px` internal cap with `24px–32px` padding (`16px–20px` mobile).

---

## 5. Radius System (`UI/UX §4 / §3.4`)

| Token | Radius | Approved Components | Restraint Rule |
|---|---|---|---|
| `--radius-control` | `12–14 px` | Text inputs, selects, small option pills, icon tiles, badges (square/compact) | Never force pills on data inputs or tables |
| `--radius-button` | `999px` (Primary CTA / Nav pill) or `16px` (Secondary/Portal/Admin action) | `GlassButton`, `GlassDock` pills, `Admin` form buttons | Mix restrained pills with rounded rectangles (`UI/UX §4 / §3.4`) |
| `--radius-card` | `20–24 px` | Feature cards, `UploadedFileCard`, `PrintOptionCard`, `KpiCard`, `PrinterCard` | Consistent hierarchy within sibling grids |
| `--radius-panel` | `28–36 px` | Large workflow panels, `SpatialGlassPanel`, `OrderReviewCard`, modals/drawers | Outer radius >= inner child radius + padding |
| `--radius-hero` | `34–42 px` | `HeroQuickPrintPreview` showcase container | Reserved exclusively for hero visual anchor |
| `--radius-orb` | `50%` | Decorative `GlassOrb` spheres & circular `GlassControlTile` / avatar/step markers | Keep circular orbs clear of text/controls |

---

## 6. Glass Material Variants, Border, Highlight & Shadow Tokens (`UI/UX §5`, `Anim §3`)

### 6.1 Unified Material Mapping (UI/UX v1.2 ↔ Animation v1.1)

| UI/UX Material | Animation Preset ID | Surface Role & Placement | Fill / Blur / Border / Reflection | Authority |
|---|---|---|---|---|
| **Material A: Clear Crystal Glass** | `MAT-01` Crystal Glass | Main public navbar (`PublicNavbar`), hero floating showcase tiles, circular step badges, `GlassOrb` accents | High transparency (`rgba(164,221,255,0.08)`), `blur(14px)`, crisp `1px solid rgba(220,247,255,0.38)`, bright top-left specular arc | UI/UX §5 (`4.1`), Anim §3.1 |
| *(Material A/B Hybrid / Hero Backdrop)* | `MAT-02` Deep Blue Glass | Major feature panels, pricing calculator panel, Quick Print header strip | Deep blue translucent fill (`rgba(10,35,64,0.62)`), `blur(18px)`, subtle cyan inner rim glow | UI/UX §5 (`4.2`), Anim §3.1 |
| **Material B: Frosted Blue Glass** | `MAT-03` Frosted Glass | Feature cards, How-It-Works step cards, Customer Portal upload/configure/review/status panels (`QuickPrint`), FAQ accordions | Medium translucency (`rgba(10,35,64,0.56)`), `blur(20px)`, crisp readability, zero surface distortion over text/previews | UI/UX §5 (`4.2`), §8, Anim §3.1 |
| **Material C: Deep Smoked Glass** | `MAT-06` Smoked Glass | Admin sidebar/topbar, Admin KPI cards, data tables, `OrderDetailsDrawer`, modals on dark pages | Dark smoked navy (`rgba(7,23,42,0.80)`), `blur(16px)`, thin border `rgba(220,247,255,0.20)`, high text contrast, minimal reflection | UI/UX §5 (`4.3`), §9 (`8.1`), Anim §3.1 |
| **Material D: Liquid Edge Glass** | `MAT-04` Liquid Glass / `MAT-05` Edge-Lit Glass | Primary Hero Quick Print showcase (`HeroQuickPrintPreview`), primary `GlassDock` / `Scan & Print Now` / confirmation highlights (`SGC-PANEL`, `SGC-TILE`, `SGC-DOCK`) | Multi-layer cyan edge glow + controlled warm-orange rim accent (`rgba(255,138,69,0.22)`), bounded SVG/WebGL refraction around panel perimeter **only** (never warping inner text/QR/previews) | UI/UX §5 (`4.4`), Anim §3.1, §20.2 |

### 6.2 8-Layer Anatomy & Depth / Shadow Tokens (`UI/UX §5 / §4.5`)
Every Liquid Glass panel compiles strictly in this visual order (bottom to top):
1. Base translucent fill (`--color-surface-*`)
2. Controlled `backdrop-filter: blur(...) saturate(140%)` *(never applied to text)*
3. Outer hairline border (`1px solid var(--color-glass-border)`)
4. Inner top/side specular highlight (`inset 0 1px 0 var(--color-highlight-top)`)
5. Edge gradient overlay (cyan `rgba(25,217,242,0.12)` + optional warm orange rim on showcase only)
6. Ambient spatial shadow token (see below)
7. Bounded refraction/displacement layer *(hero showcase & approved spatial frames only — never warping text, forms, QR codes, or previews)*
8. Crisp DOM foreground content layer (`z-index` above decorative shader/glass layers; UI/UX §5 / §4.5, Anim §23.1)

| Shadow / Depth Token | Value | Use |
|---|---|---|
| `--shadow-ambient-sm` | `0 8px 24px -4px rgba(3, 9, 18, 0.45), inset 0 1px 0 rgba(247, 252, 255, 0.22)` | Navigation pills, control tiles, status cards |
| `--shadow-ambient-md` | `0 18px 42px -10px rgba(3, 9, 18, 0.60), inset 0 1px 0 rgba(247, 252, 255, 0.28)` | Feature cards, Quick Print step cards, Admin drawers |
| `--shadow-spatial-lg` | `0 28px 64px -14px rgba(3, 9, 18, 0.72), 0 0 36px -8px rgba(25, 217, 242, 0.16)` | Hero Quick Print showcase, confirm dialogs |
| `--shadow-cyan-focus` | `0 0 0 2px #06101D, 0 0 0 4px #57F1FF, 0 0 20px rgba(25, 217, 242, 0.35)` | Mandatory WCAG high-visibility keyboard focus ring |

---

## 7. Motion Tokens, Easing & Responsive Profiles (`Anim §7, §12, §21`)

All timing values come exclusively from `AC-S2P-ANIM-001` §7 and §21 (`SGC-MOTION-01`):

| Token ID | Duration | Semantic Use (`Anim §7` & `§21`) |
|---|---|---|
| `MOTION-INSTANT` | `100 ms` | Immediate tactile tap state, focus border onset |
| `MOTION-FAST` | `180 ms` | Button press compression/release, hover highlight, icon tile state, focus reveal |
| `MOTION-NORMAL` | `280 ms` | Dropdowns, active tab pill slide, option tile selection, drawer backdrop |
| `MOTION-MEDIUM` | `400 ms` | Panel/card enter & exit, dock entrance, modal settle, accordion expansion |
| `MOTION-SLOW` | `600 ms` | Public section scroll reveals, timeline connector progression |
| `MOTION-CINEMATIC` | `900 ms` | **Homepage hero initial entrance ONLY** (never blocks CTA clickability) |
| `MOTION-AMBIENT` | `8–18 s` | Continuous slow liquid ribbon/reflection loop on capable desktop hero scenes only |

### 7.1 Centralized Easing Vocabulary (`Anim §7.1`)
- `--ease-enter`: `cubic-bezier(0.16, 1, 0.3, 1)` *(Decelerating ease-out)*
- `--ease-exit`: `cubic-bezier(0.7, 0, 0.84, 0)` *(Shorter, controlled ease-in)*
- `--ease-standard`: `cubic-bezier(0.4, 0, 0.2, 1)` *(Smooth ease-in-out)*
- `--ease-spring-micro`: Micro-spring (`stiffness: 420, damping: 32` — zero exaggerated bounce; used only on small interactive controls like steppers/tiles)
- `--ease-ambient`: `linear` / smooth periodic sine wave *(zero seam snapping on loop)*

---

## 8. Responsive Breakpoints & Adaptive Rendering Profiles (`UI/UX §10`, `Anim §12`)

### 8.1 Layout Breakpoints & Verification Matrix
- **`xs-mobile`:** `360 px` minimum target (budget Android QR scan baseline; zero horizontal scroll)
- **`mobile`:** `390 – 430 px` (standard smartphone portrait)
- **`tablet`:** `768 px` (`md`) and `1024 px` (`lg` / small laptop & tablet landscape)
- **`desktop`:** `1366 px` (`xl`) and `1440 px+` (`2xl`, max container width `1440 px`)

### 8.2 Capability-Based Rendering Profiles (`Anim §12.1`)
Rendering quality selects automatically via WebGL support, GPU frame timing, memory pressure, reduced-motion, and battery/visibility state:
- **High:** Full 3D hero geometry (`MAT-01`/`MAT-04`), bounded screen-space refraction, subtle desktop parallax, full ambient ribbons (`60 FPS` desktop target).
- **Balanced:** Reduced mesh subdivision, simplified refraction/shadows, reduced particles, disabled parallax on touch (`30–60 FPS` target).
- **Minimal / Static Fallback:** WebGL disabled or `prefers-reduced-motion: reduce` -> static frosted/crystal CSS glass (`UI/UX §5` + SVG displacement only where safe), zero continuous deformation, zero parallax, 100% functional DOM controls.

---

## 9. Accessibility & Iconography Tokens (`UI/UX §11, §14`, `Anim §14, §22`)

### 9.1 Accessibility Tokens
- `--a11y-touch-min`: `44px × 44px` minimum interactive target across buttons, icon buttons, steppers, menu links, file actions (`UI/UX §5 / §4.7`, `§10.3`).
- `--a11y-focus-ring`: `3px solid #57F1FF` with `2px` `#06101D` inner offset (`>= 4.5:1` non-text contrast against deep navy; `Anim §8.3`, `§21.3`).
- `--a11y-contrast-text`: `#F7FCFF` on `#07172A` (`> 16:1`); `#B9D0E2` on `#0A2340` (`> 9.5:1`), exceeding WCAG 2.2 AA (`4.5:1` normal / `3:1` large).
- `--a11y-reduced-motion`: `@media (prefers-reduced-motion: reduce)` immediately switches `MOTION-*` durations to `0ms` / `1ms` opacity dissolves, pauses ambient 3D deformation, and removes parallax (`Anim §14`, `§24.4`).

### 9.2 Iconography Standard (`UI/UX §14 / §13.1`, `Anim §22`)
- **Library:** `lucide-react` sharp 2D SVG icons; custom SVG permitted strictly for the Aman Computer / AC Scan2Print brand mark and scan-to-print diagram artwork. Zero emojis or mixed packs.
- **Stroke & Scale:** `1.75px–2px` stroke width; sizes standardized to `16px` (compact table/badge), `20–24px` (default buttons/inputs/cards), `28–32px` (hero preview/feature prominence).
- **3 Presentation Tiers:**
  1. **Bare SVG** — dense Admin navigation, table actions, badges, inline errors.
  2. **SVG inside Glass Tile (`GlassControlTile` / `SGC-TILE`)** — primary hero/portal showcase actions and prominent step indicators (SVG paths stay sharp DOM vectors above glass container; never distorted).
  3. **3D Glass Showcase Object** — exclusively Hero showcase / optional product visual (`Anim §6.1`).
