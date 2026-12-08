"use client";

import React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export interface OmniMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  danger?: boolean;
  onSelect: () => void;
}

export function OmniDropdownMenu({
  trigger,
  items,
  align = "end",
}: {
  trigger: React.ReactNode;
  items: OmniMenuItem[];
  align?: "start" | "center" | "end";
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={6}
          className="z-50 min-w-[200px] rounded-[15px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] p-1.5 shadow-[var(--omni-shadow-elevated)]"
        >
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.id}
              onSelect={item.onSelect}
              className={cn(
                "flex cursor-pointer select-none items-center justify-between gap-3 rounded-[10px] px-3 py-2 text-sm outline-none transition-colors",
                item.danger
                  ? "text-[var(--omni-error)] data-[highlighted]:bg-[var(--omni-error-soft)]"
                  : "text-[var(--omni-text-primary)] data-[highlighted]:bg-[var(--omni-accent-soft)] data-[highlighted]:text-[var(--omni-accent-contrast)]"
              )}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.shortcut && (
                <kbd className="font-mono text-[11px] text-[var(--omni-text-muted)]">
                  {item.shortcut}
                </kbd>
              )}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
