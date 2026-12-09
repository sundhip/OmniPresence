"use client";

import React from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useOmniMotionConfig } from "@/lib/motion/hooks";
import { OMNI_EASE } from "@/lib/motion/tokens";

export function OmniMotionProvider({ children }: { children: React.ReactNode }) {
  const { intensity } = useOmniMotionConfig();
  return (
    <MotionConfig
      reducedMotion={intensity === "full" ? "user" : "always"}
    >
      {children}
    </MotionConfig>
  );
}

/** 6. OmniFlow — Spatially coherent page/view transition */
export function OmniFlow({
  routeKey,
  direction = 1,
  children,
}: {
  routeKey: string;
  direction?: 1 | -1;
  children: React.ReactNode;
}) {
  const { duration, isReduced, isDisabled } = useOmniMotionConfig();
  const offset = isReduced || isDisabled ? 0 : 14 * direction;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0, x: offset }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -offset }}
        transition={{ duration: duration("page"), ease: OMNI_EASE.glide }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/** 20. OmniTheme — Coordinated theme surface transition */
export function OmniTheme({
  themeKey,
  children,
  className = "",
}: {
  themeKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <motion.div
      data-theme-key={themeKey}
      animate={{ opacity: 1 }}
      transition={{ duration: duration("toggle"), ease: OMNI_EASE.glide }}
      className={`transition-colors duration-200 ${className}`}
    >
      {children}
    </motion.div>
  );
}

/** 21. OmniChromatic — Smooth module-specific accent wash */
export function OmniChromatic({
  accentHex,
  children,
  className = "",
}: {
  accentHex: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <motion.div
        aria-hidden="true"
        animate={{
          background: `radial-gradient(90% 90% at 0% 0%, ${accentHex}28 0%, transparent 70%)`,
        }}
        transition={{ duration: duration("page"), ease: OMNI_EASE.glide }}
        className="pointer-events-none absolute inset-0"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
