"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Route,
  Shirt,
  ShoppingBag,
  Sparkles,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  OmniButton,
  OmniCard,
  OmniProgressBar,
  OmniStateBanner,
  OmniTimeline,
} from "@/components/omnifluid";
import { OmniReveal } from "@/components/omnimotion";

export const REGISTERED_CANVAS_TYPES = new Set([
  "outfit_comparison",
  "garment_gallery",
  "financial_chart",
  "budget_summary",
  "event_timeline",
  "task_checklist",
  "route_comparison",
  "map_preview",
  "document_citations",
  "product_comparison",
  "purchase_analysis",
  "preference_editor",
  "confirmation_interface",
  "interactive_recommendations",
]);

export interface CanvasActionItem {
  action_id: string;
  label: string;
  execution_id?: string | null;
  requires_confirmation: boolean;
  status: "pending_confirmation" | "executed" | "rejected";
}

export interface CanvasBlock {
  id: string;
  component_type: string;
  title: string;
  module: string;
  status: "ready" | "partial" | "unavailable";
  data: Record<string, unknown>;
  permitted_actions: CanvasActionItem[];
}

export function OmniCanvasRenderer({
  blocks,
  onConfirmAction,
}: {
  blocks: CanvasBlock[];
  onConfirmAction?: (executionId: string, approve: boolean) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {blocks.map((block, idx) => {
        if (!REGISTERED_CANVAS_TYPES.has(block.component_type)) {
          return (
            <OmniStateBanner
              key={block.id}
              kind="error"
              title="Blocked Unregistered Component"
              description={`Component type "${block.component_type}" is not in the trusted OmniCanvas registry.`}
            />
          );
        }

        if (block.status === "unavailable") {
          return (
            <OmniReveal key={block.id} delay={idx * 0.04}>
              <OmniCard className="space-y-2 border-[#E99B62]/40">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--omni-text-primary)]">
                    {block.title}
                  </span>
                  <span className="rounded-full bg-[var(--omni-surface-subtle)] px-2 py-0.5 text-[10px] text-[#E99B62]">
                    Unavailable
                  </span>
                </div>
                <p className="flex items-center gap-2 text-xs text-[var(--omni-text-muted)]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#E99B62]" />
                  {String(block.data?.reason || "Module unavailable; no data fabricated.")}
                </p>
              </OmniCard>
            </OmniReveal>
          );
        }

        return (
          <OmniReveal key={block.id} delay={idx * 0.04}>
            <OmniCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7265E8]">
                  {block.module} · {block.component_type.replace(/_/g, " ")}
                </span>
                <span className="rounded-full bg-[var(--omni-surface-subtle)] px-2 py-0.5 text-[10px] text-[#268E82]">
                  {block.status}
                </span>
              </div>
              <h3 className="font-display text-sm font-bold text-[var(--omni-text-primary)]">
                {block.title}
              </h3>

              {block.component_type === "outfit_comparison" && (
                <div className="space-y-2 text-xs">
                  {Array.isArray(block.data.candidates) &&
                  block.data.candidates.length > 0 ? (
                    (
                      block.data.candidates as {
                        items: string[];
                        explanation: string;
                      }[]
                    ).map((c, i) => (
                      <div
                        key={i}
                        className="rounded-[10px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-2.5"
                      >
                        <p className="flex items-center gap-1.5 font-semibold text-[var(--omni-text-primary)]">
                          <Shirt className="h-3.5 w-3.5 text-[#7265E8]" />
                          {c.items.join(" + ")}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--omni-text-muted)]">
                          {c.explanation}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--omni-text-muted)]">
                      No eligible garments found in OmniCloset.
                    </p>
                  )}
                </div>
              )}

              {block.component_type === "route_comparison" && (
                <div className="space-y-1.5 text-xs">
                  {((block.data.routes as { mode: string; status: string; duration_minutes: number | null; distance_km: number | null; data_freshness: string }[]) || []).map((r) => (
                    <div
                      key={r.mode}
                      className="flex items-center justify-between rounded-[10px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-3 py-2"
                    >
                      <span className="flex items-center gap-1.5 font-medium capitalize text-[var(--omni-text-primary)]">
                        <Route className="h-3.5 w-3.5 text-[#268E82]" />
                        {r.mode}
                      </span>
                      <span className="omni-tabular text-[11px] text-[var(--omni-text-muted)]">
                        {r.status === "unavailable"
                          ? "unavailable"
                          : `${r.duration_minutes}m · ${r.distance_km}km (${r.data_freshness})`}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {block.component_type === "budget_summary" && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-display text-lg font-bold text-[var(--omni-text-primary)]">
                    <Wallet className="h-4 w-4 text-[#268E82]" />
                    <span className="omni-tabular">
                      ₹{((Number(block.data.remaining_budget_minor) || 0) / 100).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--omni-text-muted)]">
                    Remaining for {String(block.data.period_month || "current month")}
                  </p>
                </div>
              )}

              {block.component_type === "document_citations" && (
                <div className="space-y-1.5 text-xs">
                  {((block.data.documents as { id: string; title: string; summary?: string }[]) || []).length === 0 ? (
                    <p className="text-[var(--omni-text-muted)]">No matching documents.</p>
                  ) : (
                    ((block.data.documents as { id: string; title: string; summary?: string }[]) || []).map((d) => (
                      <div
                        key={d.id}
                        className="rounded-[10px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-2"
                      >
                        <p className="flex items-center gap-1.5 font-semibold text-[var(--omni-text-primary)]">
                          <FileText className="h-3.5 w-3.5 text-[#4275D9]" />
                          {d.title}
                        </p>
                        {d.summary && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--omni-text-muted)]">
                            {d.summary}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {block.component_type === "task_checklist" && (
                <ul className="space-y-1.5 text-xs text-[var(--omni-text-secondary)]">
                  {((block.data.items as string[]) || []).map((item, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#268E82]" />
                      <span>{item}</span>
                    </li>
                  ))}
                  {((block.data.tasks as { id: string; title: string; status: string }[]) || []).map((t) => (
                    <li key={t.id} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7265E8]" />
                      <span>
                        {t.title} ({t.status})
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {block.component_type === "purchase_analysis" && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[var(--omni-text-primary)]">
                    <ShoppingBag className="h-4 w-4 text-[#E99B62]" />
                    Verdict: {String(block.data.verdict || "evaluate")}
                  </div>
                  <OmniProgressBar
                    value={Number(block.data.necessity_score || 50)}
                    max={100}
                    label="Necessity score"
                  />
                  <p className="text-[11px] text-[var(--omni-text-muted)]">
                    Similar owned: {String(block.data.similar_owned_count ?? 0)} · New combinations:{" "}
                    {String(block.data.new_combinations_count ?? 0)}
                  </p>
                </div>
              )}

              {block.component_type === "event_timeline" && (
                <OmniTimeline
                  entries={((block.data.events as { id: string; title: string; starts_at: string }[]) || []).map((ev) => ({
                    id: ev.id,
                    time: ev.starts_at.slice(0, 10),
                    title: ev.title,
                    category: "OmniPlan",
                    accent: "violet",
                  }))}
                />
              )}

              {block.component_type === "confirmation_interface" && (
                <div className="space-y-2 text-xs">
                  <p className="flex items-center gap-1.5 text-[var(--omni-text-secondary)]">
                    <Sparkles className="h-3.5 w-3.5 text-[#E99B62]" />
                    Write action requires explicit user authorization:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {block.permitted_actions.map((act) =>
                      act.execution_id && onConfirmAction ? (
                        <React.Fragment key={act.action_id}>
                          <OmniButton
                            size="sm"
                            onClick={() => onConfirmAction(act.execution_id!, true)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {act.label}
                          </OmniButton>
                          <OmniButton
                            size="sm"
                            variant="ghost"
                            onClick={() => onConfirmAction(act.execution_id!, false)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Decline
                          </OmniButton>
                        </React.Fragment>
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </OmniCard>
          </OmniReveal>
        );
      })}
    </div>
  );
}
