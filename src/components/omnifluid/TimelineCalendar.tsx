"use client";

import React, { useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TimelineEntry {
  id: string;
  time: string;
  title: string;
  category: string;
  accent?: "violet" | "teal" | "copper" | "cobalt";
}

const DOT_COLOR = {
  violet: "bg-[#7265E8]",
  teal: "bg-[#268E82]",
  copper: "bg-[#E99B62]",
  cobalt: "bg-[#4275D9]",
};

export function OmniTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="relative space-y-4 border-l border-[var(--omni-border-strong)] pl-5">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden="true"
            className={cn(
              "absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--omni-surface)]",
              DOT_COLOR[entry.accent || "violet"]
            )}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--omni-text-primary)]">
              {entry.title}
            </span>
            <span className="omni-tabular inline-flex items-center gap-1 text-xs text-[var(--omni-text-muted)]">
              <Clock className="h-3 w-3" />
              {entry.time}
            </span>
          </div>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            {entry.category}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function OmniCalendarStrip({
  days,
  initialSelected,
  onSelect,
}: {
  days: { key: string; weekday: string; dateNum: string; hasEvent?: boolean }[];
  initialSelected?: string;
  onSelect?: (key: string) => void;
}) {
  const [selected, setSelected] = useState(initialSelected || days[0]?.key);
  return (
    <div
      role="tablist"
      aria-label="Week calendar strip"
      className="grid grid-cols-7 gap-1.5"
    >
      {days.map((d) => {
        const active = d.key === selected;
        return (
          <button
            key={d.key}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => {
              setSelected(d.key);
              onSelect?.(d.key);
            }}
            className={cn(
              "omni-focus-ring flex flex-col items-center justify-center rounded-[13px] border py-2.5 transition-colors",
              active
                ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                : "border-[var(--omni-border-subtle)] bg-[var(--omni-surface)] text-[var(--omni-text-secondary)] hover:border-[var(--omni-border-strong)]"
            )}
          >
            <span className="text-[10px] uppercase tracking-wider text-[var(--omni-text-muted)]">
              {d.weekday}
            </span>
            <span className="omni-tabular mt-0.5 font-display text-sm font-bold">
              {d.dateNum}
            </span>
            <span
              className={cn(
                "mt-1 h-1 w-1 rounded-full",
                d.hasEvent ? "bg-[#268E82]" : "bg-transparent"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
