"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Cpu, Play, Sparkles, XCircle } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniButton,
  OmniCard,
  OmniSelect,
  OmniStateBanner,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniConnect, OmniMorph, OmniReveal } from "@/components/omnimotion";
import {
  CanvasBlock,
  OmniCanvasRenderer,
} from "@/components/omnicanvas/OmniCanvasRegistry";

interface NodeResult {
  node_id: string;
  module: string;
  tool_name: string;
  depends_on: string[];
  status: string;
  duration_ms: number;
  error?: string | null;
}

interface OmniLinkResponse {
  workflow_id: string;
  workflow_type: string;
  status: string;
  nodes: NodeResult[];
  summary: string;
  canvas: {
    workspace_id: string;
    title: string;
    workflow_type: string;
    blocks: CanvasBlock[];
  };
  idempotent_replay: boolean;
}

export default function OmniCanvasPage() {
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");

  const [workflowType, setWorkflowType] = useState<string>("event_preparation");
  const [query, setQuery] = useState("Prepare me for my next meeting");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
    }
  }, []);

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const runM = useMutation({
    mutationFn: async (wfOverride?: string) => {
      const res = await fetch(`${apiBase}/intelligence/omnilink/run`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          workflow_type: wfOverride || workflowType,
        }),
      });
      if (!res.ok) throw new Error("OmniLink execution failed");
      return ((await res.json()) as { data: OmniLinkResponse }).data;
    },
  });

  const confirmM = useMutation({
    mutationFn: async ({
      executionId,
      approve,
    }: {
      executionId: string;
      approve: boolean;
    }) => {
      const res = await fetch(
        `${apiBase}/intelligence/omnilink/actions/${executionId}/confirm?approve=${approve}`,
        { method: "POST", headers: authHeaders }
      );
      if (!res.ok) throw new Error("Confirmation failed");
      return (await res.json()).data as { status: string };
    },
    onSuccess: (data) => {
      setStatusNotice(`Authorized action status: ${data.status}.`);
    },
  });

  if (!hasAuth) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <OmniCard chromaticSurface accent="violet" className="space-y-2 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7265E8]">
            OmniLink · OmniCanvas
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--omni-text-primary)]">
            Cross-Module Orchestration & Trusted Workspace
          </h1>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            Deterministic DAG orchestration across OmniCloset, OmniStudio, OmniTransit, OmniMemory, OmniFinance, OmniMarket, and OmniPlan.
          </p>
        </OmniCard>
        <OmniStateBanner
          kind="empty"
          title="Sign in required"
          description="Sign in to run OmniLink cross-module workflows and render OmniCanvas workspaces."
          actionLabel="Sign In"
          onAction={() => {
            window.location.href = "/login";
          }}
        />
      </div>
    );
  }

  const wf = runM.data;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <OmniReveal>
        <header className="flex flex-col gap-4 rounded-[20px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7265E8]">
              OmniLink · OmniCanvas
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--omni-text-primary)]">
              Cross-Module Orchestration & Trusted Workspace
            </h1>
            <p className="mt-1 text-xs text-[var(--omni-text-secondary)]">
              Deterministic DAG orchestration across OmniCloset, OmniStudio, OmniTransit, OmniMemory, OmniFinance, OmniMarket, and OmniPlan.
            </p>
          </div>
          <OmniButton
            size="sm"
            onClick={() => runM.mutate(workflowType)}
            disabled={runM.isPending}
          >
            <Play className="h-3.5 w-3.5" />
            {runM.isPending ? "Orchestrating..." : "Run OmniLink Workflow"}
          </OmniButton>
        </header>
      </OmniReveal>

      {statusNotice && (
        <OmniStateBanner
          kind="success"
          title={statusNotice}
          description="Action recorded in OmniLink audit log."
        />
      )}

      {/* Launcher + Workflow Selector */}
      <OmniCard className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <OmniTextField
              label="User Request"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <OmniSelect
            label="Workflow Template"
            value={workflowType}
            onValueChange={setWorkflowType}
            options={[
              { value: "event_preparation", label: "Event Preparation" },
              { value: "purchase_analysis", label: "Purchase Analysis" },
              { value: "daily_preparation", label: "Daily Preparation" },
            ]}
          />
        </div>

        <OmniMorph
          items={[
            {
              id: "event_preparation",
              title: "Event Preparation",
              subtitle: "Plan · Closet · Studio · Transit · Memory · Finance",
              accentHex: "#7265E8",
              detail:
                "Retrieves event, garments, weather, route, documents, and budget in parallel waves, then generates outfit + checklist.",
            },
            {
              id: "purchase_analysis",
              title: "Purchase Analysis",
              subtitle: "Market · Closet · Finance",
              accentHex: "#E99B62",
              detail:
                "Evaluates proposed purchase against wardrobe redundancy, outfit combinations, and remaining monthly budget.",
            },
            {
              id: "daily_preparation",
              title: "Daily Preparation",
              subtitle: "Plan · Transit · Closet · Finance · OP AI",
              accentHex: "#268E82",
              detail:
                "Synthesizes daily schedule, weather advisories, outfit recommendation, tasks, and budget alerts.",
            },
          ]}
        />
      </OmniCard>

      {/* Live DAG Execution Graph + Validated OmniCanvas */}
      {wf && (
        <section className="space-y-5">
          <OmniConnect
            source="OP AI · OmniLink"
            target={wf.canvas.title}
            active={runM.isPending}
          />

          <OmniCard className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Cpu className="h-4 w-4 text-[#7265E8]" />
                <span>{wf.summary}</span>
              </div>
              <span className="rounded-full bg-[var(--omni-accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--omni-accent-contrast)]">
                Status: {wf.status}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {wf.nodes.map((node) => (
                <div
                  key={node.node_id}
                  className="flex items-center justify-between rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--omni-text-primary)]">
                      {node.module} · {node.node_id}
                    </p>
                    <p className="text-[10px] text-[var(--omni-text-muted)]">
                      {node.depends_on.length
                        ? `after: ${node.depends_on.join(", ")}`
                        : "root stage"}
                    </p>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-medium">
                    {node.status === "completed" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#268E82]" />
                    ) : node.status === "failed" ? (
                      <XCircle className="h-3.5 w-3.5 text-[#E99B62]" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#7265E8]" />
                    )}
                    {node.status}
                  </span>
                </div>
              ))}
            </div>
          </OmniCard>

          <OmniCanvasRenderer
            blocks={wf.canvas.blocks}
            onConfirmAction={(executionId, approve) =>
              confirmM.mutate({ executionId, approve })
            }
          />
        </section>
      )}
    </div>
  );
}
