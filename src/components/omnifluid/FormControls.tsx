"use client";

import React, { useId } from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OmniTextFieldProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  leftSlot?: React.ReactNode;
}

export const OmniTextField = React.forwardRef<
  HTMLInputElement,
  OmniTextFieldProps
>(({ label, hint, error, leftSlot, className, id, ...props }, ref) => {
  const autoId = useId();
  const inputId = id || autoId;
  const descId = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-xs font-medium tracking-wide text-[var(--omni-text-secondary)]"
      >
        {label}
      </label>
      <div
        className={cn(
          "flex items-center gap-2 rounded-[14px] border bg-[var(--omni-surface)] px-3.5 transition-colors",
          error
            ? "border-[var(--omni-error)]"
            : "border-[var(--omni-border)] focus-within:border-[var(--omni-accent)]"
        )}
      >
        {leftSlot && (
          <span className="text-[var(--omni-text-muted)]">{leftSlot}</span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={descId}
          className={cn(
            "h-11 w-full bg-transparent text-sm text-[var(--omni-text-primary)] placeholder:text-[var(--omni-text-muted)] focus:outline-none",
            className
          )}
          {...props}
        />
      </div>
      {error ? (
        <p id={descId} className="text-xs text-[var(--omni-error)]">
          {error}
        </p>
      ) : hint ? (
        <p id={descId} className="text-xs text-[var(--omni-text-muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
OmniTextField.displayName = "OmniTextField";

export interface OmniSelectOption {
  value: string;
  label: string;
}

export function OmniSelect({
  label,
  value,
  onValueChange,
  options,
  placeholder = "Select...",
}: {
  label: string;
  value: string;
  onValueChange: (val: string) => void;
  options: OmniSelectOption[];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <span
        id={id}
        className="text-xs font-medium tracking-wide text-[var(--omni-text-secondary)]"
      >
        {label}
      </span>
      <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
        <SelectPrimitive.Trigger
          aria-labelledby={id}
          className="omni-focus-ring flex h-11 w-full items-center justify-between rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3.5 text-sm text-[var(--omni-text-primary)] hover:border-[var(--omni-border-strong)]"
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon>
            <ChevronDown className="h-4 w-4 text-[var(--omni-text-muted)]" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className="z-50 min-w-[180px] overflow-hidden rounded-[15px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] p-1.5 shadow-[var(--omni-shadow-elevated)]"
          >
            <SelectPrimitive.Viewport>
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value}
                  value={opt.value}
                  className="relative flex cursor-pointer select-none items-center justify-between rounded-[10px] px-3 py-2 text-sm text-[var(--omni-text-primary)] outline-none data-[highlighted]:bg-[var(--omni-accent-soft)] data-[highlighted]:text-[var(--omni-accent-contrast)]"
                >
                  <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <Check className="h-4 w-4 text-[var(--omni-accent)]" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}

export function OmniSwitch({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 rounded-[14px] border border-[var(--omni-border-subtle)] bg-[var(--omni-surface)] px-4 py-3">
      <div className="flex flex-col">
        <label
          htmlFor={id}
          className="cursor-pointer text-sm font-medium text-[var(--omni-text-primary)]"
        >
          {label}
        </label>
        {description && (
          <span className="text-xs text-[var(--omni-text-muted)]">
            {description}
          </span>
        )}
      </div>
      <SwitchPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="omni-focus-ring relative h-7 w-12 shrink-0 cursor-pointer rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] transition-colors data-[state=checked]:border-[var(--omni-accent)] data-[state=checked]:bg-[var(--omni-accent)]"
      >
        <SwitchPrimitive.Thumb className="block h-5 w-5 translate-x-1 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-6" />
      </SwitchPrimitive.Root>
    </div>
  );
}
