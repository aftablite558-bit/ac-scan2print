# AC Scan2Print — Phase 03: Design System Implementation

**Document ID:** `P3-DS-01`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 03)  
**Status:** Complete & Browser-Verified  
**Authority:** UI/UX MD v1.2 §4–§5; Phase 02 `01-design-system.md` & `05-component-inventory.md`

---

## 1. Global Design Tokens (`/src/index.css`)

All Phase 02 tokens are defined under `:root` in `/src/index.css` on Tailwind CSS v4 (`@import 'tailwindcss';`):
- **Palette:** Deep Navy Void (`#06101D`, `#07172A`, `#0A2340`, `#10385C`), Electric Cyan (`#19D9F2`, `#57F1FF`, `#087FAD`), Restrained Warm Orange Specular (`#FF8A45`), High-Contrast Text (`#F7FCFF`, `#B9D0E2`), Semantic Tones (`#36D69A`, `#FFBE55`, `#FF647C`).
- **Fluid Typography (`clamp()`):** `--type-hero`, `--type-section`, `--type-page`, `--type-card`, `--type-body-lg`, `--type-body`, `--type-label`, `--type-button` (`Manrope` UI + `JetBrains Mono` monospace loaded via `/index.html`).
  - *Tailwind v4 Note:* Arbitrary CSS variable font-size utilities use explicit `text-[length:var(--type-hero)]` syntax so Tailwind v4 compiles `font-size` rather than `color` (browser-verified: hero `h1` renders at `70.08px` on desktop and `38px` on `360px` mobile).
- **Spacing, Radii & Shadows:** 4px scale (`--space-1`..`--space-30`), container tokens (`1440px`, `1080px`, `1600px`), radii (`12px`..`36px` + `999px`), ambient & spatial shadows, and high-visibility cyan `:focus-visible` ring (`--shadow-cyan-focus`).
- **Liquid Glass Material Classes:** `.glass-crystal` (Material A), `.glass-frosted` (Material B), `.glass-smoked` (Material C), `.glass-liquid-edge` (Material D).
- **Reduced Motion & Accessibility:** `.skip-link`, `.tabular-nums`, `min-height: 44px` control floor (`--a11y-touch-min`), and `@media (prefers-reduced-motion: reduce)` flattening motion durations to `1ms`/`0ms`.

---

## 2. Minimal Foundational UI Primitives (`/src/components/ui/`)

Only Phase 03 foundation primitives were created (zero Phase 06–14 upload/quote/printer/order business widgets):
1. **`GlassSurface.tsx`:** Semantic container (`div` / `section` / `article` / `aside`) applying `crystal`, `frosted`, `smoked`, or `liquid-edge` surface styling.
2. **`GlassButton.tsx`:** Polymorphic button / React Router `<Link>` supporting `primary`, `secondary`, `ghost`, and `destructive` variants, `min-h-[44px]` touch targets, `loading` spinner + `aria-busy`, and accessible `disabled` handling.
3. **`StatusBadge.tsx`:** Status indicator pairing semantic `lucide-react` icons with text (`success`, `cyan`, `warning`, `danger`, `neutral`), enforcing Phase 02 non-hue-only status clarity.
4. **`ErrorBoundary.tsx`:** React boundary wired to `errorMonitor.captureError(...)`, displaying a safe recoverable recovery screen without leaking internal stack traces or routes.
