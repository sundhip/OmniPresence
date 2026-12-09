"use client";

import React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export interface OmniTabItem {
  value: string;
  label: string;
  badge?: string | number;
  content: React.ReactNode;
}

export function OmniTabs({
  items,
  defaultValue,
  variant = "underline",
}: {
  items: OmniTabItem[];
  defaultValue?: string;
  variant?: "underline" | "segmented";
}) {
  return (
    <TabsPrimitive.Root defaultValue={defaultValue || items[0]?.value}>
      <TabsPrimitive.List
        className={cn(
          "flex flex-wrap items-center gap-1.5",
          variant === "segmented"
            ? "inline-flex rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-1"
            : "border-b border-[var(--omni-border)] pb-2"
        )}
      >
        {items.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            className={cn(
              "omni-focus-ring inline-flex items-center gap-2 rounded-[11px] px-3.5 py-2 text-xs font-medium transition-colors",
              "text-[var(--omni-text-secondary)] hover:text-[var(--omni-text-primary)]",
              variant === "segmented"
                ? "data-[state=active]:bg-[var(--omni-surface)] data-[state=active]:text-[var(--omni-text-primary)] data-[state=active]:shadow-sm"
                : "data-[state=active]:bg-[var(--omni-accent-soft)] data-[state=active]:text-[var(--omni-accent-contrast)]"
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="omni-tabular rounded-full bg-[var(--omni-surface-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--omni-text-muted)]">
                {tab.badge}
              </span>
            )}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {items.map((tab) => (
        <TabsPrimitive.Content
          key={tab.value}
          value={tab.value}
          className="mt-4 focus:outline-none"
        >
          {tab.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
