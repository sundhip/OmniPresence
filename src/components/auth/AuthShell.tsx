"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { OmniCard } from "@/components/omnifluid";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--omni-canvas)] text-[var(--omni-text-primary)] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="omni-focus-ring inline-flex items-center gap-2.5 rounded-[12px]">
            <span className="omni-gradient-fusion flex h-9 w-9 items-center justify-center rounded-[11px] font-display text-sm font-extrabold text-white">
              X
            </span>
            <span className="font-display text-base font-bold">omniXperience</span>
          </Link>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="text-xs text-[var(--omni-text-secondary)]">{subtitle}</p>
        </div>
        <OmniCard elevated accent="violet" className="p-6">
          {children}
        </OmniCard>
      </div>
    </div>
  );
}

export function PasswordField({
  label,
  value,
  onChange,
  error,
  placeholder = "Enter password",
  autoComplete = "current-password",
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  error?: string;
  placeholder?: string;
  autoComplete?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-[var(--omni-text-secondary)]">
        {label}
      </label>
      <div
        className={`flex items-center rounded-[14px] border bg-[var(--omni-surface)] pr-2 ${
          error ? "border-[var(--omni-error)]" : "border-[var(--omni-border)] focus-within:border-[var(--omni-accent)]"
        }`}
      >
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="h-11 w-full bg-transparent px-3.5 text-sm text-[var(--omni-text-primary)] placeholder:text-[var(--omni-text-muted)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="omni-focus-ring rounded-[10px] p-2 text-[var(--omni-text-muted)] hover:text-[var(--omni-text-primary)]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="text-xs text-[var(--omni-error)]">{error}</p>}
    </div>
  );
}
