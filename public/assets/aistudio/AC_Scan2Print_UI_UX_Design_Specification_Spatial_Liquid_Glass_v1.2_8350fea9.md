# AC Scan2Print --- Premium Liquid Glass UI/UX Design Specification

**Product:** AC Scan2Print --- Aman Computer\
**Document type:** UI/UX Visual Direction, Layout, Component System &
Interaction Specification (Animation excluded)\
**Version:** 1.2 --- Spatial Liquid Glass controls and iconography
added; animation remains separate\
**Design target:** Premium, production-ready, responsive web
application\
**Visual reference:** The approved AC Scan2Print concept featuring deep
navy glass, electric cyan light, warm orange reflections, fluid ribbons,
refractive glass panels and dimensional printer imagery.

------------------------------------------------------------------------

------------------------------------------------------------------------

# 1. Mandatory Usage Instructions for Google AI Studio

This file is the **single source of truth for AC Scan2Print UI/UX
design**. The separate Architecture MD remains the source of truth for
product scope, business rules, routes, data, backend behaviour,
permissions, printing, security and implementation phases.

When both files are provided to Google AI Studio, follow this authority
order:

1.  **Architecture MD:** decides what the product does, which features
    and routes exist, what data/actions are allowed, and how workflows
    operate.
2.  **This UI/UX MD:** decides exactly how approved pages and features
    look, how they are laid out, which components and visual materials
    are used, and how responsive states are presented.
3.  **Animation MD --- `AC-S2P-ANIM-001`:** decides all animation,
    motion, transition, timing, easing, scroll effects, pointer effects,
    animated backgrounds, 3D scene behaviour, shader motion and
    motion-library implementation. Consult the separate Animation MD
    whenever motion is implemented; this UI/UX document defines only
    static appearance.

## Strict rules

-   Treat this UI/UX MD as a binding design specification, not optional
    inspiration.
-   Whenever an Architecture MD phase or task creates or modifies a UI
    page, component, form, card, table, navigation, modal, customer
    workflow or Admin module, consult this UI/UX MD and apply its
    matching rules.
-   Do not invent a new visual style, colour palette, typography, glass
    material, spacing system, component pattern or layout because it
    seems attractive.
-   Do not replace the specified Liquid Glass direction with generic
    glassmorphism, generic SaaS styling or a template design.
-   Do not create additional pages, routes, sections, features, fields,
    buttons, statuses, dashboard metrics or actions unless they are
    present in the Architecture MD or explicitly approved by the user.
-   If the Architecture MD requires a feature that has no exact visual
    treatment in this file, reuse the closest specified component
    pattern and keep the design within this visual system. Do not invent
    a new design language. If the missing decision changes the user
    workflow, ask for clarification rather than guessing.
-   If this file appears to conflict with the Architecture MD on product
    behaviour, the Architecture MD wins. Preserve this file's visual
    system while adapting only the conflicting behaviour.
-   Do not silently omit any required architecture feature because it is
    not illustrated in this UI/UX MD.
-   Do not implement payment UI of any kind: no UPI, cash selection,
    UTR, payment gateway, payment verification, payment approval,
    payment status, checkout or payment receipt. The quote is only a
    print-charge reference.
-   Never expose printer selection or printer identity to customers.
-   Do not add a Staff role; the product has one Super Admin.
-   Do not use AI-generated UI screenshots, AI-generated interface
    mockups, fabricated customer testimonials or fabricated product
    images as actual product assets.
-   Use real, working controls. Do not render decorative buttons that
    have no corresponding architecture-defined action.
-   Keep customer upload, configuration, review and tracking screens
    readable and task-focused. The public landing page may be more
    atmospheric; the customer workflow must not become a visual showcase
    at the expense of usability.

## Animation is deliberately out of scope in this file

This file specifies **static visual appearance and UI behaviour only**:
layout, colour, typography, surfaces, components, responsive
presentation, control states, accessibility and content hierarchy.

Do not implement or invent: - Animated fluid backgrounds or moving
ribbons. - Floating/moving orbs. - Parallax or pointer-follow effects. -
Magnetic buttons. - Scroll-triggered reveals. - Page-transition
animation. - Animated glass distortion or animated refraction. -
Animated loaders or progress effects beyond the functional progress
state required to communicate upload/processing status. - GSAP,
Motion/Framer Motion, Lenis, Three.js animation timelines or
animation-specific GLSL/shader work.

Static Liquid Glass appearance is still required: translucent layers,
static refraction/distortion where appropriate, edge highlights, inner
reflections, shadows and dimensional depth. Animation behaviour is
specified separately in **AC-S2P-ANIM-001**. Do not redefine motion
behaviour in this file. When an approved component needs motion,
implement only the corresponding Animation MD rules.

## Required implementation discipline

For each UI task in the Architecture MD:

1.  Identify the architecture-defined route, feature and user role.
2.  Find the matching page/component rules in this UI/UX MD.
3.  Implement the specified layout, materials, tokens and component
    states.
4.  Do not add unapproved routes, fields, controls or product behaviour.
5.  Verify desktop, tablet and mobile presentation.
6.  Verify accessibility and contrast.
7.  Mark any missing design decision explicitly; do not silently guess.
8.  Leave all animation work for the separate Animation MD.

Before declaring a UI task complete, compare the implementation against
the relevant sections of this file and report any deviations.

## How this UI/UX specification is applied

This is a design reference used continuously during the Architecture MD
roadmap, not a separate development phase.

-   When building shared UI foundations, apply the design tokens and
    glass materials in Sections 4--5.
-   When building an architecture-approved public page, apply Section 7.
-   When building the customer workflow, apply Section 8.
-   When building Admin modules, apply Section 9.
-   Apply responsive, accessibility, performance, component, asset and
    interaction-state rules throughout the relevant implementation work.
-   Architecture MD determines feature scope and implementation order.
    This file determines the visual presentation of those approved
    features.
-   Do not create a new route, feature, control, field or status that is
    not approved by the Architecture MD.
-   Animation is intentionally excluded and must wait for the separate
    Animation MD.

# 2. Design Vision

## 1.1 Core direction

Build AC Scan2Print around a distinctive **Deep Blue Liquid Glass**
visual language.

The interface should feel like a premium spatial product: translucent
glass surfaces floating above a deep blue environment, with realistic
light reflections, subtle refraction, luminous cyan edges and controlled
warm-orange highlights.

The approved visual direction is not ordinary glassmorphism. A simple
blurred transparent card is insufficient. The static visual material
system must combine:

-   Layered translucent surfaces.
-   Refraction and background distortion in selected glass elements.
-   Fine luminous edge highlights.
-   Realistic specular reflections.
-   Deep ambient shadows and dimensional separation.
-   Organic fluid ribbon forms and gradient fields as visual
    composition.
-   Small dimensional glass orbs used as static atmospheric details.

The design should communicate three things immediately:

1.  **Fast:** customers can submit documents for printing without a
    complicated process.
2.  **Trustworthy:** uploaded documents are handled privately and
    automatically purged after confirmed successful printing, subject to
    the documented retention limitations.
3.  **Simple:** customers choose print settings and submit an order; the
    shop system handles printer routing.

## 1.2 Visual character

The final experience should be:

-   Premium, cinematic and modern.
-   Fluid, luminous and dimensional without looking like a game
    interface.
-   Visually rich on the public landing page.
-   Clear and task-focused in the customer print workflow.
-   Operationally readable in the Admin Dashboard.
-   Consistent across desktop, tablet and mobile.

## 1.3 What this design is not

Do not produce:

-   Generic blue gradient SaaS dashboards.
-   Flat cards with only `backdrop-filter: blur()`.
-   Excessive neon outlines around every element.
-   Random floating blobs that distract from the content.
-   Glass panels with low text contrast.
-   A landing page that looks impressive but makes Quick Print difficult
    to find.
-   A fake product screenshot with controls that do not work.
-   AI-generated illustrations, AI-generated UI screenshots or
    AI-generated decorative assets as the product's interface.

The interface must be implemented with real HTML, CSS, SVG and actual
product components using carefully selected real assets. Animation,
animated backgrounds, pointer-follow effects, scroll effects, page
transitions, motion libraries and shader animation are explicitly
outside this document and must be specified in a separate Animation
Specification.

------------------------------------------------------------------------

# 3. Product Rules the UI Must Respect

These product rules are part of the design contract:

-   Customer entry is through the shop QR code or the website's Quick
    Print action.
-   Customers upload supported documents and configure print options.
-   The system validates documents and calculates a quote.
-   The customer submits the order; there is no payment collection in
    the website.
-   Do not show UPI, UTR, cash selection, payment gateway, payment
    verification or payment approval screens.
-   There is one Super Admin; no Staff role.
-   Printer selection is Admin-only. Customers must never see printer
    names or choose a printer.
-   The Local Print Bridge, QZ Tray and Windows printer setup handle
    shop-side printing.
-   Print completion and physical collection are separate states.
-   Uploaded originals and generated derivatives are purged after
    confirmed successful printing according to the backend's deletion
    workflow. Failed or uncertain jobs follow the configured
    retention/reconciliation policy.
-   Customer name and phone are optional if those fields are enabled. Do
    not make them mandatory by visual design.

Do not introduce UI features that contradict these rules.

------------------------------------------------------------------------

# 4. Design System

## 3.1 Colour palette

Use the following as the initial token palette. Refine exact values
during implementation after checking contrast on real devices.

  ------------------------------------------------------------------------
  Token                    Value                         Purpose
  ------------------------ ----------------------------- -----------------
  `--color-void`           `#06101D`                     Deepest
                                                         background

  `--color-navy-950`       `#07172A`                     Main page
                                                         background

  `--color-navy-900`       `#0A2340`                     Secondary
                                                         background

  `--color-navy-800`       `#10385C`                     Elevated blue
                                                         surfaces

  `--color-blue-glow`      `#168BCE`                     Blue ambient
                                                         light

  `--color-cyan`           `#19D9F2`                     Primary accent

  `--color-cyan-bright`    `#57F1FF`                     Edge highlights
                                                         and active states

  `--color-cyan-deep`      `#087FAD`                     Strong cyan
                                                         surface

  `--color-orange`         `#FF8A45`                     Warm reflection
                                                         accent

  `--color-orange-soft`    `#FFB477`                     Soft warm
                                                         highlight

  `--color-white`          `#F7FCFF`                     Primary text

  `--color-text-muted`     `#B9D0E2`                     Secondary text

  `--color-glass-border`   `rgba(220, 247, 255, 0.34)`   Glass outline

  `--color-glass-fill`     `rgba(164, 221, 255, 0.10)`   Glass fill

  `--color-success`        `#36D69A`                     Successful states

  `--color-warning`        `#FFBE55`                     Warnings

  `--color-danger`         `#FF647C`                     Errors
  ------------------------------------------------------------------------

### Colour usage rules

-   Navy and deep blue establish the environment.
-   Cyan is the primary action and active-state colour.
-   Orange is a lighting/reflection accent, not a second primary button
    colour.
-   White is reserved for high-priority text and icons.
-   Green, amber and red must retain familiar status meanings.
-   Never communicate status through colour alone; pair it with text
    and/or an icon.

## 3.2 Typography

Use a clean, highly readable sans-serif family. Suggested stack:

-   Primary: **Manrope** or **Inter**.
-   Display headings: Manrope with carefully controlled weight and
    tracking.
-   UI labels: Manrope/Inter medium.
-   Numeric data: tabular numerals where supported.

Suggested hierarchy:

  Style                 Desktop      Mobile     Weight
  ----------------- ----------- ----------- ----------
  Hero heading        64--76 px   38--46 px   750--800
  Section heading     38--48 px   28--34 px        700
  Page heading        32--40 px   26--32 px        700
  Card heading        18--22 px   17--20 px        650
  Body large          18--20 px   16--18 px   400--500
  Body                15--16 px   14--16 px        400
  Label               12--14 px   12--14 px        600
  Button              14--16 px   14--16 px        650

Avoid very thin text on luminous or busy backgrounds. Body copy must
remain readable at normal phone brightness.

## 3.3 Spacing and layout

Use a consistent spacing scale based on 4 px:

`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120`

-   Desktop content max width: approximately 1440 px.
-   Main desktop horizontal padding: 5--7vw, capped to a consistent
    container.
-   Tablet padding: 28--36 px.
-   Mobile padding: 18--22 px.
-   Use generous whitespace around the hero and major section headings.
-   Do not squeeze important upload controls into decorative layouts.

## 3.4 Radius system

  Component                                           Radius
  --------------------- ------------------------------------
  Small control                                    12--14 px
  Button                  999 px or 16 px depending on shape
  Standard card                                    20--24 px
  Large glass panel                                28--36 px
  Hero workflow panel                              34--42 px
  Floating orb                                           50%

Do not give every component the same pill shape. Mix rounded rectangles,
restrained pills and circular controls.

------------------------------------------------------------------------

# 5. Liquid Glass Material System

Create reusable material variants. Do not manually invent a different
glass treatment for every component.

## 4.1 Material A --- Clear Crystal Glass

Use for: - Main navigation. - Hero floating controls. - Small floating
badges. - Decorative orb surfaces.

Characteristics: - High transparency. - Visible background colour and
light passing through. - Fine bright border. - Small, sharp specular
highlight. - Low-to-medium blur.

## 4.2 Material B --- Frosted Blue Glass

Use for: - Feature cards. - Workflow panels. - Content cards. -
Secondary navigation surfaces.

Characteristics: - Medium translucency. - Medium backdrop blur. - Soft
blue tint. - Subtle inner highlight. - Clearly readable text.

## 4.3 Material C --- Deep Smoked Glass

Use for: - Admin navigation. - Dense data panels. - Tables and
operational cards. - Modals on dark pages.

Characteristics: - Dark navy translucent fill. - Controlled blur. - Fine
border. - Stronger text contrast. - Less decorative reflection than hero
surfaces.

## 4.4 Material D --- Liquid Edge Glass

Use selectively for: - Primary Quick Print panel. - Hero upload panel. -
Main CTA. - Important success/confirmation panels.

Characteristics: - Multi-layer border. - Cyan edge glow. - Small
warm-orange reflected area. - Controlled background
distortion/refraction. - Inner top highlight and bottom shadow. -
Animated light sweep only on interaction or selected moments.

## 4.5 Layer construction

A premium glass component should be constructed from several visual
layers:

1.  Base translucent fill.
2.  Backdrop blur.
3.  Thin outer border.
4.  Inner top/side highlight.
5.  Gradient edge overlay.
6.  Ambient shadow.
7.  Optional refraction/displacement layer.
8.  Content layer above all decorative effects.

The content layer must remain sharp. Do not apply blur to the text or
controls themselves.

## 4.6 Refraction requirements

For selected hero surfaces, use a real distortion approach such as:

-   SVG displacement filters for lightweight localized distortion.
-   WebGL/GLSL shader material for advanced real-time refraction.
-   CSS gradients and pseudo-elements for inexpensive highlights.

Do not claim that a plain blur is realistic liquid refraction.

Use distortion sparingly. Text, form fields, QR codes, document previews
and status labels must not be warped.

## 4.7 Spatial Liquid Glass Control Surfaces

Use this pattern to achieve the approved spatial-control visual language
shown in the supplied reference, adapted to AC Scan2Print rather than
copied from iOS.

### Large grouped glass panel

-   Use a broad rounded-rectangle or capsule-like glass surface for a
    logically related group of approved controls.
-   The panel should have visible translucent depth, static background
    refraction, a restrained tinted fill, a fine curved edge highlight,
    inner reflection and soft spatial shadow.
-   The background may be perceptible through the panel, but controls
    and labels must remain clear.
-   Use internal spacing and alignment to make each control feel
    deliberately placed rather than randomly floating.
-   Do not use a large panel merely as decoration when there is no
    meaningful group of controls.

### Individual glass control tiles

-   Place important actions in individually legible circular or
    rounded-square glass tiles.
-   Each tile has its own subtle surface separation, edge definition and
    internal highlight.
-   Keep the icon optically centered and crisp.
-   Use selected/active tint only when the underlying application state
    supports it.
-   Use labels when the icon alone may be ambiguous.
-   Do not make every small icon a large floating tile; compact
    navigation and dense operational interfaces should use bare SVG
    icons where appropriate.

### Colour and material treatment

-   Keep the base material within the existing deep navy/blue palette.
-   Cyan is the primary active/selected treatment.
-   Warm orange is a restrained reflected-light accent, not a default
    control fill.
-   Use additional colour only where it represents an actual semantic
    state or a carefully controlled showcase reflection.
-   Avoid copying the reference's exact orange/blue/pink control layout
    or colour blocks.

### Responsive behaviour

-   On desktop, grouped controls may use a horizontal or spatially
    arranged panel when the component layout supports it.
-   On mobile, reflow controls into a clear grid or compact group; do
    not preserve a desktop arrangement at the cost of touch target size
    or readability.
-   Keep controls at least 44 × 44 CSS px for touch interaction.
-   Do not allow glass panels to create horizontal overflow or cover
    primary workflow actions.

### Static-versus-motion boundary

This subsection defines only the still appearance, material, composition
and responsive layout. All movement, hover, press, expansion/collapse,
parallax, animated refraction and lighting response are defined
exclusively in Animation MD `AC-S2P-ANIM-001`.

------------------------------------------------------------------------

# 6. Background and Atmospheric Effects

## 5.1 Main background

The landing page background uses a deep navy-to-blue environment with
layered cyan light and controlled warm-orange reflections.

It should have: - Deep navy base. - Large soft blue/cyan light fields. -
Flowing translucent liquid ribbons. - Subtle orange reflections near
selected edges. - Depth separation between background, glass panels and
foreground objects.

## 5.2 Fluid ribbons

-   Use a small number of broad, elegant ribbons.
-   Ribbons should flow diagonally or horizontally through the
    composition.
-   Use layered gradients and soft specular edges.
-   Avoid rapid oscillation or distracting movement behind body text.
-   On mobile, simplify or remove some ribbons.

## 5.3 Floating glass orbs

-   Use a few dimensional glass spheres.
-   Give each sphere a subtle highlight, internal reflection and soft
    shadow.
-   Keep orbs away from text, buttons and upload drop-zones.
-   Hide or reduce decorative orbs on low-performance devices.

## 5.4 Pointer response

On capable desktop devices: - Background light may respond subtly to
pointer movement. - Orbs may move at a very small parallax ratio. -
Glass edge highlights may respond to pointer position. - Do not make the
entire page follow the cursor. - Disable or simplify pointer-driven
effects on touch devices.

------------------------------------------------------------------------

# 7. Public Website --- Page-by-Page Specification

## 6.1 Global navigation

### Layout

-   Floating wide glass navigation container.
-   AC Scan2Print logo on the left.
-   Main navigation links in the centre.
-   Search or utility action only if it has a real function.
-   Quick Print as the dominant action on the right.
-   Sticky navigation after scroll, with a restrained height reduction.

### Navigation items

-   Home
-   Features
-   How It Works
-   Pricing
-   About
-   Support
-   Quick Print

### Interactions

-   Active page indicator uses a cyan glass pill.
-   Hover and focus states use a restrained edge highlight.
-   Focus state is clearly visible for keyboard users.
-   Quick Print button has a restrained glow and press response.
-   Mobile uses a compact glass menu/drawer with large touch targets.

## 6.2 Home page hero

### Composition

Desktop: - Two-column hero. - Left: product statement, supporting copy
and CTAs. - Right: large floating Quick Print glass panel. - Fluid
ribbons run behind the two columns. - Small glass orbs add depth. - A
real printer/product render may sit lower in the composition, not
obstructing the main CTA.

Mobile: - Heading and primary CTA first. - Quick Print preview below. -
No tiny side-by-side columns. - Avoid a large decorative image pushing
the real action too far down.

### Suggested content

Eyebrow: `INSTANT DOCUMENT PRINTING`

Headline: `Scan. Upload. Print. Instantly.`

Supporting copy:
`A fast, simple and automated document printing service at your local shop.`

Primary CTA: `Scan & Print Now`

Secondary CTA: `Watch Demo`

### Hero behaviour

-   Headline appears with a subtle upward reveal.
-   Cyan-highlighted word may use a soft animated gradient, not a
    flashing effect.
-   Quick Print panel enters with a controlled fade/scale/depth
    movement.
-   Liquid ribbons move slowly in the background.
-   CTA hover has a slight magnetic response on desktop.
-   The Quick Print action must remain immediately visible and usable.

## 6.3 Hero Quick Print preview panel

This is a visual preview of the real workflow, not a fake interactive
duplicate.

Show: - Quick Print heading. - Four-step indicator: Upload → Options →
Review → Submit. - Large drag-and-drop preview area. - PDF/JPG/DOC
format tiles only for supported file types. - Choose Files button. -
Small helper text describing supported files and size limit.

Interaction: - The hero panel may animate visually. - Clicking its main
action must navigate to the real `/quick-print` flow. - Do not allow
fake uploads inside a decorative preview if the real upload workflow is
elsewhere.

## 6.4 Trust and feature strip

Use 3--4 compact glass feature cards:

-   Fast Printing --- `No unnecessary waiting`
-   Secure & Private --- `Documents handled securely`
-   Multiple Formats --- show only supported formats
-   Automatic Cleanup ---
    `Files are purged after confirmed successful printing`

Avoid absolute claims such as "100% secure" or "files are instantly
deleted" unless the implementation and retention policy prove them.

## 6.5 How It Works section

Four steps:

1.  Scan QR --- Open AC Scan2Print.
2.  Upload --- Add supported documents.
3.  Set Options --- Choose paper, colour, sides and copies.
4.  Print --- The shop system routes the job to the configured printer.

Design: - Horizontal glass timeline on desktop. - Vertical step cards on
mobile. - Numbered circular cyan markers. - Icons should be custom SVG
or a consistent icon library. - Connector line animates as the section
enters view. - Use actual product workflow language.

## 6.6 Features page

Recommended sections: - QR-based access. - Document upload and
validation. - Print configuration. - Automatic shop-side printer
routing. - Live order status. - Privacy and document cleanup. - Local
Print Bridge explanation at a high level.

Use a mix of glass cards, product UI snippets and clear explanatory
copy. Avoid decorative 3D in every card.

## 6.7 Pricing page

-   Show the configured print rate structure.
-   Provide an interactive quote calculator only if the actual pricing
    rules are connected.
-   Explain that the displayed amount is a quote/print-charge reference.
-   Do not show payment methods, payment status, UPI QR or checkout.
-   Make duplex billing per physical sheet consistent with the pricing
    engine.

## 6.8 About page

-   Explain Aman Computer and the AC Scan2Print service.
-   Use real shop/product photography where available.
-   Use a restrained glass story layout.
-   Do not generate fake staff portraits or fake customer testimonials.

## 6.9 Support / FAQ page

-   Searchable or categorized FAQ if implemented.
-   Glass accordion with clear expanded state.
-   Support contact details must be real and configured.
-   Keep answers concise and operational.

## 6.10 Contact page

-   Contact information and real shop location details.
-   Contact form only if a working backend handler exists.
-   Show clear submission, validation and error states.
-   Avoid fake map embeds or placeholder contact details in production.

------------------------------------------------------------------------

# 8. Customer Quick Print Portal

The customer portal is a task interface. It should retain the Liquid
Glass identity but prioritize clarity and speed over cinematic
decoration.

Use the same navy/cyan/orange material family, with: - A calmer
background. - Fewer moving ribbons. - Larger form controls. - Clear
progress and validation feedback. - High contrast for all labels. - A
compact brand header and visible help action.

## 7.1 `/quick-print` --- Upload

### Main layout

-   Page title: `Quick Print`
-   Stepper: Upload → Options → Review → Submit
-   Large glass upload zone.
-   Supported file formats and size limits.
-   Choose Files button.
-   Drag-and-drop support on compatible browsers.
-   Upload list below the drop-zone.

### File row

Each uploaded file row should show: - File-type icon. - Safe display
filename. - File size. - Upload progress when uploading. - Validation
state. - Page count when available. - Remove action.

States: - Idle. - Dragging over drop-zone. - Uploading. - Upload
paused/retrying. - Uploaded. - Validating. - Valid. - Invalid. - Upload
failed. - Removing.

### Requirements

-   The upload zone must be usable with standard pointer, touch and
    keyboard interaction.
-   Do not rely on drag-and-drop only; always provide a file picker.
-   Provide clear errors for unsupported, corrupt, oversized or unsafe
    files.
-   Preserve completed uploads if another file fails, where the backend
    supports it.
-   Never display a permanent public file URL.

## 7.2 `/quick-print/configure` --- Print options

### Options

-   Paper size.
-   Colour / Black & White.
-   Single-sided / Duplex.
-   Copies.
-   Orientation.
-   Scaling / fit options where supported.
-   Margins only if the backend and printer pipeline support them.
-   Page range only if implemented and validated.

### UI pattern

-   Large glass selection cards.
-   Clear selected state with cyan border and check indicator.
-   Numeric copies control with large plus/minus buttons.
-   Compact explanatory helper text.
-   Sticky quote summary on desktop.
-   Bottom sticky summary/action on mobile where it does not obscure
    content.

### Quote calculation

Display: - File/page totals. - Copies. - Selected print settings. -
Physical sheet count. - Quote amount.

Rules: - Duplex is charged per physical sheet. - The quote must be
calculated by the backend or verified server-side. - Do not imply that
the website has received payment. - Show a clear note that this is a
quote/print-charge reference only.

## 7.3 `/quick-print/review` --- Review and submit

Show: - File list. - Print settings. - Page and physical sheet totals. -
Quote snapshot. - Optional customer name/phone fields if enabled. -
Clear privacy and deletion explanation. - Submit Order button.

Do not show: - Payment method selection. - UPI QR. - UTR field. - Cash
selection. - Payment approval status.

On submission: - Disable duplicate submission. - Show an inline progress
state. - Use an idempotent order submission. - On success, show order
reference and tracking action. - On error, preserve the draft and show a
recovery path.

## 7.4 `/order/[public-token]` --- Order tracking

Show a readable status timeline: - Order received. - Validating /
queued. - Printing. - Print completed. - Documents purging. -
Completed. - Ready for collection. - Collected, if collection is
recorded.

Important: - Printing completion is not the same as customer
collection. - Show partial/failed/uncertain print states honestly. - Do
not claim the paper physically printed merely because QZ accepted a
job. - For uncertain jobs, show a neutral "being checked" state rather
than pretending success.

------------------------------------------------------------------------

# 9. Admin Dashboard --- Dark Spatial Liquid Glass

The Admin Dashboard uses the same deep navy, cyan and orange visual
identity, but with denser information architecture and fewer decorative
effects.

## 8.1 Global layout

-   Left fixed/collapsible navigation.
-   Top bar with page title, system indicators and Super Admin account.
-   Main content grid.
-   Responsive sidebar drawer on mobile/tablet.
-   Use deep smoked glass for panels and clear glass only for selected
    highlights.

## 8.2 Dashboard overview

KPI cards: - Today's orders. - Print completed. - In queue. - Failed /
needs attention.

System status: - Local Print Bridge. - QZ Tray connection. - Printer
availability. - Queue health. - Document purge exceptions.

Charts: - Orders by day. - Print volume. - Colour vs B&W distribution. -
Paper-size distribution.

Use real data only. Do not hardcode impressive sample numbers in
production.

## 8.3 Orders and queue

-   Search and filter.
-   Status badges with text and icons.
-   Order detail drawer.
-   Per-file/job result.
-   Retry only when outcome is known and safe.
-   Reconciliation action for uncertain print outcomes.
-   Clear timestamps and event history.

## 8.4 Printers and Bridge

Admin-only: - Registered printer list. - Printer capability profile. -
Paper/colour/duplex support. - Bridge online/offline. - Last
heartbeat. - QZ Tray status. - Device registration/revocation. - Routing
rules.

Never expose printer selection to customers.

## 8.5 Files and deletion exceptions

-   Show purge status and exception reason.
-   Restrict document access.
-   Require an explicit privileged action for exception inspection.
-   Log all access to customer documents.
-   Avoid showing document previews by default in the dashboard.
-   Do not claim that provider backups or printer internal memory have
    been purged.

## 8.6 Settings and audit logs

-   Pricing settings.
-   Supported file types and upload limits.
-   Shop QR configuration.
-   Retention policy.
-   Printer routing rules.
-   Bridge device management.
-   Audit log.
-   Security settings.

One Super Admin role only. Do not add Staff role or staff permissions.

------------------------------------------------------------------------

# 10. Responsive Design

## 10.1 Desktop

-   Full hero composition.
-   Two-column layout.
-   Richer liquid ribbons and glass reflections.
-   Admin dashboard with sidebar and multi-column grids.

## 10.2 Tablet

-   Reduce hero column gap.
-   Scale down decorative orbs.
-   Keep the main Quick Print panel prominent.
-   Convert multi-column feature grids to two columns.
-   Use a collapsible admin sidebar.

## 10.3 Mobile

-   Mobile-first Quick Print workflow.
-   Single-column layout.
-   Sticky bottom action only when it does not cover content.
-   Minimum touch target around 44 × 44 CSS px.
-   Simplify or remove WebGL effects.
-   No hover-only interactions.
-   Avoid horizontal overflow.
-   Keep upload, options and submit actions visible and easy to reach.
-   Use responsive typography with `clamp()` where appropriate.

Test at minimum: - 360 px width Android phone. - 390--430 px width
modern phone. - 768 px tablet. - 1024 px small laptop/tablet
landscape. - 1366 px desktop. - 1440 px and wider desktop.

------------------------------------------------------------------------

# 11. Accessibility and Usability

-   Meet WCAG 2.2 AA contrast targets where applicable.
-   Use semantic HTML.
-   Every control must have an accessible name.
-   Keyboard navigation must work throughout.
-   Provide visible focus indicators.
-   Do not use colour alone to indicate errors or success.
-   Use clear inline validation messages.
-   Announce important upload and order state changes accessibly.
-   Ensure dialogs trap and restore focus correctly.
-   Avoid text over highly detailed moving backgrounds.
-   Keep body text comfortably readable.
-   Make file selection possible with keyboard and file picker, not only
    drag-and-drop.

Liquid Glass is a visual material, not an excuse to reduce contrast.

------------------------------------------------------------------------

# 12. Performance Requirements

The product is opened by customers scanning a QR code, often on
mid-range Android devices and mobile networks. Speed is part of the
product experience.

## 11.1 Performance rules

-   Do not block the first Quick Print action behind a cinematic
    animation.
-   Do not run WebGL on every route.
-   Prefer CSS/SVG for small effects.
-   Use optimized WebP/AVIF product images where suitable.
-   Use responsive image sizes.
-   Avoid large autoplay videos.
-   Avoid excessive blur filters over full-screen areas.
-   Keep upload progress and order status updates responsive.
-   Test on real Android hardware, not desktop emulation alone.

## 11.2 Suggested quality gates

Targets to validate in production-like testing: - Core customer workflow
remains usable on a mid-range Android device. - No horizontal overflow
at supported widths. - No blocking animation before file selection. - No
visible layout shift when the hero or workflow loads. - Maintain
responsive interactions under throttled mobile network conditions. -
Monitor Core Web Vitals; target good LCP, INP and CLS rather than
optimizing only for visual smoothness.

Do not promise a specific Lighthouse score before measuring the built
application.

------------------------------------------------------------------------

# 13. Component Inventory

Create reusable components rather than duplicating styles.

## 12.1 Foundation

-   `AppShell`
-   `PageContainer`
-   `SectionContainer`
-   `GlassSurface`
-   `GlassPanel`
-   `GlassButton`
-   `GlassIconButton`
-   `SpatialGlassPanel`
-   `GlassControlTile`
-   `GlassControlGroup`
-   `GlassDock` (only where architecture-approved)
-   `GlassBadge`
-   `GlassDivider`
-   `AmbientBackground`
-   `FluidRibbon`
-   `GlassOrb`
-   `GlowText`
-   `SectionHeading`

## 12.2 Navigation and marketing

-   `PublicNavbar`
-   `MobileNavigation`
-   `HeroSection`
-   `HeroQuickPrintPreview`
-   `FeatureCard`
-   `TrustStrip`
-   `HowItWorksTimeline`
-   `PricingCalculator`
-   `FAQAccordion`
-   `Footer`

## 12.3 Customer workflow

-   `QuickPrintShell`
-   `QuickPrintStepper`
-   `FileDropzone`
-   `FileUploadRow`
-   `UploadProgress`
-   `FileValidationStatus`
-   `PrintOptionCard`
-   `CopiesStepper`
-   `QuoteSummary`
-   `OrderReview`
-   `SubmitOrderButton`
-   `OrderStatusTimeline`
-   `CollectionStatus`

## 12.4 Admin

-   `AdminShell`
-   `AdminSidebar`
-   `AdminTopbar`
-   `KpiCard`
-   `SystemHealthCard`
-   `OrderQueueTable`
-   `OrderDetailsDrawer`
-   `PrinterStatusCard`
-   `BridgeStatusIndicator`
-   `PurgeExceptionCard`
-   `AuditLogTable`
-   `AdminFilterBar`

Every component must have: - Default state. - Hover state where
relevant. - Focus state. - Active/selected state. - Disabled state. -
Loading state where relevant. - Error/empty state where relevant. -
Mobile behaviour.

------------------------------------------------------------------------

# 14. Icons, Images and Visual Assets

## 13.1 Icons

### Icon system authority

-   Use **Lucide SVG icons** as the default functional icon foundation.
    In React, use the compatible `lucide-react` package if it fits the
    existing project stack; do not add or upgrade dependencies without
    checking the repository first.
-   Custom SVG icons are permitted only when Lucide does not provide a
    suitable semantic match or when a genuinely product-specific mark is
    required.
-   Do not use emoji, Unicode symbols, icon fonts, random downloaded
    icon packs or generic AI-generated icon collections as production UI
    icons.
-   Keep functional icons as crisp 2D vector artwork. Do not distort
    small SVG strokes with refraction, blur, perspective or 3D shaders.
-   Use one consistent outline language, optical alignment and stroke
    weight. Default stroke width should generally sit around 1.75--2px,
    adjusted optically for the icon and size.
-   Standard sizes: 16px compact, 20--24px default, 28--32px prominent.
    Use the size required by the component hierarchy, not arbitrary
    per-icon sizing.
-   Use neutral foreground tokens by default. Use the existing cyan
    accent for active, selected or primary states; do not colour every
    icon cyan.
-   Filled variants are allowed only for a clearly defined state or a
    matching icon family; do not mix filled and outline styles
    arbitrarily.
-   Every icon-only control must have an accessible name, visible focus
    state and a minimum touch target consistent with the
    responsive/accessibility rules.

### Spatial Liquid Glass icon presentation

-   The approved visual language is **Precision SVG × Spatial Liquid
    Glass**: functional icon artwork remains sharp 2D SVG, while
    selected controls may sit inside real-time refractive glass
    containers.
-   Use three presentation levels: (1) bare precision SVG for dense
    navigation, tables and compact actions; (2) SVG inside an individual
    glass tile for important actions; (3) custom 3D glass illustrations
    only for selected showcase areas. Do not turn every icon into a 3D
    object.
-   Individual glass tiles may be circular or rounded-square according
    to the parent component. Keep silhouettes, padding and optical
    centering consistent within each group.
-   A grouped control surface may use a large translucent rounded glass
    panel containing separate individual controls. Each control must
    remain visually distinct and independently understandable.
-   The glass panel may use static refraction, environment reflections,
    subtle tint, curved edge highlights, inner reflections and depth
    shadows. Keep the icon/content layer sharp and above decorative
    material layers.
-   Use the UI/UX token palette: deep navy/blue as the base, cyan as the
    primary active accent, and warm orange only as a restrained
    reflected-light accent. Do not copy iOS Control Center's exact
    colours, layout, glyphs or branded appearance; adapt the material
    quality to AC Scan2Print's identity.
-   Do not apply rainbow/spectrum colouring to every panel. Multi-colour
    refraction is allowed only as a restrained showcase treatment where
    it does not weaken brand consistency, contrast or status meaning.
-   Do not place dense text, document previews, QR codes, form fields or
    critical status information behind strong distortion or highly
    saturated glass.
-   Glass containers are presentation surfaces, not new functionality.
    They must wrap only actions and controls already authorized by
    Architecture MD.
-   Static appearance is defined here. Hover, press, expansion,
    floating, parallax, lighting movement and other animated responses
    must follow Animation MD `AC-S2P-ANIM-001`; do not invent them here.

### Approved reusable visual patterns

-   `SpatialGlassPanel`: a grouped translucent panel for related
    controls.
-   `GlassControlTile`: an individual circular or rounded-square glass
    control containing a crisp SVG icon and, where needed, a short
    label.
-   `GlassControlGroup`: a logically grouped set of `GlassControlTile`
    elements inside a `SpatialGlassPanel`.
-   `GlassDock`: a compact horizontal or responsive group of controls
    inside a glass surface, only where an Architecture-approved
    navigation/action grouping requires it.
-   `GlassIconButton`: a single icon action with a glass container only
    when visual hierarchy warrants it.
-   These are visual component patterns, not permission to add new
    routes, actions, toggles, quick settings or system controls. Their
    actual contents and behaviour must come from Architecture MD.

## 13.2 Product imagery

Prefer: - Real printer photography or a carefully rendered product
model. - Actual AC Scan2Print QR artwork. - Real product screenshots
captured from the working app. - Custom SVG diagrams for workflow and
architecture. - Original shader-generated fluid backgrounds.

Do not use: - Fake customer photos. - Fake testimonials. - AI-generated
interface screenshots as actual product UI. - Random stock images
unrelated to document printing. - A generated printer image that
misrepresents the actual shop printer.

## 13.3 Asset quality

-   Use transparent PNG/WebP or optimized 3D assets only where needed.
-   Compress assets.
-   Provide alt text for meaningful images.
-   Decorative assets should be hidden from screen readers.
-   Keep logo files as SVG where possible.

------------------------------------------------------------------------

# 15. Interaction and State Specifications

Every visible control must have a defined outcome.

  ---------------------------------------------------------------------
  Control                            Required behaviour
  ---------------------------------- ----------------------------------
  Quick Print CTA                    Opens `/quick-print`

  Watch Demo                         Opens a real demo/video or scrolls
                                     to a working demo section

  Choose Files                       Opens native file picker

  Drop-zone                          Accepts supported files and
                                     reports invalid files

  Remove file                        Removes the file from the current
                                     draft

  Print option                       Updates selected option and
                                     recalculates quote

  Copies control                     Updates copies and quote

  Back                               Returns to previous step without
                                     losing valid draft data

  Submit Order                       Creates one order idempotently

  Track Order                        Opens the order tracking route

  FAQ item                           Expands/collapses and supports
                                     keyboard

  Admin order row                    Opens order details

  Printer rule control               Updates saved Admin configuration
                                     after confirmation

  Bridge revoke                      Revokes selected Bridge credential
                                     after confirmation
  ---------------------------------------------------------------------

Do not display a button unless its behaviour is implemented or clearly
marked as unavailable during development.

------------------------------------------------------------------------

# 16. Empty, Loading, Error and Success States

Design these states as carefully as the default state.

## Customer

-   No files selected.
-   File picker open.
-   Upload in progress.
-   Upload interrupted.
-   Unsupported format.
-   File too large.
-   Corrupt document.
-   Validation in progress.
-   Quote recalculating.
-   Submission in progress.
-   Order created.
-   Order queued.
-   Printer/Bridge unavailable.
-   Print outcome uncertain.
-   Partial print.
-   Print failed.
-   Documents purging.
-   Purge exception.
-   Ready for collection.
-   Collected.

## Admin

-   No orders.
-   Queue empty.
-   Bridge offline.
-   QZ Tray unavailable.
-   Printer offline.
-   Printer capability mismatch.
-   Stuck job.
-   Uncertain print outcome.
-   Partial print.
-   Purge failed.
-   No audit events.
-   Data loading.
-   Network unavailable.

Use plain language and clear next actions. Do not hide failures behind
decorative animations.

------------------------------------------------------------------------

# 17. Suggested Route-to-Design Mapping

  ----------------------------------------------------------------------
  Route                      Visual treatment      Main objective
  -------------------------- --------------------- ---------------------
  `/`                        Cinematic liquid      Explain service and
                             glass                 drive Quick Print

  `/features`                Glass feature         Explain product
                             storytelling          capabilities

  `/how-it-works`            Animated workflow     Explain four-step
                                                   journey

  `/pricing`                 Clean glass           Explain quote rules
                             calculator            

  `/about`                   Brand storytelling    Build trust

  `/support`                 Readable glass FAQ    Resolve questions

  `/contact`                 Simple contact layout Provide real contact
                                                   path

  `/quick-print`             Task-focused liquid   Upload files
                             glass                 

  `/quick-print/configure`   Functional glass      Configure print
                             controls              

  `/quick-print/review`      Clear summary panel   Confirm and submit
                                                   order

  `/order/[public-token]`    Status-focused glass  Track print and
                             timeline              collection

  `/admin/*`                 Deep smoked spatial   Operate the print
                             glass                 service
  ----------------------------------------------------------------------

The final route list must follow the approved product architecture. Do
not add extra routes solely for visual decoration.

------------------------------------------------------------------------

# 18. Final Design Acceptance Checklist

## Visual quality

-   [ ] Deep navy and blue environment is consistent.
-   [ ] Cyan is the primary action accent.
-   [ ] Orange appears as controlled reflected light.
-   [ ] Glass panels have layered depth, not just blur.
-   [ ] Selected panels show convincing refraction/distortion.
-   [ ] Highlights and shadows are consistent.
-   [ ] Fluid ribbons do not obstruct content.
-   [ ] Floating orbs are restrained.
-   [ ] Typography hierarchy is consistent.
-   [ ] Logo and brand assets are accurate.

## Customer experience

-   [ ] Quick Print is obvious.
-   [ ] Upload works with file picker and drag-and-drop.
-   [ ] Upload and validation states are clear.
-   [ ] Print options are understandable.
-   [ ] Quote is accurate and clearly not a payment.
-   [ ] No payment UI exists.
-   [ ] No customer printer selection exists.
-   [ ] Order status is honest.
-   [ ] Print completion and collection are separate.
-   [ ] Mobile workflow is straightforward.

## Admin experience

-   [ ] Dashboard uses readable smoked glass.
-   [ ] Queue states are clear.
-   [ ] Printer and Bridge health are visible.
-   [ ] Partial and uncertain jobs are represented.
-   [ ] Purge exceptions are visible.
-   [ ] Admin actions are audited.
-   [ ] Only one Super Admin role is implemented.

## Motion and performance

-   [ ] Motion has a functional purpose.
-   [ ] Reduced motion is supported.
-   [ ] Heavy effects are lazy-loaded.
-   [ ] WebGL is limited to selected areas.
-   [ ] Mobile effects are simplified.
-   [ ] No animation blocks upload or order submission.
-   [ ] No visible layout shifts.
-   [ ] Real-device performance has been tested.

------------------------------------------------------------------------

# 19. Final Creative Direction

The approved AC Scan2Print visual identity is:

**Deep Blue Liquid Glass + Electric Cyan + Warm Orange Reflections +
Spatial Depth + Dimensional Glass Materials.**

The public website should feel cinematic and premium. The customer
portal should feel like a clear, fast product interface made from the
same glass materials. The Admin Dashboard should feel like a serious
operational control centre with deep smoked glass and restrained
decoration.

The target is not to imitate an image pixel-for-pixel. The target is to
reproduce its material quality, lighting, depth, visual hierarchy and
interaction language in a real responsive application.

**Final rule:** Every visual effect must support the product. If a
liquid animation makes document upload, configuration, tracking or Admin
operations slower or harder to understand, simplify or remove that
effect.
