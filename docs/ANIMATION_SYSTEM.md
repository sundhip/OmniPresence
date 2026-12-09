# ANIMATION_SYSTEM.md — OmniMotion Framework API & Guidelines

> **Framework:** OmniMotion (`src/lib/motion/` + `src/components/omnimotion/`)
> **Primary Engine:** Motion for React (`motion/react`) + GSAP (`gsap`) + SVG + CSS View Transitions
> **Playground:** `/motion-playground`

---

## 1. Timing & Physics Tokens (`src/lib/motion/tokens.ts`)

| Category | Token | Value | Guideline |
| :--- | :--- | :--- | :--- |
| Button feedback | `OMNI_TIMING.button` | `120ms` | `80–150ms` |
| Hover interactions | `OMNI_TIMING.hover` | `180ms` | `150–200ms` |
| Toggles | `OMNI_TIMING.toggle` | `200ms` | `150–250ms` |
| Menus | `OMNI_TIMING.menu` | `220ms` | `180–280ms` |
| Page transitions | `OMNI_TIMING.page` | `320ms` | `250–400ms` |
| Card transformations | `OMNI_TIMING.cardMorph` | `400ms` | `300–500ms` |
| Layout rearrangements | `OMNI_TIMING.layout` | `380ms` | `300–500ms` |
| Complex sequences | `OMNI_TIMING.complex` | `650ms` | `500–800ms` |

---

## 2. The 28 Signature Animation Systems

1. `OmniMorph` — Shared-element `layoutId` card-to-workspace expansion and reversal.
2. `OmniDock` — Fluid `layoutId` pill navigation indicator.
3. `OmniLife` — Abstract intelligence core with state-dependent geometry (`idle`, `thinking`, `retrieving`, `executing_tool`, `syncing`, `complete`).
4. `OmniArrange` — FLIP layout reordering via Motion `layout`.
5. `OmniBloom` — Contextual menu expanding from trigger origin.
6. `OmniFlow` — Spatially coherent page/view transition (`AnimatePresence`).
7. `OmniSnap` — Drag-and-drop snap-to-origin feedback.
8. `OmniRipple` — Pointer-originated interaction ripple.
9. `OmniScan` — GSAP computer-vision segmentation sweep.
10. `OmniAssemble` — Staggered outfit slot composition.
11. `OmniCount` — Spring numerical counter (`useSpring`) for tabular metrics.
12. `OmniReveal` — Progressive viewport-triggered reveal.
13. `OmniStack` — Notification stacking and dismissal.
14. `OmniFocus` — Contextual workspace emphasis/dimming.
15. `OmniGraph` — Progressive SVG knowledge graph path drawing.
16. `OmniSuccess` — Completion checkmark feedback.
17. `OmniUndo` — Reversible action bar.
18. `OmniSync` — Real synchronization state indicator (`idle`, `syncing`, `synced`, `error`).
19. `OmniSkeletonMotion` — Branded Chromatic Fusion shimmer placeholder.
20. `OmniTheme` — Coordinated theme transition wrapper.
21. `OmniChromatic` — Smooth module-specific accent wash.
22. `OmniConnect` — Animated cross-module relationship beam.
23. `OmniWeather` — Dimensional weather state indicator.
24. `OmniVoice` — Voice amplitude waveform bars.
25. `OmniTimelineMotion` — Animated event & task timeline.
26. `OmniExplore` — Visual discovery card grid transition.
27. `OmniCompare` — Interactive before/after comparison split.
28. `OmniPulse` — Contextual proactive intelligence notification.

---

## 3. Performance & Accessibility Rules

- Animate only GPU-composited properties (`transform`, `opacity`) for high-frequency motion.
- Use `useOffscreenPause(ref)` (`IntersectionObserver`) to pause offscreen SVG/Canvas/GSAP loops.
- Respect `prefers-reduced-motion` and OmniAdapt's `full` / `reduced` / `none` intensity via `useOmniMotionConfig()`.
- Never fake progress percentages or delay data availability for animations.
