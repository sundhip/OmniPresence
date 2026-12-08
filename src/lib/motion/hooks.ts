"use client";

import { useCallback, useEffect, useState, RefObject } from "react";
import { useReducedMotion } from "motion/react";
import { useOmniAdapt } from "@/context/OmniAdaptContext";
import { OMNI_SPRING, OMNI_TIMING } from "./tokens";

export function useOmniMotionConfig() {
  const prefersReduced = useReducedMotion();
  const { prefs } = useOmniAdapt();

  const isReduced = Boolean(prefersReduced) || prefs.motion === "reduced";
  const isDisabled = prefs.motion === "none";

  const duration = useCallback(
    (key: keyof typeof OMNI_TIMING) => {
      if (isDisabled) return 0;
      if (isReduced) return Math.min(0.1, OMNI_TIMING[key] * 0.4);
      return OMNI_TIMING[key];
    },
    [isDisabled, isReduced]
  );

  const spring = useCallback(
    (key: keyof typeof OMNI_SPRING) => {
      if (isDisabled || isReduced) {
        return { duration: isDisabled ? 0 : 0.1 };
      }
      return OMNI_SPRING[key];
    },
    [isDisabled, isReduced]
  );

  return {
    isReduced,
    isDisabled,
    intensity: prefs.motion,
    duration,
    spring,
  };
}

/** Pauses heavy SVG/Canvas loops when element leaves the viewport. */
export function useOffscreenPause(ref: RefObject<HTMLElement | null>): boolean {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return isVisible;
}

/** Progressive CSS View Transitions API helper with instant fallback. */
export function useViewTransition() {
  const { isDisabled, isReduced } = useOmniMotionConfig();

  return useCallback(
    (updateFn: () => void) => {
      if (
        isDisabled ||
        isReduced ||
        typeof document === "undefined" ||
        !("startViewTransition" in document)
      ) {
        updateFn();
        return;
      }
      (document as Document & { startViewTransition: (cb: () => void) => void }).startViewTransition(
        updateFn
      );
    },
    [isDisabled, isReduced]
  );
}
