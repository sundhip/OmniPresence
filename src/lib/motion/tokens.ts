/**
 * OmniMotion Timing & Physics Tokens
 * Strictly calibrated to non-blocking, responsive guidelines.
 */

export const OMNI_TIMING = {
  button: 0.12, // 80-150ms
  hover: 0.18, // 150-200ms
  toggle: 0.2, // 150-250ms
  menu: 0.22, // 180-280ms
  page: 0.32, // 250-400ms
  cardMorph: 0.4, // 300-500ms
  layout: 0.38, // 300-500ms
  complex: 0.65, // 500-800ms
} as const;

export const OMNI_EASE = {
  snap: [0.2, 0.9, 0.3, 1] as const,
  glide: [0.22, 1, 0.36, 1] as const,
  bloom: [0.16, 1, 0.3, 1] as const,
} as const;

export const OMNI_SPRING = {
  snappy: { type: "spring" as const, stiffness: 520, damping: 36, mass: 0.8 },
  tactile: { type: "spring" as const, stiffness: 400, damping: 32, mass: 0.9 },
  gentle: { type: "spring" as const, stiffness: 240, damping: 28, mass: 1 },
} as const;
