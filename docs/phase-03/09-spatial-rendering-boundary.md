# AC Scan2Print — Phase 03: Optional Spatial Rendering Boundary

**Document ID:** `P3-SPATIAL-01`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 09)  
**Status:** Complete, Unit-Tested & Browser-Verified  
**Authority:** Architecture MD §6.1, §6.2, §20.4; Animation MD §12, §13.4, §14, §24; Phase 02 `06-spatial-glass-placement-map.md`

---

## 1. Design Decision: Zero Heavy 3D Libraries Installed Yet

Per Phase 03 Task 09 (*"Do not install unnecessary 3D dependencies if the approved foundation does not require them yet"*), `three`, `@react-three/fiber`, and `@react-three/drei` were **not** added to `package.json`. Instead, the architectural boundary is built natively with zero bundle bloat and ready for optional richer hero shaders in Phase 06 if required.

---

## 2. Capability Gating & Lifecycle (`/src/lib/spatialCapabilities.ts`, `/src/components/spatial/`)

1. **Pure Capability Tier Selector (`selectSpatialQualityProfile`):**
   - Returns `'fallback'` when `VITE_ENABLE_SPATIAL_3D=false` or `detectWebGLSupport()` is `false`.
   - Returns `'minimal'` when `prefers-reduced-motion: reduce`, viewport `< 640px`, `deviceMemory <= 2 GB`, or `hardwareConcurrency <= 2`.
   - Returns `'balanced'` for tablet widths (`640–1023px`) and `'high'` for capable desktop viewports (`>= 1024px`).
2. **Lazy Chunk Boundary (`SpatialCanvasBoundary.tsx` -> `LazySpatialStage.tsx`):**
   - `LazySpatialStage` is dynamically imported via `React.lazy` (verified isolated `4.30 kB` chunk in Vite build output), wrapped in both `ErrorBoundary` and `Suspense`, and backed by a static Deep Blue Liquid Glass CSS gradient fallback (`StaticSpatialFallback`).
   - Attaches `webglcontextlost` listener (triggers immediate fallback without crash-retry loops), `IntersectionObserver` (pauses `requestAnimationFrame` when scrolled offscreen), `visibilitychange` listener (pauses when tab is hidden), and cleans up shaders/buffers/RAF on unmount.
3. **Strict Surface Isolation (`routeConfig.ts` & `ShellPlaceholderPage.tsx`):**
   - `SpatialCanvasBoundary` mounts **only** on `/` (Home hero).
   - Browser DOM verification confirmed `[data-spatial-profile="high"]` on `/` and `hasSpatial === false` on `/quick-print` and `/admin`.
