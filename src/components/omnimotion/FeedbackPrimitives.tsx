"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useSpring } from "motion/react";
import { Check, RefreshCw, Sparkles, X } from "lucide-react";
import { useOmniMotionConfig } from "@/lib/motion/hooks";
import { OMNI_EASE } from "@/lib/motion/tokens";

/** 11. OmniCount — Numerical transitions for changing metrics */
export function OmniCount({
  value,
  prefix = "",
  suffix = "",
}: {
  value: number;
  prefix?: string;
  suffix?: string;
}) {
  const { isDisabled, isReduced } = useOmniMotionConfig();
  const spring = useSpring(value, { stiffness: 180, damping: 24 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (isDisabled || isReduced) {
      setDisplay(value);
      return;
    }
    spring.set(value);
    const unsub = spring.on("change", (latest) => setDisplay(Math.round(latest)));
    return () => unsub();
  }, [value, spring, isDisabled, isReduced]);

  return (
    <span className="omni-tabular font-display font-bold">
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

/** 13. OmniStack — Notification stacking and dismissal */
export function OmniStack({
  items,
  onDismiss,
}: {
  items: { id: string; title: string; body: string }[];
  onDismiss: (id: string) => void;
}) {
  const { spring } = useOmniMotionConfig();
  return (
    <div className="space-y-2">
      <AnimatePresence initial={false}>
        {items.map((n) => (
          <motion.div
            key={n.id}
            layout
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.95 }}
            transition={spring("snappy")}
            className="flex items-start justify-between gap-3 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-3.5"
          >
            <div>
              <p className="text-xs font-semibold text-[var(--omni-text-primary)]">
                {n.title}
              </p>
              <p className="text-xs text-[var(--omni-text-muted)]">{n.body}</p>
            </div>
            <button
              type="button"
              aria-label={`Dismiss ${n.title}`}
              onClick={() => onDismiss(n.id)}
              className="omni-focus-ring rounded p-1 text-[var(--omni-text-muted)] hover:text-[var(--omni-text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** 16. OmniSuccess — Precise completion feedback */
export function OmniSuccess({ active, label }: { active: boolean; label: string }) {
  const { duration } = useOmniMotionConfig();
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[var(--omni-success)]/40 bg-[var(--omni-success-soft)] px-3 py-1.5 text-xs font-medium text-[var(--omni-success)]">
      <motion.span
        initial={{ scale: 0.6 }}
        animate={{ scale: active ? 1 : 0.6 }}
        transition={{ duration: duration("toggle") }}
      >
        <Check className="h-3.5 w-3.5" />
      </motion.span>
      <span>{label}</span>
    </div>
  );
}

/** 17. OmniUndo — Reversible interaction bar */
export function OmniUndo({
  visible,
  label,
  onUndo,
}: {
  visible: boolean;
  label: string;
  onUndo: () => void;
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: duration("toggle"), ease: OMNI_EASE.glide }}
          className="flex items-center justify-between rounded-[14px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] px-4 py-2.5 text-xs"
        >
          <span className="text-[var(--omni-text-primary)]">{label}</span>
          <button
            type="button"
            onClick={onUndo}
            className="omni-focus-ring rounded-[8px] bg-[var(--omni-accent-soft)] px-2.5 py-1 font-semibold text-[var(--omni-accent-contrast)]"
          >
            Undo
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** 18. OmniSync — Actual synchronization state visualization */
export function OmniSync({
  status,
}: {
  status: "idle" | "syncing" | "synced" | "error";
}) {
  const { isDisabled, isReduced } = useOmniMotionConfig();
  const label = {
    idle: "Sync Idle",
    syncing: "Syncing delta...",
    synced: "All devices synced",
    error: "Sync retry queued",
  }[status];

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3 py-1.5 text-xs text-[var(--omni-text-secondary)]">
      <motion.span
        animate={
          status === "syncing" && !isDisabled && !isReduced
            ? { rotate: 360 }
            : { rotate: 0 }
        }
        transition={
          status === "syncing"
            ? { repeat: Infinity, duration: 1, ease: "linear" }
            : { duration: 0.15 }
        }
      >
        <RefreshCw className="h-3.5 w-3.5 text-[#268E82]" />
      </motion.span>
      <span>{label}</span>
    </div>
  );
}

/** 19. OmniSkeleton — Branded Chromatic Fusion loading placeholder */
export function OmniSkeletonMotion({ className = "h-8 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-[12px] bg-[var(--omni-surface-subtle)] motion-safe:animate-pulse ${className}`}
    />
  );
}

/** 25. OmniTimeline — Animated event & task timeline */
export function OmniTimelineMotion({
  entries,
}: {
  entries: { id: string; time: string; title: string }[];
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <ul className="space-y-2 border-l border-[var(--omni-border-strong)] pl-4">
      {entries.map((e, i) => (
        <motion.li
          key={e.id}
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: duration("hover"), delay: i * 0.05 }}
          className="flex items-center justify-between text-xs"
        >
          <span className="font-medium text-[var(--omni-text-primary)]">{e.title}</span>
          <span className="omni-tabular font-mono text-[var(--omni-text-muted)]">{e.time}</span>
        </motion.li>
      ))}
    </ul>
  );
}

/** 28. OmniPulse — Contextual proactive intelligence notification */
export function OmniPulse({
  visible,
  message,
  onAction,
}: {
  visible: boolean;
  message: string;
  onAction?: () => void;
}) {
  const { spring } = useOmniMotionConfig();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 6 }}
          transition={spring("snappy")}
          className="flex items-center justify-between gap-3 rounded-[15px] border border-[#7265E8]/40 bg-[var(--omni-accent-soft)] px-4 py-3 text-xs"
        >
          <span className="flex items-center gap-2 text-[var(--omni-text-primary)]">
            <Sparkles className="h-3.5 w-3.5 text-[#7265E8]" />
            {message}
          </span>
          {onAction && (
            <button
              type="button"
              onClick={onAction}
              className="omni-focus-ring shrink-0 rounded-[9px] bg-[var(--omni-accent)] px-2.5 py-1 font-medium text-white"
            >
              Review
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
