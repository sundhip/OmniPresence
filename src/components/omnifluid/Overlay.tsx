"use client";

import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { OmniIconButton } from "./Button";

export function OmniModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-[18px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] p-6 shadow-[var(--omni-shadow-elevated)] focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description className="mt-1 text-xs text-[var(--omni-text-muted)]">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <OmniIconButton label="Close dialog" size="sm">
                <X className="h-4 w-4" />
              </OmniIconButton>
            </Dialog.Close>
          </div>
          <div className="mt-5">{children}</div>
          {footer && (
            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[var(--omni-border-subtle)] pt-4">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function OmniDrawer({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content className="fixed bottom-0 right-0 top-auto z-50 flex max-h-[85vh] w-full flex-col rounded-t-[18px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] p-6 shadow-[var(--omni-shadow-elevated)] focus:outline-none md:bottom-0 md:top-0 md:h-screen md:max-h-none md:max-w-md md:rounded-l-[18px] md:rounded-tr-none">
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--omni-border-subtle)] pb-4">
            <Dialog.Title className="font-display text-base font-bold text-[var(--omni-text-primary)]">
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <OmniIconButton label="Close drawer" size="sm">
                <X className="h-4 w-4" />
              </OmniIconButton>
            </Dialog.Close>
          </div>
          <div className="mt-4 flex-1 min-h-0 overflow-y-auto pr-1">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
