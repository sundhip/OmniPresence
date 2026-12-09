"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Inbox, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { OmniButton, OmniIconButton } from "./Button";

export function OmniSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-[12px] bg-[var(--omni-surface-subtle)] motion-safe:animate-pulse",
        className
      )}
    />
  );
}

export function OmniStateBanner({
  kind,
  title,
  description,
  actionLabel,
  onAction,
}: {
  kind: "empty" | "error" | "success";
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const cfg = {
    empty: {
      icon: <Inbox className="h-5 w-5 text-[var(--omni-text-muted)]" />,
      border: "border-[var(--omni-border)]",
      bg: "bg-[var(--omni-surface)]",
    },
    error: {
      icon: <AlertCircle className="h-5 w-5 text-[var(--omni-error)]" />,
      border: "border-[var(--omni-error)]/40",
      bg: "bg-[var(--omni-error-soft)]",
    },
    success: {
      icon: <CheckCircle2 className="h-5 w-5 text-[var(--omni-success)]" />,
      border: "border-[var(--omni-success)]/40",
      bg: "bg-[var(--omni-success-soft)]",
    },
  }[kind];

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex flex-col items-start justify-between gap-4 rounded-[16px] border p-5 sm:flex-row sm:items-center",
        cfg.border,
        cfg.bg
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0">{cfg.icon}</div>
        <div>
          <h4 className="font-display text-sm font-semibold text-[var(--omni-text-primary)]">
            {title}
          </h4>
          <p className="mt-0.5 text-xs text-[var(--omni-text-secondary)]">
            {description}
          </p>
        </div>
      </div>
      {actionLabel && onAction && (
        <OmniButton size="sm" variant="secondary" onClick={onAction}>
          {actionLabel}
        </OmniButton>
      )}
    </div>
  );
}

export function OmniProgressBar({
  label,
  value,
  max = 100,
}: {
  label: string;
  value: number;
  max?: number;
}) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--omni-text-secondary)]">{label}</span>
        <span className="omni-tabular font-mono text-[var(--omni-text-primary)]">
          {pct}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--omni-surface-subtle)]"
      >
        <div
          className="omni-gradient-fusion h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function OmniUndoBar({
  message,
  onUndo,
  onDismiss,
}: {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-4 rounded-[15px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] px-4 py-3 shadow-[var(--omni-shadow-elevated)]"
    >
      <span className="text-sm text-[var(--omni-text-primary)]">{message}</span>
      <div className="flex items-center gap-2">
        <OmniButton
          size="sm"
          variant="tonal"
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={onUndo}
        >
          Undo
        </OmniButton>
        <OmniIconButton label="Dismiss" size="sm" onClick={onDismiss}>
          <X className="h-4 w-4" />
        </OmniIconButton>
      </div>
    </div>
  );
}
