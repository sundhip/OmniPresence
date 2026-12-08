"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Command, Search } from "lucide-react";

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  onSelect: () => void;
}

export function OmniCommandPalette({
  items,
  open,
  onOpenChange,
}: {
  items: CommandItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-label="Command palette"
          className="fixed left-1/2 top-[16%] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[18px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] shadow-[var(--omni-shadow-elevated)] focus:outline-none"
        >
          <Dialog.Title className="sr-only">Command Palette</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-[var(--omni-border)] px-4 py-3">
            <Search className="h-4 w-4 text-[var(--omni-text-muted)]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search modules, actions, or OP AI commands..."
              className="w-full bg-transparent text-sm text-[var(--omni-text-primary)] placeholder:text-[var(--omni-text-muted)] focus:outline-none"
            />
            <kbd className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--omni-text-muted)]">
              <Command className="h-3 w-3" />K
            </kbd>
          </div>
          <div className="max-h-72 overflow-y-auto p-2">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--omni-text-muted)]">
                No matching commands for &ldquo;{query}&rdquo;.
              </p>
            ) : (
              filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.onSelect();
                    onOpenChange(false);
                  }}
                  className="omni-focus-ring flex w-full items-center justify-between rounded-[12px] px-3.5 py-2.5 text-left text-sm text-[var(--omni-text-primary)] hover:bg-[var(--omni-accent-soft)]"
                >
                  <span>{item.label}</span>
                  <span className="text-xs text-[var(--omni-text-muted)]">
                    {item.group}
                  </span>
                </button>
              ))
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
