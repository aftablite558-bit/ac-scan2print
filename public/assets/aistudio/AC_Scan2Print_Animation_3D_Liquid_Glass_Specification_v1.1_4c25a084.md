# AC Scan2Print --- Animation & Real-Time 3D Liquid Glass Specification

**Document ID:** AC-S2P-ANIM-001\
**Version:** 1.1\
**Status:** Implementation reference\
**Product:** AC Scan2Print\
**Document type:** Animation, motion, 3D rendering and performance
specification

------------------------------------------------------------------------

## 0. Document Authority and Mandatory Usage Contract

This document (v1.1) is the **single source of truth for all animation, motion,
3D rendering, liquid-glass material, interaction physics, and
animation-performance decisions** in AC Scan2Print.

It is intended to be used together with:

1.  **Architecture MD** --- authoritative for product scope, routes,
    features, business rules, data, backend behaviour, integrations and
    workflow states.
2.  **UI/UX MD** --- authoritative for visual identity, page layouts,
    component structure, typography, colours, spacing, responsive
    layouts and interface appearance.
3.  **This Animation MD v1.1** --- authoritative only for animation
    behaviour, motion timing, 3D scenes, geometry, shaders, lighting,
    interaction physics, rendering quality, fallbacks and animation
    testing.

### 0.1 Mandatory instruction for Google AI Studio

Whenever an Architecture MD phase creates, changes, or implements a UI
component, page, interaction, loading state, status state, or user
workflow that has an animation or visual-motion requirement:

-   Consult this Animation MD before implementing that animation.
-   Reuse the applicable animation rule, motion token, material, scene,
    interaction pattern or workflow-state mapping defined here.
-   Treat this document as a reusable specification library. **Do not
    independently invent an alternative animation system, visual effect,
    shader style, timing system, 3D material, interaction behaviour or
    motion language.**
-   Do not create a second or competing animation specification inside
    phase notes, implementation plans, prompts, component comments or
    generated documentation.
-   Do not copy this entire document into every Architecture MD phase.
    Identify the relevant section IDs and implement only the applicable
    rules.
-   Do not implement every effect in this document on every page. Apply
    only the effects mapped to the relevant page/component in this
    document and permitted by the Architecture MD and UI/UX MD.
-   Do not introduce new pages, features, controls, fields, business
    states, payment flows, printer options or product functionality
    under the excuse of animation.
-   Do not make an animation imply a backend result that has not
    actually occurred.
-   If a requirement is missing or two source documents conflict, stop
    and report the exact conflict or missing decision. Do not silently
    guess, redesign, expand scope or create an alternative.
-   If a component has no animation defined here, use the nearest
    existing pattern with the lowest visual intensity. If that would
    materially change behaviour or appearance, ask for clarification
    before implementation.

### 0.2 Document precedence

For any conflict:

-   Product functionality and business behaviour: Architecture MD wins.
-   Layout, visual styling and component appearance: UI/UX MD wins.
-   Animation, 3D rendering and motion behaviour: this Animation MD
    wins.

This document cannot override product or business rules in the
Architecture MD. It cannot redesign components defined by the UI/UX MD.

### 0.3 How Architecture MD phases must reference this document

When a phase needs animation, its implementation instructions should
contain a short reference such as:

> **Animation reference:** Follow AC-S2P-ANIM-001, sections 3, 6.2 and
> 10.4. Reuse the defined Liquid Glass material and workflow-state
> animation. Do not create a new animation style or change the
> business-state mapping.

The phase must reference only the relevant section IDs. It must not
reproduce or redefine the animation system.

------------------------------------------------------------------------

## 1. Locked Creative Direction

**Name:** Real-Time 3D Refractive Liquid Glass

**Core intent:** A premium, spatial, fluid and technically polished
interface with real-time 3D glass surfaces. This is not ordinary CSS
glassmorphism.

### 1.1 Visual identity

Use the colours and design tokens from the UI/UX MD. The animation
system may use these semantic roles:

-   Deep Obsidian Navy --- environment and deep surfaces.
-   Electric Cyan --- primary light and signature edge accents.
-   Liquid Blue --- secondary illumination and depth.
-   Warm Orange --- restrained reflection accent only.
-   Transparent Crystal --- clear refractive glass.
-   Frosted Glass --- subdued background surfaces.

Do not introduce new brand colours or alter the UI/UX colour tokens. If
exact values are needed, read them from the UI/UX MD rather than
inventing replacements here.

### 1.2 Quality principles

1.  Glass must communicate volume, curvature and depth.
2.  Refraction must be perceptible, not merely a blur behind
    transparency.
3.  Reflections and highlights must respond coherently to the surface
    and lighting.
4.  Liquid movement must be slow, controlled and organic.
5.  Motion must support comprehension and interaction, not compete with
    them.
6.  Customer workflows must remain fast and usable when all decorative
    3D rendering is disabled.
7.  Visual effects must be consistent across the product.

------------------------------------------------------------------------

## 2. Technical Rendering Standard

### 2.1 Approved rendering foundation

Use the existing project-compatible versions and conventions. Do not
upgrade or replace the application stack solely to add animation without
approval.

Preferred rendering technologies:

-   **Three.js:** WebGL-based 3D rendering.
-   **React Three Fiber:** React integration where the existing
    application uses React and the integration is compatible.
-   **GLSL shaders:** Custom material and surface effects.
-   **WebGL 2:** Primary rendering target where supported.
-   **HDR/environment maps:** Environment reflections and lighting.
-   **GSAP + ScrollTrigger:** Timeline-based and scroll-linked animation
    where needed.
-   **Motion for React:** Ordinary UI transitions and interaction
    feedback.
-   **SVG filters:** Lightweight fallback or small decorative effects.
-   **Lenis:** Optional only if already justified by the application;
    never required for core usability.

Do not add all libraries automatically. Inspect the current codebase and
reuse installed dependencies. Avoid duplicate animation libraries
performing the same job.

### 2.2 Real 3D versus visual imitation

The following do **not** qualify on their own as the specified 3D Liquid
Glass:

-   CSS `backdrop-filter: blur()`.
-   A translucent gradient over a rounded rectangle.
-   A static glass PNG or video.
-   A flat card with a glowing border.
-   A transparent `MeshPhysicalMaterial` with no appropriate scene,
    lighting or refraction treatment.

Use actual 3D geometry and a shader/material pipeline for the designated
hero and signature glass objects.

### 2.3 Rendering pipeline

The implementation must keep these responsibilities conceptually
separate:

1.  **Scene and geometry:** 3D objects, transforms, camera and depth.
2.  **Material:** Transparency, roughness, surface response and material
    parameters.
3.  **Lighting:** Key, fill, rim, accent and environment illumination.
4.  **Refraction:** Screen-space or other supported background
    distortion through the glass.
5.  **Surface deformation:** Controlled vertex or shader displacement.
6.  **Composition:** Placement of the 3D scene relative to actual DOM
    content.
7.  **Post-processing:** Selective finishing effects, only where
    performance permits.
8.  **Fallback:** Non-WebGL representation that preserves the page and
    workflow.

Do not make the 3D scene the owner of application business state.

------------------------------------------------------------------------

## 3. Liquid Glass Material System

Create a reusable material library. Components must use shared material
presets rather than each component inventing its own shader settings.

### 3.1 Material presets

  -----------------------------------------------------------------------
  Preset ID               Material                Intended use
  ----------------------- ----------------------- -----------------------
  MAT-01                  Crystal Glass           Main hero showcase and
                                                  selected signature
                                                  objects

  MAT-02                  Deep Blue Glass         Major spatial panels
                                                  and feature surfaces

  MAT-03                  Frosted Glass           Subdued secondary
                                                  surfaces

  MAT-04                  Liquid Glass            Organic animated 3D
                                                  objects

  MAT-05                  Edge-Lit Glass          Navigation or selected
                                                  controls where UI/UX
                                                  permits

  MAT-06                  Smoked Glass            Dark overlays and
                                                  floating panels where
                                                  UI/UX permits
  -----------------------------------------------------------------------

These are rendering presets, not permission to change the component's
design or introduce new components.

### 3.2 Material parameters

Expose reusable, centrally controlled parameters for:

-   Index-of-refraction approximation / refraction strength.
-   Surface roughness.
-   Transparency and opacity.
-   Effective thickness.
-   Fresnel intensity.
-   Environment reflection intensity.
-   Specular highlight intensity.
-   Chromatic aberration amount.
-   Distortion strength.
-   Surface deformation amplitude and speed.
-   Edge-light intensity.

Use physically meaningful parameters where supported. Clearly label
artistic approximations. Do not claim physically correct optics when
using screen-space shader approximations.

### 3.3 Required visual characteristics

-   **Refraction:** Background detail bends through curved glass
    surfaces.
-   **Fresnel:** Edge response changes with view angle.
-   **Environment reflection:** The glass reflects its lighting
    environment.
-   **Specular response:** Highlights move coherently with object/camera
    interaction.
-   **Thickness impression:** Edges and curvature communicate volume.
-   **Chromatic aberration:** Very restrained, mainly near curved edges.
-   **Caustic-inspired detail:** Subtle optional light concentration;
    disable on constrained devices.
-   **Depth:** Objects have believable spatial separation.

No effect should obscure text, controls, document previews or status
information.

------------------------------------------------------------------------

## 4. Geometry and Liquid Deformation

### 4.1 Reusable geometry families

Use reusable geometry only where mapped by the UI/UX MD and page map:

-   Organic liquid blob.
-   Rounded thick glass panel.
-   Curved refractive surface.
-   Transparent sphere.
-   Liquid ring.
-   Refractive capsule.
-   Irregular flowing surface.

Do not add decorative 3D objects to every page.

### 4.2 Deformation behaviour

Liquid deformation may use:

-   Smooth vertex displacement.
-   Noise-based surface movement.
-   Low-frequency wave propagation.
-   Controlled normal variation.
-   Smooth transitions between deformation states.
-   Small pointer-influenced deformation on supported desktop scenes.

The preferred behaviour is slow, organic and continuous. Avoid chaotic
motion, high-frequency jitter, violent wobble or exaggerated bounce.

Do not implement full fluid simulation unless a separately approved
requirement justifies its cost. A controlled shader deformation is the
default.

### 4.3 Geometry quality

-   Use enough geometry for smooth silhouettes, not maximum polygon
    counts.
-   Prefer optimized geometry and reusable assets.
-   Avoid unnecessary subdivision and excessive transparent layers.
-   Ensure normals are stable and surfaces do not visibly pop during
    deformation.
-   Validate geometry under the intended camera angles.

------------------------------------------------------------------------

## 5. Lighting and Camera System

### 5.1 Lighting rig

Use a reusable lighting configuration:

  Light ID   Role          Behaviour
  ---------- ------------- -----------------------------------
  LGT-01     Key light     Main surface illumination
  LGT-02     Fill light    Retains detail in darker surfaces
  LGT-03     Rim light     Defines curved glass edges
  LGT-04     Cyan accent   Signature cyan reflection
  LGT-05     Blue accent   Adds cool spatial depth
  LGT-06     Warm accent   Restrained orange reflection
  LGT-07     Environment   Supplies surrounding reflections

Lighting must remain coherent across scenes. Do not add arbitrary lights
per component.

### 5.2 Lighting rules

-   Highlights respond to surface orientation.
-   Edge illumination follows curvature.
-   Avoid clipped white highlights.
-   Avoid excessive bloom.
-   Orange is an accent, not a dominant wash.
-   Text and controls remain readable over the lighting.
-   Avoid rapid flashing or abrupt intensity changes.

### 5.3 Camera behaviour

Desktop scenes may use a subtle perspective camera and limited pointer
parallax. Mobile scenes must not depend on mouse input.

All camera movement must define:

-   Maximum rotation.
-   Maximum displacement.
-   Input sensitivity.
-   Return-to-rest behaviour.
-   Duration and easing.
-   Reduced-motion behaviour.
-   Mobile behaviour.

No sudden camera jumps, uncontrolled rotation, forced camera movement or
camera motion that makes content difficult to read.

------------------------------------------------------------------------

## 6. Page and Component Animation Map

This map defines the permitted intensity and treatment. It does not
create or authorize any route or feature. Architecture MD determines
which pages exist; UI/UX MD determines their layout.

  -----------------------------------------------------------------------
  Page/component          Approved treatment      Intensity
  ----------------------- ----------------------- -----------------------
  Homepage hero           Signature real-time 3D  Very high
                          liquid-glass scene      

  Navbar                  Restrained refractive   Medium
                          glass and active-state  
                          motion                  

  Feature cards           Lightweight depth and   Medium
                          hover response          

  How-it-works sections   Scroll reveal and       Medium
                          restrained spatial      
                          movement                

  Quick Print entry       Glass transition and    Medium
  surface                 clear interaction       
                          feedback                

  Document upload         Drag/drop response and  Medium
                          real upload progress    

  Print configuration     Small state             Low
                          transitions; prioritize 
                          clarity                 

  Order review            Restrained panel and    Low
                          state transitions       

  Order tracking          Clear progress and      Medium
                          backend-driven status   
                          changes                 

  Admin dashboard         Selective glass and     Low--medium
                          restrained UI           
                          transitions             

  Tables and forms        Functional feedback     Low
                          only                    
  -----------------------------------------------------------------------

### 6.1 Homepage hero --- HERO-01

The homepage hero is the main visual showcase.

Approved behaviour:

-   One principal organic 3D liquid-glass form or composition.
-   Slow ambient surface deformation.
-   Cyan and blue reflections.
-   Restrained warm reflection accents.
-   Subtle desktop pointer parallax.
-   Controlled entrance animation.
-   Depth separation from DOM text and controls.

Do not let the scene compete with the headline, primary call to action
or navigation. Do not create multiple competing hero objects unless the
UI/UX MD explicitly requires them.

### 6.2 Navigation --- NAV-01

-   Use the existing navigation geometry and layout from the UI/UX MD.
-   Apply restrained glass surface treatment only where appropriate.
-   Animate active-state changes consistently.
-   Dropdowns and mobile navigation must remain predictable.
-   Do not delay navigation until a decorative transition finishes.

### 6.3 Cards and panels --- CARD-01

-   Use shared material presets.
-   Use subtle hover depth only on pointer-capable devices.
-   Keep hover movement small.
-   No large tilts, bouncing or cursor-chasing effects.
-   Touch devices must not depend on hover.

### 6.4 Forms and tables --- FORM-01

-   Prioritize readability, focus visibility and speed.
-   Use short feedback transitions.
-   Never animate layout in a way that moves a field while a user is
    typing.
-   Do not use 3D refraction behind dense text or data tables.

------------------------------------------------------------------------

## 7. Motion Tokens and Timing

All ordinary UI motion must use shared tokens. Values below are
defaults; a component may use a different token only when its mapped
behaviour requires it.

  Token                Duration Intended use
  ------------------ ---------- ------------------------------------
  MOTION-INSTANT         100 ms Immediate feedback
  MOTION-FAST            180 ms Small controls and button feedback
  MOTION-NORMAL          280 ms Standard UI transitions
  MOTION-MEDIUM          400 ms Cards and panels
  MOTION-SLOW            600 ms Section transitions
  MOTION-CINEMATIC       900 ms Hero entrance only
  MOTION-AMBIENT        8--18 s Slow decorative liquid movement

### 7.1 Easing rules

Use a consistent easing vocabulary:

-   **Enter:** Decelerating ease-out.
-   **Exit:** Shorter, controlled ease-in.
-   **Standard:** Smooth ease-in-out.
-   **Spring:** Only for small interactions where it improves feedback;
    no exaggerated bounce.
-   **Ambient:** Smooth periodic movement without visible snapping at
    loop boundaries.

Do not scatter arbitrary cubic-bezier values throughout the application.
Centralize easing definitions.

### 7.2 Required animation definition

Every non-trivial animation must document:

1.  Animation ID.
2.  Trigger.
3.  Initial state.
4.  Final state.
5.  Duration token.
6.  Easing.
7.  Translation/displacement.
8.  Rotation.
9.  Opacity.
10. Scale.
11. Layer/depth behaviour.
12. Interrupt/cancel behaviour.
13. Reduced-motion alternative.
14. Mobile or low-performance alternative.

------------------------------------------------------------------------

## 8. Interaction Physics

### 8.1 Pointer interaction

Desktop pointer effects must be subtle and bounded:

-   Maximum rotation and displacement are centrally configured.
-   Pointer influence is smoothed.
-   Objects return to their resting state after pointer exit.
-   No object follows the cursor aggressively.
-   Interactive controls retain normal click and focus behaviour.

### 8.2 Touch interaction

-   Do not imitate mouse hover on touch devices.
-   Do not hijack page scrolling.
-   Use touch interaction only when it has a clear purpose.
-   Provide a non-gesture alternative for every important action.
-   Disable decorative pointer physics on mobile.

### 8.3 Focus and active states

Keyboard focus, selected state, pressed state, disabled state and
loading state must remain visually distinguishable. 3D effects must not
replace standard interaction feedback.

------------------------------------------------------------------------

## 9. Scroll and Page Transitions

### 9.1 Scroll reveals

-   Reveal content progressively as it enters view.
-   Use subtle opacity and small displacement changes.
-   Allow the user to scroll normally.
-   Avoid forced scroll, scroll hijacking and unnecessary pinned
    sections.
-   Do not delay access to key actions.
-   Do not run expensive 3D animation solely because a long page is
    scrolling.

### 9.2 Page transitions

Transitions may coordinate the old and new page visually, but must not
interfere with routing or browser behaviour.

Required rules:

-   Browser back and forward must work.
-   Route changes must not wait indefinitely for animation.
-   Interrupted transitions must settle into a valid page state.
-   Focus must move appropriately after navigation.
-   Reduced-motion users receive an immediate or simplified transition.

------------------------------------------------------------------------

## 10. Workflow Motion and Backend Synchronization

This section is mandatory. Workflow animations are representations of
real application state, not decorative storytelling.

### 10.1 State-to-animation mapping

  -----------------------------------------------------------------------
  Workflow event/state                Permitted visual feedback
  ----------------------------------- -----------------------------------
  File selection                      Selected file card enters

  Upload in progress                  Progress reflects actual upload
                                      progress

  Upload succeeded                    Success feedback only after
                                      confirmed success

  Validation in progress              Processing indicator

  Validation succeeded                Success state after actual
                                      validation

  Validation failed                   Clear error state

  Print settings changed              Quote updates after the application
                                      recalculates it

  Order submission in progress        Submission feedback

  Order successfully created          Confirmation only after backend
                                      confirmation

  Print queued                        Queue state from actual system
                                      state

  Print job accepted                  Distinct accepted/queued state; not
                                      a claim that paper printed

  Printing in progress                Only show when supported by the
                                      actual print-state source

  Printing completed                  Only show when the system's defined
                                      completion criteria are satisfied

  Print failed/uncertain              Truthful failure or uncertain
                                      state; never a success animation

  Physical collection confirmed       Separate collection state after
                                      confirmation
  -----------------------------------------------------------------------

### 10.2 Non-negotiable truthfulness rules

-   Animation completion is never evidence of backend success.
-   A QZ Tray acceptance/dispatch response is not proof that physical
    paper successfully printed.
-   Printing completion and physical collection are separate states.
-   Partial, uncertain or failed print outcomes must not be visually
    represented as successful.
-   Do not create new backend states or business rules in this document.
-   Use the exact state definitions and transitions from Architecture
    MD.

### 10.3 Loading and error behaviour

-   Loading indicators must have a clear start and stop condition.
-   Errors must remain visible long enough to understand.
-   Retry feedback must not imply that the retry succeeded.
-   Avoid infinite decorative spinners when the operation has failed or
    timed out.
-   The interface must remain usable if an animation is interrupted.

------------------------------------------------------------------------

## 11. Sound and Haptic Feedback

Sound and haptics are optional enhancements, not required dependencies.

### 11.1 Sound

-   Disabled by default.
-   Never autoplay background audio.
-   No sound required for core actions.
-   If enabled by a future approved requirement, use short, subtle
    feedback only.
-   Respect browser audio permissions and user settings.

### 11.2 Haptics

-   Use only where browser/device support exists and the interaction
    genuinely benefits.
-   Keep feedback subtle and infrequent.
-   Never vibrate for every minor interaction.
-   Haptics must not be required to understand an application state.

This section does not authorize new settings or controls. Any
user-facing sound/haptic control must first be approved in the product
and UI/UX specifications.

------------------------------------------------------------------------

## 12. Responsive and Adaptive Rendering

Use capability-based quality selection rather than relying only on
viewport width.

### 12.1 Quality profiles

  -------------------------------------------------------------------------
  Capability        High              Balanced          Minimal
  ----------------- ----------------- ----------------- -------------------
  Geometry          Higher detail     Reduced detail    Simplified geometry

  Refraction        Full supported    Reduced quality   Static/simplified
                    effect                              

  Particles         Limited           Very limited      Disabled

  Shadows           Selective         Simplified        Disabled where
                                                        needed

  Camera movement   Subtle            Reduced           Disabled

  Post-processing   Selective         Reduced           Disabled

  Ambient animation Full              Reduced           Static or very slow

  Fallback          Available         Available         Preferred when
                                                        necessary
  -------------------------------------------------------------------------

### 12.2 Profile selection

Consider:

-   WebGL availability.
-   GPU and rendering capability where detectable.
-   Frame-time measurements.
-   Memory pressure and context loss.
-   Viewport and pixel ratio.
-   Battery-conscious behaviour.
-   Reduced-motion preference.

Do not assume all mobile devices are weak or all desktop devices are
powerful. Allow quality to degrade gracefully when measured performance
requires it.

------------------------------------------------------------------------

## 13. Performance, Loading and Resource Lifecycle

### 13.1 Performance targets

These are targets to measure, not guarantees:

  Metric                     Target
  -------------------------- ----------------------------------------------
  Desktop decorative scene   Aim for 60 FPS
  Mobile decorative scene    Adaptive 30--60 FPS
  Core UI responsiveness     Must remain usable independently of 3D
  Initial load               Defer non-essential 3D assets
  Background tabs            Pause or greatly reduce decorative rendering
  Low-end devices            Minimal profile or static fallback
  Scroll                     No long blocking animation tasks

### 13.2 Required optimizations

-   Lazy-load 3D scenes and non-critical assets.
-   Reuse geometries, materials and textures.
-   Use instancing for repeated objects where appropriate.
-   Limit transparent layers and draw calls.
-   Limit device pixel ratio for expensive scenes.
-   Avoid unnecessary continuous rendering.
-   Pause decorative rendering when the page is hidden or the scene is
    not needed.
-   Dispose unused geometries, materials, textures and render targets.
-   Avoid repeated shader compilation.
-   Compress and optimize 3D assets.
-   Profile CPU, GPU and memory separately.

### 13.3 Loading strategy

-   Core page structure and primary actions must render without waiting
    for the 3D engine.
-   Load the hero scene after essential content is available.
-   Use a lightweight placeholder or static composition while the scene
    loads.
-   Avoid layout shifts when the 3D scene appears.
-   A failed or delayed scene must not block the customer workflow.

### 13.4 Failure recovery

Handle at least:

-   WebGL unavailable.
-   WebGL context lost.
-   Shader compilation failure.
-   3D asset load failure.
-   Low frame rate.
-   Memory/resource pressure.
-   Scene initialization timeout.

On failure, disable or simplify the decorative scene and preserve the
DOM interface. Do not repeatedly crash/reinitialize the scene in a loop.

------------------------------------------------------------------------

## 14. Accessibility and Reduced Motion

Mandatory requirements:

-   Respect `prefers-reduced-motion`.
-   Provide static or substantially reduced decorative scenes.
-   Keep keyboard navigation and focus indicators intact.
-   Maintain readable contrast over moving backgrounds.
-   Do not communicate essential status only through colour or motion.
-   Do not use flashing or strobing effects.
-   Do not animate essential text continuously.
-   Do not force parallax or camera movement.
-   Preserve all workflow functionality without animation.
-   Provide semantic status text for upload, validation, printing and
    collection states.

Reduced-motion mode must not hide information or remove necessary
feedback.

------------------------------------------------------------------------

## 15. Animation State Lifecycle and Coordination

Use a shared motion configuration and predictable lifecycle.

Each animation may use these lifecycle states:

-   Idle.
-   Entering.
-   Active.
-   Paused.
-   Exiting.
-   Completed.
-   Cancelled.
-   Failed.

Rules:

-   New interactions must interrupt or supersede obsolete decorative
    animations safely.
-   Do not allow two transitions to fight over the same transform.
-   Avoid multiple libraries controlling the same element
    simultaneously.
-   Clean up event listeners, animation frames, timelines and GPU
    resources.
-   Route changes must cancel or settle page-specific animations.
-   Backend state changes must remain authoritative over workflow
    visuals.

------------------------------------------------------------------------

## 16. Implementation Boundaries

This document does **not** authorize:

-   New product features or routes.
-   New payment methods or payment screens.
-   New printer selection or printer identity controls.
-   New user roles or permissions.
-   New business states or backend transitions.
-   Changes to document retention or deletion rules.
-   Changes to print completion or collection rules.
-   Changes to page layout, typography, brand colours or component
    inventory.
-   Replacing the current application stack.
-   Adding dependencies without checking project compatibility.
-   Adding audio, haptic settings or other new user-facing controls
    without approval.

Architecture MD and UI/UX MD remain authoritative for those matters.

------------------------------------------------------------------------

## 17. Testing and Acceptance Criteria

The animation system is not complete until it passes functional, visual,
accessibility and performance checks.

### 17.1 Visual acceptance

-   Designated hero scene uses actual 3D geometry.
-   Refraction is visibly distinguishable from ordinary transparency.
-   Glass communicates curvature and thickness.
-   Reflections respond coherently to scene lighting and object
    orientation.
-   Liquid deformation is smooth and controlled.
-   No visible shader flicker, severe banding or unstable geometry.
-   Highlights do not obscure text or controls.
-   Effects remain consistent with UI/UX MD.

### 17.2 Functional acceptance

-   Navigation works during transitions.
-   Browser back/forward works.
-   Forms remain stable during animation.
-   Upload and validation states match actual operation results.
-   Quote changes match actual recalculation.
-   Order confirmation waits for backend confirmation.
-   Print accepted, printing, completed, failed and uncertain states are
    not conflated.
-   Physical collection remains separate.
-   Core customer workflow works with WebGL disabled.
-   Admin actions remain functional if decorative rendering fails.

### 17.3 Accessibility acceptance

-   Reduced-motion preference is respected.
-   Keyboard focus remains visible.
-   Screen-reader status text is available for important workflow
    changes.
-   Contrast remains sufficient over animated scenes.
-   No essential meaning depends only on animation.

### 17.4 Device acceptance

Test on representative environments:

-   Desktop Chrome.
-   Desktop Edge.
-   Android Chrome on a capable device.
-   Android Chrome on a mid-range device.
-   Android Chrome on a low-end device.
-   WebGL unavailable or disabled.
-   Reduced-motion enabled.

Record device, browser, quality profile, measured frame rate, major
defects and fallback behaviour. Do not claim performance targets passed
without measurements.

### 17.5 Release gate

Do not mark the animation implementation complete until:

1.  Core product workflows pass independently of 3D.
2.  No critical visual or functional defects remain.
3.  Performance has been measured on representative devices.
4.  Reduced-motion behaviour works.
5.  WebGL failure fallback works.
6.  Workflow visuals match actual backend states.
7.  UI/UX and Architecture MD constraints are respected.

------------------------------------------------------------------------

## 18. Architecture Phase Integration Checklist

Whenever an Architecture MD phase implements a component with motion,
Google AI Studio must:

1.  Identify the page/component and its approved design in UI/UX MD.
2.  Identify the relevant animation section(s) in this document.
3.  Check whether the component is decorative, interactive or
    workflow-state-driven.
4.  Reuse an existing material, motion token, interaction pattern or
    state mapping.
5.  Implement only the required effect for that phase.
6.  Keep business state and 3D scene state separate.
7.  Verify reduced-motion and fallback behaviour.
8.  Test the component without WebGL.
9.  Report the exact section IDs used.
10. Report any missing specification or conflict instead of inventing a
    new one.

### Required phase report format

For a phase that implements animation, report:

-   **Animation MD reference:** section IDs.
-   **Existing patterns reused:** IDs/names.
-   **New animation behaviour:** only if explicitly approved.
-   **Fallback:** behaviour without WebGL or with reduced motion.
-   **Workflow synchronization:** relevant authoritative backend state.
-   **Verification:** tests actually performed.
-   **Unresolved conflicts:** exact issue, or "None".

Do not reproduce this entire document in phase reports.

------------------------------------------------------------------------

## 19. Final Locked Contract

The approved animation direction for AC Scan2Print is:

**Real-Time 3D Refractive Liquid Glass**, implemented with actual 3D
geometry, custom shader-based material effects, environment reflections,
controlled lighting, restrained liquid deformation, spatial interaction
and adaptive rendering.

The homepage hero is the primary 3D showcase. Other pages use only the
mapped level of motion. Functional workflows remain clear, truthful,
accessible and usable without WebGL.

**This document is the sole animation reference.** Architecture MD
phases must consult and reuse it wherever animation is required. Google
AI Studio must not create an alternative animation language, duplicate
specification or arbitrary effects.

**End of document.**

------------------------------------------------------------------------

## 20. Spatial Liquid Glass Control System

**Section ID:** SGC-01  
**Purpose:** Define the animation and material behaviour for the Spatial Liquid Glass controls and icon surfaces specified in the UI/UX MD v1.2.

This section is an extension of the existing Liquid Glass Material System. It does not create new product functionality, navigation, controls, layouts or routes. The UI/UX MD defines which dock, tile or panel exists and its visual design. This section defines how those already-approved components move and respond.

### 20.1 Component families

Use only when the corresponding component is present in the UI/UX MD:

| Component ID | Component family | Animation responsibility |
|---|---|---|
| SGC-DOCK | Spatial Glass Dock | Dock entrance, resting state, item interaction and approved expansion |
| SGC-TILE | Individual Glass Tile | Hover, focus, press, selected and disabled feedback |
| SGC-PANEL | Large Glass Control Panel | Entrance, exit, expansion and collapse |
| SGC-GROUP | Grouped Glass Controls | Coordinated stagger and shared surface response |
| SGC-FLOAT | Floating Glass Control | Small spatial response and return-to-rest |
| SGC-ICON | SVG icon inside a glass surface | Crisp icon-state transition without distorting the SVG |

Do not assume every component family must appear on every page. The UI/UX MD and Architecture MD determine placement and functionality.

### 20.2 Shared material behaviour

All spatial controls must reuse the shared material presets from Section 3. Do not create a unique shader or independent lighting rig for every tile.

- Glass surfaces may show controlled background refraction, Fresnel edge response, environment reflections and specular highlights.
- Refraction must be bounded to the surface and must not make nearby labels or controls difficult to read.
- The surface may show subtle cyan or blue edge illumination according to the UI/UX colour tokens.
- Warm reflection is an occasional environmental accent, not a permanent orange glow on every control.
- Glass thickness and curved edges should remain perceptible at normal viewing size.
- Avoid excessive chromatic aberration, bloom, rainbow edges, strong blur and stacked transparency.
- The same material must render consistently across dock, tile and panel variants, with centrally controlled parameter differences.

### 20.3 Shared spatial response

A spatial control may respond to interaction through a coordinated combination of:

- Small translation along the Z axis.
- Very small scale adjustment.
- Subtle surface-light intensity change.
- Controlled edge-reflection change.
- Optional low-amplitude tilt on pointer-capable devices.

Do not animate all properties at maximum intensity simultaneously. The response should feel like a solid object with a glass surface, not a soft toy or floating sticker.

### 20.4 Dock states — SGC-DOCK

The dock may use the following animation states only where the UI/UX design includes the corresponding state:

| State | Behaviour |
|---|---|
| Initial | Dock appears in its approved resting position |
| Entering | Short opacity and spatial settle transition |
| Resting | Stable surface with restrained ambient light |
| Item hover | Only the hovered item responds; neighbouring items remain stable |
| Item focus | Clear keyboard-focus treatment; no pointer requirement |
| Item pressed | Short depth compression and release |
| Expanded | Dock transitions to the approved expanded layout |
| Collapsed | Dock returns to its approved compact layout |
| Exiting | Dock leaves without delaying navigation or action |

Rules:

- Do not create macOS-style magnification unless the UI/UX MD explicitly specifies it.
- Do not make neighbouring icons jump or resize unpredictably.
- Dock expansion must not cover essential content or trap keyboard focus.
- If expansion is not defined as a product interaction, do not invent it.
- Dock controls must remain ordinary accessible DOM controls; the 3D layer is decorative/presentational.

### 20.5 Individual glass tile states — SGC-TILE

| State | Motion/material response |
|---|---|
| Idle | Stable tile; low-intensity resting reflection |
| Hover | Subtle highlight and bounded depth response |
| Focus-visible | Persistent, high-contrast focus indicator |
| Pressed | Brief inward compression, then controlled release |
| Selected/active | Approved accent tint or edge illumination |
| Disabled | Reduced emphasis; no hover lift or press response |
| Loading | Use the component's defined loading indicator; do not spin the whole tile |
| Error/success | Use the actual application state and approved status treatment |

The icon SVG itself should remain crisp and stable. Do not bend, wobble, distort or refract the icon paths. Material distortion belongs to the glass surface, not to the functional glyph.

### 20.6 Large glass panel states — SGC-PANEL

Approved panel transitions:

- Enter: controlled opacity and small spatial settle.
- Expand: animate the panel surface and its content container as one coordinated composition.
- Collapse: reverse the same composition without content jumping.
- Exit: short, predictable transition; never delay the underlying action.
- State change: change only the relevant surface tint, edge light or status indicator.

Do not use dramatic elastic stretching. Panel geometry must not visibly deform in a way that changes text layout or makes controls move under the user's pointer.

### 20.7 Grouped controls — SGC-GROUP

- Use a shared parent transition for the group.
- Child controls may use a short, subtle stagger on first entrance only.
- Do not replay the stagger on every render or minor state update.
- Keep spacing and alignment stable during hover and press.
- A child interaction must not trigger unrelated sibling animations.
- Avoid simultaneous large-scale movement across the whole group.

------------------------------------------------------------------------

## 21. Spatial Control Motion Tokens and Interaction Physics

**Section ID:** SGC-MOTION-01

The existing motion tokens in Section 7 remain authoritative. The following are semantic mappings to those tokens, not a second timing system.

| Interaction | Token | Motion character |
|---|---|---|
| Icon/tile press | MOTION-FAST | Quick, restrained compression and release |
| Hover highlight | MOTION-FAST | Subtle surface-light response |
| Focus appearance | MOTION-FAST | Clear, non-distracting reveal |
| Tile selected state | MOTION-NORMAL | Controlled tint/edge transition |
| Panel enter/exit | MOTION-MEDIUM | Smooth spatial settle |
| Dock entrance | MOTION-MEDIUM | One-time, composed entrance |
| Approved panel expansion | MOTION-MEDIUM | Coordinated size and content transition |
| Ambient surface reflection | MOTION-AMBIENT | Slow, low-contrast movement |

### 21.1 Press response

- Use a small scale/depth change; do not squash the tile.
- Press feedback must begin immediately.
- Release must return to the resting state smoothly.
- A click/tap must not be delayed until the animation finishes.
- Repeated taps must not queue multiple stale animations.
- The action must execute through the normal application event handler.

### 21.2 Hover response

- Hover applies only to devices with a fine pointer and hover capability.
- Do not apply hover lift to touch devices.
- Hover must not cause layout shift.
- The response must settle when the pointer leaves.
- Do not make the glass surface chase the pointer.

### 21.3 Focus response

- Keyboard focus must be visible without requiring hover.
- Focus indication must meet the application's accessibility contrast requirements.
- Focus must not depend only on glow, colour or movement.
- The decorative shader must not cover or intercept focusable DOM controls.

### 21.4 Interruptions and rapid input

- New input supersedes the obsolete visual transition.
- The control must settle into the latest real state.
- No queued bounce, delayed click or repeated expansion is allowed.
- If an animation is interrupted, the control must not remain visually stuck between states.

------------------------------------------------------------------------

## 22. SVG Icon Motion Contract

**Section ID:** SGC-ICON-01

The UI/UX MD defines the icon library, visual style, size, stroke, placement and container. This section governs motion only.

### 22.1 Icon rendering

- Functional icons remain SVG/DOM-based vector artwork.
- Use the approved icon source and custom SVG conventions from the UI/UX MD.
- Preserve the same icon geometry, stroke weight and optical alignment across states.
- Do not convert functional icons into raster images or 3D meshes.
- Do not apply shader refraction directly to SVG strokes.
- Do not add emoji, arbitrary icon packs or decorative glyph substitutions.

### 22.2 Allowed icon transitions

- Subtle opacity or colour transition when the actual state changes.
- Small scale response during press, using the shared motion tokens.
- Approved active-state accent transition.
- Status icon transition only after the corresponding application state is confirmed.

### 22.3 Prohibited icon behaviour

- Continuous spinning for decoration.
- Random floating or bobbing.
- Elastic bouncing on every click.
- Wobbling or morphing the icon path without a defined semantic reason.
- Excessive glow, particle bursts or chromatic distortion.
- Replacing a recognizable icon with an unrelated animated symbol.

### 22.4 Accessibility

- Interactive icon-only controls must retain accessible names from the application implementation.
- Decorative SVGs must be hidden from assistive technology when appropriate.
- Focus indication belongs to the control, not only the SVG.
- Status changes must also be exposed as semantic text/status information.

------------------------------------------------------------------------

## 23. Layering, Refraction and DOM Composition

**Section ID:** SGC-COMPOSE-01

Spatial glass surfaces often sit over live interface content. Their implementation must avoid visual and technical conflicts.

### 23.1 Layer order

Maintain a deliberate, documented layer order for:

1. Page background/environment.
2. Decorative 3D scene.
3. Glass surface/refraction layer.
4. Functional DOM content.
5. Focus indicators, menus and critical overlays.

The exact stacking order must follow the UI/UX layout and actual interaction needs. Do not place a canvas above controls in a way that intercepts pointer, touch or keyboard interaction.

### 23.2 Refraction source

- Use the supported screen-space/background capture technique defined by the rendering implementation.
- Avoid capturing and re-rendering the entire page continuously when a smaller region or cached source is sufficient.
- Do not create recursive capture loops.
- Do not sample sensitive document contents into decorative shader buffers unnecessarily.
- Never let a visual capture become a source of application data or business state.

### 23.3 Text and content protection

- Keep labels and values crisp in the DOM.
- Do not refract text through a glass layer placed above it.
- Avoid strong distortion behind small text.
- Keep focus rings and validation messages visually clear.
- Glass surfaces must not reduce contrast below accessibility requirements.

### 23.4 Pointer and event handling

- Decorative canvases should not intercept events intended for DOM controls.
- Interactive controls remain semantic HTML elements.
- Use explicit pointer-event rules and test hit targets.
- Touch scrolling must remain native unless an approved interaction explicitly requires otherwise.

------------------------------------------------------------------------

## 24. Spatial Rendering Performance and Fallback Rules

**Section ID:** SGC-PERF-01

The existing performance and adaptive-rendering requirements in Sections 12 and 13 remain authoritative. This section adds specific safeguards for docks, tiles and panels.

### 24.1 Shared rendering

- Prefer one shared renderer/context for related spatial controls where technically appropriate.
- Reuse material instances and shader programs.
- Do not create a separate WebGL renderer for each icon or tile.
- Do not create a separate animation loop per control.
- Use DOM/CSS transitions for simple icon feedback; reserve WebGL for effects that genuinely require spatial refraction or 3D geometry.

### 24.2 Quality reduction order

When performance degrades, reduce visual cost in this order:

1. Disable chromatic aberration and optional caustic detail.
2. Reduce render resolution/device pixel ratio.
3. Reduce reflection and refraction update frequency or quality.
4. Reduce geometry detail and decorative particles.
5. Pause ambient motion when not visible.
6. Switch spatial controls to the approved static/frosted fallback.

Core controls, labels and workflows must remain functional throughout.

### 24.3 Fallback appearance

When WebGL is unavailable, fails, or is disabled:

- Preserve the UI/UX-defined shape, spacing, hierarchy and icon placement.
- Use a lightweight static translucent/frosted surface treatment.
- Retain readable borders, subtle static highlights and sufficient contrast.
- Remove live refraction, parallax and continuous deformation.
- Keep all controls and application behaviour intact.
- Do not replace the fallback with a different visual design system.

### 24.4 Reduced-motion mode

When reduced motion is requested:

- Stop continuous liquid deformation and pointer parallax.
- Use immediate or short opacity/state transitions where needed.
- Keep the glass surface static.
- Preserve clear focus, pressed, selected, loading and status feedback.
- Do not hide any state or control.

------------------------------------------------------------------------

## 25. Spatial Glass Verification and Acceptance

**Section ID:** SGC-QA-01

A spatial glass component is accepted only when all relevant checks pass.

### 25.1 Visual checks

- The panel/tile/dock matches the UI/UX MD v1.2 composition.
- Refraction is visible where live refraction is specified and does not merely look like blur.
- Reflections and edge highlights are controlled and consistent.
- SVG icons remain crisp and optically aligned.
- No random gradients, excessive glow, inconsistent corner treatment or generic icon styling appears.
- No content is obscured by distortion, reflections or overlays.
- Glass material is consistent across related components.

### 25.2 Interaction checks

- Hover works only on appropriate pointer devices.
- Touch works without hover dependencies.
- Keyboard focus is visible.
- Press feedback is immediate and does not delay the action.
- Rapid repeated input does not create stuck or queued animations.
- Dock/panel expansion occurs only if specified by UI/UX and product behaviour.
- Navigation and browser controls remain usable during transitions.

### 25.3 Performance and fallback checks

- No independent WebGL renderer is created for every icon.
- Shared resources are disposed correctly.
- Canvas does not block DOM controls.
- Performance is measured on representative desktop and Android devices.
- WebGL failure produces the approved static fallback.
- Reduced-motion mode stops decorative continuous motion.
- Core product workflow remains usable without WebGL.

### 25.4 Required implementation report

For every phase that implements a spatial glass component, report:

- Component ID(s): SGC-DOCK, SGC-TILE, SGC-PANEL, SGC-GROUP, SGC-FLOAT or SGC-ICON.
- Animation MD references: relevant section IDs.
- UI/UX reference: exact corresponding component/section.
- Shared materials and motion tokens reused.
- WebGL renderer/context reuse approach.
- DOM layering and pointer-event verification.
- Reduced-motion and fallback behaviour.
- Devices and measured performance.
- Unresolved specification gaps, or “None”.

Do not claim visual fidelity or performance is 9.9/10 without actual implementation review and device testing.

------------------------------------------------------------------------

## 26. Updated Architecture Phase Integration Contract

The mandatory integration rules in Sections 0 and 18 apply to all additions in v1.1.

When an Architecture MD phase includes spatial docks, glass tiles, grouped controls, floating controls or glass panels, Google AI Studio must:

1. Read the relevant UI/UX MD v1.2 component definition.
2. Read this document's Sections 20–25 as applicable.
3. Reuse the existing material presets in Section 3 and motion tokens in Section 7.
4. Use the component IDs and behaviour defined here.
5. Keep functional SVG icons crisp and separate from the refractive material.
6. Reuse the renderer and resources; do not create a WebGL scene per icon.
7. Keep all functional controls in accessible DOM.
8. Preserve the approved static fallback and reduced-motion behaviour.
9. Implement only the component and behaviour required by the current Architecture phase.
10. Report references and verification using the format in Section 25.4.

### Mandatory no-invention rule

If UI/UX MD v1.2 defines a component's appearance but not a required interaction, do not invent a new user-facing interaction such as dock expansion, drag-to-rearrange, magnification, gesture control or panel customization. Use the simplest existing interaction pattern or ask for clarification.

If this Animation MD defines an effect but the Architecture MD does not include the relevant component or workflow, do not add that component or workflow.

------------------------------------------------------------------------

## 27. Version 1.1 Change Log

**Version 1.1 adds:**

- Spatial Liquid Glass Control System.
- Dock, individual tile, grouped control and panel animation states.
- Shared spatial interaction motion mappings.
- SVG icon motion contract.
- Refraction and DOM composition rules.
- Shared WebGL renderer/resource requirements.
- Spatial glass performance and static fallback requirements.
- Dedicated spatial glass visual, interaction and device acceptance criteria.
- Stronger Architecture MD / UI/UX MD v1.2 integration instructions.

**Preserved from v1.0:** All original sections 0–19, including the original creative direction, 3D rendering foundation, material presets, geometry, lighting, page animation map, motion tokens, workflow/backend synchronization, accessibility, performance, testing and phase integration requirements.

**End of Version 1.1 additions.**
