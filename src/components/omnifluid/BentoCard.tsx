"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type ModuleAccent = "violet" | "copper" | "teal" | "cobalt" | "neutral";

const ACCENT_DOT: Record<ModuleAccent, string> = {
  violet: "bg-[#7265E8]",
  copper: "bg-[#E99B62]",
  teal: "bg-[#268E82]",
  cobalt: "bg-[#4275D9]",
  neutral: "bg-[var(--omni-text-muted)]",
};

export function OmniBentoGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-[var(--omni-space-gap)] md:grid-cols-6 xl:grid-cols-12",
        className
      )}
    >
      {children}
    </div>
  );
}

export interface OmniCardProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: ModuleAccent;
  elevated?: boolean;
  chromaticSurface?: boolean;
}

export function OmniCard({
  accent = "neutral",
  elevated = false,
  chromaticSurface = false,
  className,
  children,
  ...props
}: OmniCardProps) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[var(--omni-radius-lg)] border border-[var(--omni-border)] p-[var(--omni-space-card)] transition-colors duration-150",
        elevated
          ? "bg-[var(--omni-surface-elevated)] shadow-[var(--omni-shadow-elevated)]"
          : "bg-[var(--omni-surface)] shadow-[var(--omni-shadow-card)]",
        chromaticSurface && "omni-gradient-surface",
        className
      )}
      {...props}
    >
      {accent !== "neutral" && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-6 top-0 h-[3px] w-12 rounded-b-full",
            ACCENT_DOT[accent]
          )}
        />
      )}
      {children}
    </section>
  );
}

export function OmniExpandablePanel({
  title,
  subtitle,
  accent = "violet",
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle?: string;
  accent?: ModuleAccent;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <OmniCard accent={accent} className="p-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="omni-focus-ring flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[var(--omni-surface-subtle)]/50"
      >
        <div>
          <h3 className="font-display text-sm font-semibold text-[var(--omni-text-primary)]">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-[var(--omni-text-muted)]">{subtitle}</p>
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-[var(--omni-text-secondary)] transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      {open && (
        <div className="border-t border-[var(--omni-border-subtle)] px-5 py-4 text-sm text-[var(--omni-text-secondary)]">
          {children}
        </div>
      )}
    </OmniCard>
  );
}
