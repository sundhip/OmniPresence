"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Bell,
  Clock,
  RefreshCw,
  Sliders,
  Sparkles,
} from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniBentoGrid,
  OmniButton,
  OmniCard,
  OmniChart,
  OmniProgressBar,
  OmniSelect,
  OmniStateBanner,
  OmniSwitch,
  OmniTabs,
  OmniTimeline,
} from "@/components/omnifluid";
import {
  OmniCount,
  OmniPulse,
  OmniReveal,
  OmniStack,
} from "@/components/omnimotion";

interface PulseNotif {
  id: string;
  channel: string;
  category: string;
  priority: string;
  data_freshness: string;
  title: string;
  body: string;
  is_read: boolean;
}

interface PulsePrefs {
  opt_in_enabled: boolean;
  push_opt_in: boolean;
  timezone_name: string;
  quiet_hours_start: number;
  quiet_hours_end: number;
  max_daily_notifications: number;
  disabled_categories_json: string[];
  available_categories: string[];
}

interface InsightsData {
  period_month: string;
  wardrobe_usage: {
    total_garments: number;
    worn_garments: number;
    utilization_pct: number;
    definition: string;
  };
  outfit_frequency: {
    saved_outfits: number;
    logged_wear_events: number;
    definition: string;
  };
  garment_cost_per_wear: {
    average_cpw_minor: number;
    items_measured: number;
    definition: string;
  };
  budget_utilization: {
    total_budget_minor: number;
    total_spent_minor: number;
    utilization_pct: number;
    by_category_minor: Record<string, number>;
    definition: string;
  };
  goal_progress: {
    goals_count: number;
    average_progress_pct: number;
    definition: string;
  };
  task_completion: {
    total_tasks: number;
    completed_tasks: number;
    completion_rate_pct: number;
    definition: string;
  };
  event_preparation: {
    total_events: number;
    average_readiness_pct: number;
    definition: string;
  };
  recommendation_feedback: {
    total_feedback: number;
    liked: number;
    disliked: number;
    definition: string;
  };
  cross_module_observations: string[];
}

export default function OmniInsightsPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");
  const [pulseBanner, setPulseBanner] = useState<string | null>(null);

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

  const notifsQ = useQuery({
    queryKey: ["pulse", "notifications"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/notifications?page_size=30`, {
        headers: authHeaders,
      });
      return (await res.json()) as { data: PulseNotif[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const prefsQ = useQuery({
    queryKey: ["pulse", "preferences"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/notifications/pulse/preferences`, {
        headers: authHeaders,
      });
      return ((await res.json()) as { data: PulsePrefs }).data;
    },
    enabled: hasAuth && Boolean(token),
  });

  const insightsQ = useQuery({
    queryKey: ["pulse", "insights"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/notifications/insights`, {
        headers: authHeaders,
      });
      return ((await res.json()) as { data: InsightsData }).data;
    },
    enabled: hasAuth && Boolean(token),
  });

  const evaluateM = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${apiBase}/notifications/pulse/evaluate`, {
        method: "POST",
        headers: authHeaders,
      });
      return ((await res.json()) as {
        data: { generated: number; skipped_reason: string | null };
      }).data;
    },
    onSuccess: (res) => {
      setPulseBanner(
        res.skipped_reason
          ? `Pulse skipped (${res.skipped_reason.replace(/_/g, " ")}).`
          : `OP Pulse generated ${res.generated} new insight(s).`
      );
      qc.invalidateQueries({ queryKey: ["pulse", "notifications"] });
    },
  });

  const dismissM = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`${apiBase}/notifications/${id}/dismiss`, {
        method: "POST",
        headers: authHeaders,
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pulse", "notifications"] }),
  });

  const updatePrefM = useMutation({
    mutationFn: async (patch: Partial<PulsePrefs>) => {
      const res = await fetch(`${apiBase}/notifications/pulse/preferences`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pulse", "preferences"] }),
  });

  if (!hasAuth) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <OmniCard chromaticSurface accent="copper" className="space-y-2 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E99B62]">
            OP Pulse · OmniInsights
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--omni-text-primary)]">
            Proactive Briefing, Notification Center & Analytics
          </h1>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            Threshold-based alerts with quiet hours, timezone support, deduplication, and transparent cross-module metrics.
          </p>
        </OmniCard>
        <OmniStateBanner
          kind="empty"
          title="Sign in required"
          description="Sign in to view OP Pulse proactive notifications and OmniInsights analytics."
          actionLabel="Sign In"
          onAction={() => {
            window.location.href = "/login";
          }}
        />
      </div>
    );
  }

  const notifs = notifsQ.data?.data ?? [];
  const prefs = prefsQ.data;
  const insights = insightsQ.data;
  const catEntries = Object.entries(
    insights?.budget_utilization.by_category_minor ?? {}
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <OmniReveal>
        <header className="flex flex-col gap-4 rounded-[20px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7265E8]">
              OP Pulse · OmniInsights
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--omni-text-primary)]">
              Proactive Briefing, Notification Center & Analytics
            </h1>
            <p className="mt-1 text-xs text-[var(--omni-text-secondary)]">
              Threshold-based alerts with quiet hours, timezone support, deduplication, and transparent cross-module metrics.
            </p>
          </div>
          <OmniButton
            size="sm"
            onClick={() => evaluateM.mutate()}
            disabled={evaluateM.isPending}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {evaluateM.isPending ? "Evaluating..." : "Run OP Pulse"}
          </OmniButton>
        </header>
      </OmniReveal>

      <OmniPulse
        visible={Boolean(pulseBanner)}
        message={pulseBanner || ""}
        onAction={() => setPulseBanner(null)}
      />

      <OmniTabs
        variant="segmented"
        defaultValue="pulse"
        items={[
          {
            value: "pulse",
            label: "OP Pulse Feed",
            badge: notifs.length,
            content: (
              <div className="grid gap-6 pt-4 lg:grid-cols-2">
                <OmniCard className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--omni-text-primary)]">
                    <Bell className="h-4 w-4 text-[#7265E8]" />
                    Notification Center
                  </div>
                  {notifs.length === 0 ? (
                    <p className="text-xs text-[var(--omni-text-muted)]">
                      No active notifications. Click Run OP Pulse above to evaluate current conditions.
                    </p>
                  ) : (
                    <OmniStack
                      items={notifs.map((n) => ({
                        id: n.id,
                        title: `[${n.category}] ${n.title}`,
                        body: `${n.body} (${n.data_freshness})`,
                      }))}
                      onDismiss={(id) => dismissM.mutate(id)}
                    />
                  )}
                </OmniCard>

                <OmniCard className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--omni-text-primary)]">
                    <Clock className="h-4 w-4 text-[#268E82]" />
                    Daily Briefing Timeline
                  </div>
                  {notifs.length === 0 ? (
                    <p className="text-xs text-[var(--omni-text-muted)]">
                      Briefing timeline populates as insights are generated.
                    </p>
                  ) : (
                    <OmniTimeline
                      entries={notifs.slice(0, 6).map((n) => ({
                        id: n.id,
                        time: n.priority.toUpperCase(),
                        title: n.title,
                        category: `${n.category} · ${n.data_freshness}`,
                        accent:
                          n.priority === "high"
                            ? "copper"
                            : n.priority === "medium"
                              ? "violet"
                              : "teal",
                      }))}
                    />
                  )}
                </OmniCard>
              </div>
            ),
          },
          {
            value: "insights",
            label: "OmniInsights Analytics",
            content: insights ? (
              <div className="space-y-6 pt-4">
                <OmniBentoGrid>
                  <OmniCard className="md:col-span-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                      Wardrobe Utilization
                    </p>
                    <div className="text-2xl text-[var(--omni-text-primary)]">
                      <OmniCount
                        value={Math.round(insights.wardrobe_usage.utilization_pct)}
                        suffix="%"
                      />
                    </div>
                    <p className="text-[11px] text-[var(--omni-text-muted)]">
                      {insights.wardrobe_usage.definition}
                    </p>
                  </OmniCard>

                  <OmniCard className="md:col-span-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                      Avg Cost-Per-Wear
                    </p>
                    <div className="text-2xl text-[var(--omni-text-primary)]">
                      <OmniCount
                        value={Math.round(
                          insights.garment_cost_per_wear.average_cpw_minor / 100
                        )}
                        prefix="₹"
                      />
                    </div>
                    <p className="text-[11px] text-[var(--omni-text-muted)]">
                      {insights.garment_cost_per_wear.definition}
                    </p>
                  </OmniCard>

                  <OmniCard className="md:col-span-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                      Budget Utilization
                    </p>
                    <div className="text-2xl text-[var(--omni-text-primary)]">
                      <OmniCount
                        value={Math.round(insights.budget_utilization.utilization_pct)}
                        suffix="%"
                      />
                    </div>
                    <p className="text-[11px] text-[var(--omni-text-muted)]">
                      {insights.budget_utilization.definition}
                    </p>
                  </OmniCard>

                  <OmniCard className="md:col-span-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                      Task Completion
                    </p>
                    <div className="text-2xl text-[var(--omni-text-primary)]">
                      <OmniCount
                        value={Math.round(insights.task_completion.completion_rate_pct)}
                        suffix="%"
                      />
                    </div>
                    <p className="text-[11px] text-[var(--omni-text-muted)]">
                      {insights.task_completion.definition}
                    </p>
                  </OmniCard>
                </OmniBentoGrid>

                <div className="grid gap-6 lg:grid-cols-2">
                  <OmniCard className="space-y-3">
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[var(--omni-text-primary)]">
                      <Activity className="h-4 w-4 text-[#7265E8]" />
                      Spending Categories ({insights.period_month})
                    </h3>
                    {catEntries.length === 0 ? (
                      <p className="text-xs text-[var(--omni-text-muted)]">
                        No spending recorded this month.
                      </p>
                    ) : (
                      <OmniChart
                        height={220}
                        ariaLabel="Spending categories chart"
                        option={{
                          xAxis: {
                            type: "category",
                            data: catEntries.map(([k]) => k),
                          },
                          yAxis: { type: "value" },
                          series: [
                            {
                              type: "bar",
                              data: catEntries.map(([, v]) => Math.round(v / 100)),
                            },
                          ],
                        }}
                      />
                    )}
                  </OmniCard>

                  <OmniCard className="space-y-3">
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[var(--omni-text-primary)]">
                      <Sparkles className="h-4 w-4 text-[#268E82]" />
                      Additional Verified Metrics & Observations
                    </h3>
                    <div className="space-y-2 text-xs">
                      <div>
                        <p className="font-medium text-[var(--omni-text-primary)]">
                          Event Readiness ({insights.event_preparation.average_readiness_pct}%)
                        </p>
                        <OmniProgressBar
                          value={insights.event_preparation.average_readiness_pct}
                          max={100}
                          label="Event readiness"
                        />
                      </div>
                      <div>
                        <p className="font-medium text-[var(--omni-text-primary)]">
                          Savings Goal Progress ({insights.goal_progress.average_progress_pct}%)
                        </p>
                        <OmniProgressBar
                          value={insights.goal_progress.average_progress_pct}
                          max={100}
                          label="Goal progress"
                        />
                      </div>
                      <p className="text-[11px] text-[var(--omni-text-muted)]">
                        Recommendation Feedback: {insights.recommendation_feedback.liked} liked,{" "}
                        {insights.recommendation_feedback.disliked} disliked · Outfits saved:{" "}
                        {insights.outfit_frequency.saved_outfits}
                      </p>
                      {insights.cross_module_observations.length > 0 && (
                        <ul className="space-y-1 border-t border-[var(--omni-border)] pt-2 text-[11px] text-[var(--omni-text-secondary)]">
                          {insights.cross_module_observations.map((obs, idx) => (
                            <li key={idx}>• {obs}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </OmniCard>
                </div>
              </div>
            ) : null,
          },
          {
            value: "preferences",
            label: "Preferences & Quiet Hours",
            content: prefs ? (
              <OmniCard className="mt-4 space-y-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--omni-text-primary)]">
                  <Sliders className="h-4 w-4 text-[#7265E8]" />
                  OP Pulse Delivery & Quiet Hours
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <OmniSwitch
                    label="Enable OP Pulse Insights"
                    checked={prefs.opt_in_enabled}
                    onCheckedChange={(v) => updatePrefM.mutate({ opt_in_enabled: v })}
                  />
                  <OmniSwitch
                    label="Opt-in Push Delivery"
                    checked={prefs.push_opt_in}
                    onCheckedChange={(v) => updatePrefM.mutate({ push_opt_in: v })}
                  />
                  <OmniSelect
                    label="Timezone"
                    value={prefs.timezone_name}
                    onValueChange={(v) => updatePrefM.mutate({ timezone_name: v })}
                    options={[
                      { value: "Asia/Kolkata", label: "Asia/Kolkata" },
                      { value: "UTC", label: "UTC" },
                      { value: "America/New_York", label: "America/New_York" },
                      { value: "Europe/London", label: "Europe/London" },
                      { value: "Asia/Tokyo", label: "Asia/Tokyo" },
                    ]}
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
                    Enabled Insight Categories
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {prefs.available_categories.map((cat) => {
                      const enabled = !prefs.disabled_categories_json.includes(cat);
                      return (
                        <OmniSwitch
                          key={cat}
                          label={cat.replace(/_/g, " ")}
                          checked={enabled}
                          onCheckedChange={(checked) => {
                            const next = checked
                              ? prefs.disabled_categories_json.filter((c) => c !== cat)
                              : [...prefs.disabled_categories_json, cat];
                            updatePrefM.mutate({ disabled_categories_json: next });
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </OmniCard>
            ) : null,
          },
        ]}
      />
    </div>
  );
}
