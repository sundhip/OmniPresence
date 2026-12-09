"use client";

import React from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { OmniIconButton } from "./Button";

export interface OmniNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  accent?: "violet" | "copper" | "teal" | "cobalt";
}

export function OmniSidebar({
  items,
  activeId,
  onSelect,
  collapsed = false,
  onToggleCollapse,
}: {
  items: OmniNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        "hidden md:flex flex-col justify-between rounded-[18px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3 transition-all duration-200",
        collapsed ? "w-[74px]" : "w-[240px]"
      )}
    >
      <div className="flex flex-col gap-1.5">
        <div className="mb-3 flex items-center justify-between px-2">
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <span className="omni-gradient-fusion flex h-8 w-8 items-center justify-center rounded-[10px] font-display text-sm font-extrabold text-white">
                X
              </span>
              <span className="font-display text-sm font-bold tracking-tight text-[var(--omni-text-primary)]">
                omniXperience
              </span>
            </div>
          )}
          {onToggleCollapse && (
            <OmniIconButton
              label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              size="sm"
              onClick={onToggleCollapse}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </OmniIconButton>
          )}
        </div>

        <nav className="flex flex-col gap-1">
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "omni-focus-ring flex items-center justify-between rounded-[13px] px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                    : "text-[var(--omni-text-secondary)] hover:bg-[var(--omni-surface-subtle)] hover:text-[var(--omni-text-primary)]"
                )}
              >
                <span className="flex items-center gap-3">
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span>{item.label}</span>}
                </span>
                {!collapsed && item.badge !== undefined && (
                  <span className="omni-tabular rounded-full bg-[var(--omni-surface-elevated)] px-2 py-0.5 text-[11px] text-[var(--omni-text-muted)]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {!collapsed && (
        <div className="rounded-[14px] border border-[var(--omni-border-subtle)] bg-[var(--omni-surface-elevated)] p-3 text-xs text-[var(--omni-text-muted)]">
          OmniFluid · Chromatic Fusion
        </div>
      )}
    </aside>
  );
}

export function OmniMobileDock({
  items,
  activeId,
  onSelect,
}: {
  items: OmniNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  // Show at most 5 primary destinations in the mobile dock for comfortable 44px+ targets
  const dockItems = items.slice(0, 5);
  return (
    <nav
      aria-label="Mobile navigation dock"
      className="flex md:hidden items-center justify-around rounded-[18px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] px-2 py-1.5 shadow-[var(--omni-shadow-elevated)]"
    >
      {dockItems.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onSelect(item.id)}
            className={cn(
              "omni-focus-ring flex min-h-[44px] min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-medium transition-colors",
              active
                ? "bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                : "text-[var(--omni-text-muted)] hover:text-[var(--omni-text-primary)]"
            )}
          >
            {item.icon}
            <span className="truncate max-w-[56px]">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
