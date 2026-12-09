"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useOmniMotionConfig } from "@/lib/motion/hooks";
import { OMNI_EASE } from "@/lib/motion/tokens";

/** 1. OmniMorph — Shared-element transformation from cards into detailed workspaces */
export interface MorphCardItem {
  id: string;
  title: string;
  subtitle: string;
  accentHex: string;
  badgeShape?: "circle" | "squircle";
  detail: string;
}

export function OmniMorph({ items }: { items: MorphCardItem[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { spring, duration } = useOmniMotionConfig();
  const selected = items.find((i) => i.id === selectedId) || null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {items.map((item) => (
          <motion.button
            key={item.id}
            type="button"
            layoutId={`morph-card-${item.id}`}
            onClick={() => setSelectedId(item.id)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            transition={spring("tactile")}
            className="omni-focus-ring flex flex-col items-start gap-3 rounded-[16px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-4 text-left hover:border-[var(--omni-border-strong)]"
          >
            <motion.span
              layoutId={`morph-badge-${item.id}`}
              className={`h-8 w-8 ${
                item.badgeShape === "circle" ? "rounded-full" : "rounded-[10px]"
              }`}
              style={{ backgroundColor: item.accentHex }}
            />
            <div>
              <p className="font-display text-sm font-bold text-[var(--omni-text-primary)]">
                {item.title}
              </p>
              <p className="text-xs text-[var(--omni-text-muted)]">
                {item.subtitle}
              </p>
            </div>
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {selected && (
          <motion.div
            key={`expanded-${selected.id}`}
            layoutId={`morph-card-${selected.id}`}
            initial={{ opacity: 0.9 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={spring("tactile")}
            className="rounded-[18px] border border-[var(--omni-accent)] bg-[var(--omni-surface-elevated)] p-5 shadow-[var(--omni-shadow-elevated)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <motion.span
                  layoutId={`morph-badge-${selected.id}`}
                  className={`h-9 w-9 ${
                    selected.badgeShape === "circle" ? "rounded-full" : "rounded-[10px]"
                  }`}
                  style={{ backgroundColor: selected.accentHex }}
                />
                <div>
                  <h4 className="font-display text-base font-bold text-[var(--omni-text-primary)]">
                    {selected.title} Workspace
                  </h4>
                  <p className="text-xs text-[var(--omni-text-muted)]">
                    {selected.subtitle}
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={{ duration: duration("button") }}
                onClick={() => setSelectedId(null)}
                className="omni-focus-ring rounded-[10px] border border-[var(--omni-border)] px-3 py-1.5 text-xs text-[var(--omni-text-secondary)] hover:bg-[var(--omni-surface-subtle)]"
              >
                Collapse
              </motion.button>
            </div>
            <p className="mt-3 text-sm text-[var(--omni-text-secondary)]">
              {selected.detail}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** 2. OmniDock — Fluid navigation indicator and contextual label transitions */
export function OmniDock({
  items,
  activeId,
  onSelect,
}: {
  items: { id: string; label: string; icon: React.ReactNode }[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  const { spring } = useOmniMotionConfig();
  return (
    <div
      role="tablist"
      aria-label="OmniDock navigation"
      className="inline-flex flex-wrap items-center gap-1 rounded-[16px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-1.5"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onSelect(item.id)}
            className="omni-focus-ring relative flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-xs font-medium text-[var(--omni-text-secondary)] transition-colors hover:text-[var(--omni-text-primary)]"
          >
            {active && (
              <motion.span
                layoutId="omnidock-pill"
                transition={spring("snappy")}
                className="absolute inset-0 rounded-[12px] bg-[var(--omni-accent-soft)] border border-[var(--omni-accent)]/40"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 4. OmniArrange — Animated layout reordering via Motion layout FLIP */
export function OmniArrange({
  items,
}: {
  items: { id: string; label: string; tag: string }[];
}) {
  const { spring } = useOmniMotionConfig();
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      {items.map((item) => (
        <motion.div
          key={item.id}
          layout
          transition={spring("tactile")}
          className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3.5"
        >
          <p className="text-sm font-semibold text-[var(--omni-text-primary)]">
            {item.label}
          </p>
          <p className="text-xs text-[var(--omni-text-muted)]">{item.tag}</p>
        </motion.div>
      ))}
    </div>
  );
}

/** 5. OmniBloom — Contextual menu expanding from trigger origin */
export function OmniBloom({
  open,
  items,
  onSelect,
}: {
  open: boolean;
  items: { id: string; label: string }[];
  onSelect: (id: string) => void;
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: -4 }}
          transition={{ duration: duration("menu"), ease: OMNI_EASE.bloom }}
          style={{ transformOrigin: "top right" }}
          className="mt-2 w-48 rounded-[14px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] p-1.5 shadow-[var(--omni-shadow-elevated)]"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="omni-focus-ring block w-full rounded-[10px] px-3 py-2 text-left text-xs text-[var(--omni-text-primary)] hover:bg-[var(--omni-accent-soft)]"
            >
              {item.label}
            </button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** 7. OmniSnap — Precise drag-and-drop snap feedback */
export function OmniSnap({ children }: { children: React.ReactNode }) {
  const { spring } = useOmniMotionConfig();
  return (
    <motion.div
      drag
      dragSnapToOrigin
      dragElastic={0.18}
      whileDrag={{ scale: 1.03, cursor: "grabbing" }}
      transition={spring("snappy")}
      className="cursor-grab touch-none"
    >
      {children}
    </motion.div>
  );
}

/** 8. OmniRipple — Refined pointer-originated interaction feedback */
export function OmniRipple({
  children,
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const { duration, isDisabled } = useOmniMotionConfig();

  const trigger = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!isDisabled) {
      const rect = e.currentTarget.getBoundingClientRect();
      const id = Date.now();
      setRipples((prev) => [
        ...prev.slice(-2),
        { id, x: e.clientX - rect.left, y: e.clientY - rect.top },
      ]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 400);
    }
    onClick?.();
  };

  return (
    <motion.button
      type="button"
      onClick={trigger}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: duration("button") }}
      className={`omni-focus-ring relative overflow-hidden ${className}`}
    >
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          initial={{ scale: 0, opacity: 0.35 }}
          animate={{ scale: 4, opacity: 0 }}
          transition={{ duration: 0.38, ease: "easeOut" }}
          style={{ left: r.x - 16, top: r.y - 16 }}
          className="pointer-events-none absolute h-8 w-8 rounded-full bg-white/40"
        />
      ))}
      <span className="relative z-10">{children}</span>
    </motion.button>
  );
}

/** 12. OmniReveal — Progressive content presentation */
export function OmniReveal({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  const { duration, isReduced, isDisabled } = useOmniMotionConfig();
  return (
    <motion.div
      initial={{ opacity: 0, y: isReduced || isDisabled ? 0 : 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: duration("hover"), delay, ease: OMNI_EASE.glide }}
    >
      {children}
    </motion.div>
  );
}

/** 14. OmniFocus — Contextual emphasis & workspace focus */
export function OmniFocus({
  focused,
  children,
}: {
  focused: boolean;
  children: React.ReactNode;
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <motion.div
      animate={{
        scale: focused ? 1.01 : 1,
        opacity: focused ? 1 : 0.72,
      }}
      transition={{ duration: duration("toggle"), ease: OMNI_EASE.glide }}
    >
      {children}
    </motion.div>
  );
}

/** 26. OmniExplore — Visual discovery card transition */
export function OmniExplore({
  items,
}: {
  items: { id: string; title: string; swatch: string }[];
}) {
  const { duration } = useOmniMotionConfig();
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {items.map((item, idx) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          whileHover={{ y: -3 }}
          transition={{ duration: duration("hover"), delay: idx * 0.04 }}
          className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3"
        >
          <div
            className="h-12 w-full rounded-[10px]"
            style={{ backgroundColor: item.swatch }}
          />
          <p className="mt-2 truncate text-xs font-medium text-[var(--omni-text-primary)]">
            {item.title}
          </p>
        </motion.div>
      ))}
    </div>
  );
}

/** 27. OmniCompare — Interactive before/after comparison transition */
export function OmniCompare({
  beforeLabel,
  afterLabel,
  beforeContent,
  afterContent,
}: {
  beforeLabel: string;
  afterLabel: string;
  beforeContent: React.ReactNode;
  afterContent: React.ReactNode;
}) {
  const [split, setSplit] = useState(50);
  return (
    <div className="space-y-2.5">
      <div className="relative h-28 overflow-hidden rounded-[15px] border border-[var(--omni-border)] bg-[var(--omni-surface)]">
        <div className="absolute inset-0 flex items-center justify-end pr-6">
          {afterContent}
        </div>
        <div
          className="absolute inset-y-0 left-0 overflow-hidden border-r-2 border-[var(--omni-accent)] bg-[var(--omni-surface-elevated)]"
          style={{ width: `${split}%` }}
        >
          <div className="flex h-full w-full items-center justify-start pl-6">
            {beforeContent}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-[var(--omni-text-muted)]">
        <span>{beforeLabel}</span>
        <input
          type="range"
          aria-label="Comparison split"
          min={10}
          max={90}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          className="flex-1 accent-[#7265E8]"
        />
        <span>{afterLabel}</span>
      </div>
    </div>
  );
}
