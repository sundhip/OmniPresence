"use client";

import React from "react";
import { Check, Cpu, Sparkles, X } from "lucide-react";
import { OmniButton } from "./Button";

export type AIBackendState = "idle" | "analyzing" | "executing_tool" | "streaming";

export function OmniAIStateIndicator({ state }: { state: AIBackendState }) {
  const label = {
    idle: "OP AI Ready",
    analyzing: "Analyzing context...",
    executing_tool: "Running verified tool...",
    streaming: "Synthesizing response...",
  }[state];

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] px-3 py-1.5 text-xs text-[var(--omni-text-secondary)]"
    >
      <span
        className={`h-2 w-2 rounded-full ${
          state === "idle"
            ? "bg-[#268E82]"
            : "bg-[#7265E8] motion-safe:animate-pulse"
        }`}
      />
      <span>{label}</span>
    </div>
  );
}

export function OmniAIConversationBubble({
  role,
  content,
  modelLabel,
}: {
  role: "user" | "assistant";
  content: string;
  modelLabel?: string;
}) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-[16px] px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-[var(--omni-accent)] text-white"
            : "border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] text-[var(--omni-text-primary)]"
        }`}
      >
        {!isUser && (
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[var(--omni-accent-contrast)]">
            <Sparkles className="h-3 w-3" />
            <span>OP AI {modelLabel ? `· ${modelLabel}` : ""}</span>
          </div>
        )}
        <p>{content}</p>
      </div>
    </div>
  );
}

export function OmniToolExecutionCard({
  toolName,
  summary,
  status,
  onApprove,
  onReject,
}: {
  toolName: string;
  summary: string;
  status: "pending_confirmation" | "executed" | "rejected";
  onApprove?: () => void;
  onReject?: () => void;
}) {
  return (
    <div className="rounded-[15px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-accent-contrast)]">
          <Cpu className="h-4 w-4" />
          <span className="font-mono">{toolName}</span>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--omni-surface-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--omni-text-secondary)]">
          {status.replace("_", " ")}
        </span>
      </div>
      <p className="mt-2 text-sm text-[var(--omni-text-secondary)]">{summary}</p>
      {status === "pending_confirmation" && (
        <div className="mt-3 flex items-center gap-2">
          <OmniButton
            size="sm"
            variant="primary"
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={onApprove}
          >
            Approve Action
          </OmniButton>
          <OmniButton
            size="sm"
            variant="ghost"
            leftIcon={<X className="h-3.5 w-3.5" />}
            onClick={onReject}
          >
            Decline
          </OmniButton>
        </div>
      )}
    </div>
  );
}
