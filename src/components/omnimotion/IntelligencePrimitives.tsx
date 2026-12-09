"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { motion } from "motion/react";
import { useOffscreenPause, useOmniMotionConfig } from "@/lib/motion/hooks";

export type OmniLifeState =
  | "idle"
  | "thinking"
  | "retrieving"
  | "executing_tool"
  | "syncing"
  | "complete";

/** 3. OmniLife — Abstract AI intelligence core with state-dependent geometry */
export function OmniLife({
  state = "idle",
  size = 56,
}: {
  state?: OmniLifeState;
  size?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useOffscreenPause(ref);
  const { isDisabled, isReduced } = useOmniMotionConfig();

  const shouldAnimate = visible && !isDisabled && !isReduced && state !== "idle";

  const outerDuration =
    state === "executing_tool" ? 2.2 : state === "thinking" ? 3.5 : 6;
  const innerColor =
    state === "complete"
      ? "#268E82"
      : state === "executing_tool"
      ? "#E99B62"
      : "#E99B62";

  return (
    <div
      ref={ref}
      role="status"
      aria-label={`OmniLife state: ${state}`}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <motion.svg
        viewBox="0 0 64 64"
        fill="none"
        className="h-full w-full"
        animate={shouldAnimate ? { rotate: 360 } : { rotate: 0 }}
        transition={
          shouldAnimate
            ? { repeat: Infinity, duration: outerDuration, ease: "linear" }
            : { duration: 0.2 }
        }
      >
        <rect
          x="6"
          y="6"
          width="52"
          height="52"
          rx={state === "retrieving" ? 14 : 22}
          stroke="#7265E8"
          strokeWidth="2.4"
        />
      </motion.svg>
      <motion.svg
        viewBox="0 0 64 64"
        fill="none"
        className="absolute inset-0 h-full w-full"
        animate={
          shouldAnimate
            ? { scale: [1, 1.07, 1] }
            : { scale: state === "complete" ? 1.04 : 1 }
        }
        transition={
          shouldAnimate
            ? { repeat: Infinity, duration: 1.6, ease: "easeInOut" }
            : { duration: 0.2 }
        }
      >
        <circle
          cx="32"
          cy="32"
          r="17"
          stroke={innerColor}
          strokeWidth="2"
          strokeOpacity="0.9"
        />
      </motion.svg>
    </div>
  );
}

/** 9. OmniScan — Real computer vision detection & segmentation overlay (GSAP) */
export function OmniScan({
  scanning,
  label = "Tops · Merino Knit (0.94)",
}: {
  scanning: boolean;
  label?: string;
}) {
  const beamRef = useRef<HTMLDivElement>(null);
  const { isDisabled, isReduced } = useOmniMotionConfig();

  useEffect(() => {
    const el = beamRef.current;
    if (!el || !scanning || isDisabled || isReduced) return;
    const tween = gsap.fromTo(
      el,
      { y: 0 },
      { y: 96, duration: 1.4, repeat: -1, yoyo: true, ease: "power1.inOut" }
    );
    return () => {
      tween.kill();
    };
  }, [scanning, isDisabled, isReduced]);

  return (
    <div className="relative h-28 overflow-hidden rounded-[15px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-3">
      <div className="flex h-full items-center justify-center rounded-[11px] border border-dashed border-[#268E82]/60">
        <span className="font-mono text-xs text-[var(--omni-text-secondary)]">
          {scanning ? "Segmenting garment..." : label}
        </span>
      </div>
      {scanning && (
        <div
          ref={beamRef}
          className="pointer-events-none absolute inset-x-3 top-2 h-0.5 bg-gradient-to-r from-transparent via-[#268E82] to-transparent"
        />
      )}
    </div>
  );
}

/** 10. OmniAssemble — Outfit composition & garment placement animations */
export function OmniAssemble({
  slots,
  assembled,
}: {
  slots: { role: string; item: string; color: string }[];
  assembled: boolean;
}) {
  const { spring } = useOmniMotionConfig();
  return (
    <div className="grid grid-cols-3 gap-2">
      {slots.map((s, idx) => (
        <motion.div
          key={s.role}
          animate={{
            y: assembled ? 0 : 12,
            opacity: assembled ? 1 : 0.45,
          }}
          transition={{ ...spring("tactile"), delay: idx * 0.06 }}
          className="rounded-[13px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3"
        >
          <span
            className="inline-block h-2.5 w-8 rounded-full"
            style={{ backgroundColor: s.color }}
          />
          <p className="mt-1.5 text-[11px] text-[var(--omni-text-muted)]">
            {s.role}
          </p>
          <p className="truncate text-xs font-semibold text-[var(--omni-text-primary)]">
            {s.item}
          </p>
        </motion.div>
      ))}
    </div>
  );
}

/** 15. OmniGraph — Progressive knowledge graph & relationship visualization */
export function OmniGraph({ active }: { active: boolean }) {
  const { duration } = useOmniMotionConfig();
  return (
    <svg viewBox="0 0 260 110" className="h-28 w-full" aria-label="Knowledge graph">
      <motion.line
        x1="45"
        y1="55"
        x2="130"
        y2="28"
        stroke="#7265E8"
        strokeWidth="2"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: active ? 1 : 0.2 }}
        transition={{ duration: duration("complex") }}
      />
      <motion.line
        x1="130"
        y1="28"
        x2="215"
        y2="72"
        stroke="#268E82"
        strokeWidth="2"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: active ? 1 : 0.2 }}
        transition={{ duration: duration("complex"), delay: 0.1 }}
      />
      <motion.line
        x1="45"
        y1="55"
        x2="215"
        y2="72"
        stroke="#E99B62"
        strokeWidth="1.5"
        strokeDasharray="4 4"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: active ? 1 : 0.2 }}
        transition={{ duration: duration("complex"), delay: 0.2 }}
      />
      <circle cx="45" cy="55" r="10" fill="#7265E8" />
      <circle cx="130" cy="28" r="10" fill="#4275D9" />
      <circle cx="215" cy="72" r="10" fill="#268E82" />
    </svg>
  );
}

/** 22. OmniConnect — Animated cross-module relationship indicator */
export function OmniConnect({
  source,
  target,
  active,
}: {
  source: string;
  target: string;
  active: boolean;
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <div className="flex items-center gap-3 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-4 py-3 text-xs">
      <span className="font-semibold text-[var(--omni-text-primary)]">{source}</span>
      <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-[var(--omni-surface-subtle)]">
        <motion.div
          animate={{ x: active ? ["-40%", "120%"] : "0%" }}
          transition={
            active
              ? { repeat: Infinity, duration: 1.4, ease: "linear" }
              : { duration: duration("toggle") }
          }
          className="h-full w-1/3 rounded-full bg-gradient-to-r from-[#7265E8] to-[#268E82]"
        />
      </div>
      <span className="font-semibold text-[var(--omni-text-primary)]">{target}</span>
    </div>
  );
}

/** 23. OmniWeather — Dimensional weather visualization */
export function OmniWeather({
  condition,
  tempC,
}: {
  condition: "clear" | "rain" | "overcast";
  tempC: number;
}) {
  const { duration } = useOmniMotionConfig();
  const accent =
    condition === "clear" ? "#E99B62" : condition === "rain" ? "#4275D9" : "#C9C4E7";

  return (
    <div className="flex items-center justify-between rounded-[15px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-4">
      <div>
        <p className="text-xs uppercase tracking-wider text-[var(--omni-text-muted)]">
          {condition}
        </p>
        <p className="omni-tabular font-display text-2xl font-bold text-[var(--omni-text-primary)]">
          {tempC}°C
        </p>
      </div>
      <motion.div
        animate={{ scale: condition === "clear" ? [1, 1.06, 1] : 1 }}
        transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
        className="h-10 w-10 rounded-full"
        style={{
          background: `radial-gradient(circle, ${accent} 0%, transparent 72%)`,
          transitionDuration: `${duration("toggle")}s`,
        }}
      />
    </div>
  );
}

/** 24. OmniVoice — Voice amplitude & speech-state visualization */
export function OmniVoice({ speaking }: { speaking: boolean }) {
  const { isDisabled, isReduced } = useOmniMotionConfig();
  const heights = [0.4, 0.9, 0.6, 1, 0.5];
  return (
    <div
      role="status"
      aria-label={speaking ? "Voice active" : "Voice idle"}
      className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] px-3"
    >
      {heights.map((h, i) => (
        <motion.span
          key={i}
          animate={
            speaking && !isDisabled && !isReduced
              ? { scaleY: [0.3, h, 0.3] }
              : { scaleY: 0.25 }
          }
          transition={
            speaking
              ? { repeat: Infinity, duration: 0.7, delay: i * 0.09 }
              : { duration: 0.15 }
          }
          className="h-5 w-1 origin-center rounded-full bg-[#7265E8]"
        />
      ))}
    </div>
  );
}
