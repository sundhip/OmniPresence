"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OmniButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "tonal" | "ghost" | "danger" | "chromatic";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<NonNullable<OmniButtonProps["variant"]>, string> = {
  primary:
    "bg-[var(--omni-accent)] text-[var(--omni-text-on-accent)] hover:bg-[var(--omni-accent-hover)] shadow-[0_2px_10px_rgba(114,101,232,0.28)]",
  secondary:
    "bg-[var(--omni-surface-elevated)] text-[var(--omni-text-primary)] border border-[var(--omni-border-strong)] hover:bg-[var(--omni-surface-subtle)]",
  tonal:
    "bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)] hover:opacity-90",
  ghost:
    "bg-transparent text-[var(--omni-text-secondary)] hover:bg-[var(--omni-surface-subtle)] hover:text-[var(--omni-text-primary)]",
  danger:
    "bg-[var(--omni-error-soft)] text-[var(--omni-error)] border border-[var(--omni-error)]/30 hover:bg-[var(--omni-error)] hover:text-white",
  chromatic:
    "omni-gradient-fusion text-white hover:brightness-110 shadow-[0_4px_16px_rgba(114,101,232,0.3)]",
};

const SIZE_CLASSES: Record<NonNullable<OmniButtonProps["size"]>, string> = {
  sm: "h-9 px-3.5 text-xs rounded-[12px] gap-1.5",
  md: "h-11 px-5 text-sm rounded-[14px] gap-2",
  lg: "h-12 px-6 text-base rounded-[16px] gap-2.5",
};

export function omniButtonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: NonNullable<OmniButtonProps["variant"]>;
  size?: NonNullable<OmniButtonProps["size"]>;
  className?: string;
}) {
  return cn(
    "omni-focus-ring inline-flex items-center justify-center font-medium transition-all duration-150 select-none disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className
  );
}

export const OmniButton = React.forwardRef<HTMLButtonElement, OmniButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      leftIcon,
      rightIcon,
      className,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          "omni-focus-ring inline-flex items-center justify-center font-medium transition-all duration-150 select-none disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon
        )}
        <span>{children}</span>
        {!isLoading && rightIcon}
      </button>
    );
  }
);
OmniButton.displayName = "OmniButton";

export interface OmniIconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: "ghost" | "secondary" | "tonal" | "primary";
  size?: "sm" | "md";
}

export const OmniIconButton = React.forwardRef<
  HTMLButtonElement,
  OmniIconButtonProps
>(({ label, variant = "ghost", size = "md", className, children, type = "button", ...props }, ref) => {
  const sizeCls = size === "sm" ? "h-9 w-9 rounded-[12px]" : "h-11 w-11 rounded-[14px]";
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "omni-focus-ring inline-flex items-center justify-center transition-colors duration-150 active:scale-[0.97] disabled:opacity-50",
        VARIANT_CLASSES[variant],
        sizeCls,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
});
OmniIconButton.displayName = "OmniIconButton";
