"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Bell,
  Calendar,
  FileText,
  Maximize2,
  RefreshCw,
  Send,
  Shirt,
  Sparkles,
  Wallet,
} from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniButton,
  OmniCard,
  OmniIconButton,
  OmniSkeleton,
  OmniStateBanner,
} from "@/components/omnifluid";
import {
  OmniConnect,
  OmniLife,
  OmniLifeState,
  OmniPulse,
  OmniWeather,
} from "@/components/omnimotion";

export type WidgetId =
  | "op-ai"
  | "briefing"
  | "outfit"
  | "planning"
  | "finance"
  | "weather"
  | "knowledge"
  | "insights"
  | "cross-module"
  | "notifications"
  | "quick-actions";

export interface WidgetConfig {
  id: WidgetId;
  title: string;
  enabled: boolean;
  size: "compact" | "standard" | "wide";
}

function WidgetHeader({
  title,
  href,
  onExpand,
}: {
  title: string;
  href?: string;
  onExpand?: () => void;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="font-display text-sm font-bold text-[var(--omni-text-primary)]">
        {title}
      </h2>
      <div className="flex items-center gap-1">
        {onExpand && (
          <OmniIconButton label={`Expand ${title}`} size="sm" onClick={onExpand}>
            <Maximize2 className="h-3.5 w-3.5" />
          </OmniIconButton>
        )}
        {href && (
          <Link
            href={href}
            aria-label={`Open ${title}`}
            className="omni-focus-ring rounded-[10px] p-1.5 text-[var(--omni-text-muted)] hover:bg-[var(--omni-surface-subtle)] hover:text-[var(--omni-text-primary)]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

function WidgetError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--omni-error)]/30 bg-[var(--omni-error-soft)] p-3 text-xs">
      <span className="text-[var(--omni-error)]">{message}</span>
      <OmniButton size="sm" variant="ghost" leftIcon={<RefreshCw className="h-3 w-3" />} onClick={onRetry}>
        Retry
      </OmniButton>
    </div>
  );
}

function formatMinor(minor: number, currency = "INR"): string {
  const major = (minor / 100).toLocaleString(undefined, {
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return currency === "INR" ? `₹${major}` : `${currency} ${major}`;
}

export function OPAIWidget({ hasAuth, onExpand }: { hasAuth: boolean; onExpand: () => void }) {
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [lifeState, setLifeState] = useState<OmniLifeState>("idle");

  const chatMut = useMutation({
    mutationFn: (msg: string) => omniApi.sendChat({ message: msg, module_context: "command-center" }),
    onMutate: () => setLifeState("thinking"),
    onSuccess: (res) => {
      setReply(res.data.reply);
      setLifeState("complete");
    },
    onError: () => {
      setLifeState("idle");
    },
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !hasAuth) return;
    chatMut.mutate(prompt.trim());
    setPrompt("");
  };

  return (
    <OmniCard chromaticSurface accent="violet" className="h-full flex flex-col justify-between gap-4">
      <div>
        <WidgetHeader title="OP AI Central Workspace" href="/assistant" onExpand={onExpand} />
        <div className="flex items-center gap-3 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-3">
          <OmniLife state={lifeState} size={42} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--omni-text-primary)]">
              {hasAuth ? "Connected to FastAPI OP AI" : "Sign in to persist OP AI threads"}
            </p>
            <p className="truncate text-xs text-[var(--omni-text-muted)]">
              {reply || "Ask about outfits, budgets, schedule readiness, or notes."}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={!hasAuth || chatMut.isPending}
          placeholder={hasAuth ? "Ask OP AI..." : "Sign in to chat with OP AI"}
          className="omni-focus-ring h-10 flex-1 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3 text-xs text-[var(--omni-text-primary)] placeholder:text-[var(--omni-text-muted)]"
        />
        <OmniButton
          type="submit"
          size="sm"
          variant="primary"
          disabled={!hasAuth || !prompt.trim()}
          isLoading={chatMut.isPending}
          leftIcon={<Send className="h-3.5 w-3.5" />}
        >
          Send
        </OmniButton>
      </form>
    </OmniCard>
  );
}

export function DailyBriefingWidget({ hasAuth }: { hasAuth: boolean }) {
  const wardrobeQ = useQuery({
    queryKey: ["wardrobe", "briefing"],
    queryFn: () => omniApi.listWardrobe(1, 5),
    enabled: hasAuth,
  });
  const eventsQ = useQuery({
    queryKey: ["events", "briefing"],
    queryFn: () => omniApi.listEvents(1, 5),
    enabled: hasAuth,
  });

  if (!hasAuth) {
    return (
      <OmniCard accent="teal" className="h-full">
        <WidgetHeader title="Daily Briefing" />
        <OmniStateBanner
          kind="empty"
          title="Demo / Unauthenticated View"
          description="Sign in to view a daily briefing grounded in your real wardrobe, schedule, and budget."
        />
      </OmniCard>
    );
  }

  const loading = wardrobeQ.isLoading || eventsQ.isLoading;
  return (
    <OmniCard accent="teal" className="h-full space-y-3">
      <WidgetHeader title="Personalized Daily Briefing" />
      {loading ? (
        <div className="space-y-2">
          <OmniSkeleton className="h-5 w-3/4" />
          <OmniSkeleton className="h-5 w-1/2" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-[12px] bg-[var(--omni-surface-elevated)] p-3">
            <p className="text-[var(--omni-text-muted)]">Cataloged Garments</p>
            <p className="omni-tabular mt-1 font-display text-lg font-bold">
              {wardrobeQ.data?.pagination.total ?? 0}
            </p>
          </div>
          <div className="rounded-[12px] bg-[var(--omni-surface-elevated)] p-3">
            <p className="text-[var(--omni-text-muted)]">Scheduled Events</p>
            <p className="omni-tabular mt-1 font-display text-lg font-bold">
              {eventsQ.data?.pagination.total ?? 0}
            </p>
          </div>
        </div>
      )}
    </OmniCard>
  );
}

export function FinanceWidget({ hasAuth, onExpand }: { hasAuth: boolean; onExpand: () => void }) {
  const month = new Date().toISOString().slice(0, 7);
  const q = useQuery({
    queryKey: ["finance", "summary", month],
    queryFn: () => omniApi.getFinanceSummary(month),
    enabled: hasAuth,
  });

  return (
    <OmniCard accent="copper" className="h-full space-y-3">
      <WidgetHeader title="Financial Overview" href="/finance" onExpand={onExpand} />
      {!hasAuth ? (
        <OmniStateBanner
          kind="empty"
          title="No account connected"
          description="Sign in to track real budgets and expenses."
        />
      ) : q.isLoading ? (
        <OmniSkeleton className="h-16 w-full" />
      ) : q.isError ? (
        <WidgetError message="Failed to load finance summary." onRetry={() => q.refetch()} />
      ) : (q.data?.data.total_budget_minor ?? 0) === 0 && (q.data?.data.total_spent_minor ?? 0) === 0 ? (
        <OmniStateBanner
          kind="empty"
          title="No budget set for this month"
          description="Set a monthly budget in OmniFinance to track spending accurately."
        />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-[12px] bg-[var(--omni-surface-elevated)] p-3">
            <p className="text-[var(--omni-text-muted)]">Remaining</p>
            <p className="omni-tabular mt-1 font-display text-lg font-bold text-[var(--omni-teal)]">
              {formatMinor(q.data!.data.remaining_budget_minor, q.data!.data.currency)}
            </p>
          </div>
          <div className="rounded-[12px] bg-[var(--omni-surface-elevated)] p-3">
            <p className="text-[var(--omni-text-muted)]">Spent ({month})</p>
            <p className="omni-tabular mt-1 font-display text-lg font-bold">
              {formatMinor(q.data!.data.total_spent_minor, q.data!.data.currency)}
            </p>
          </div>
        </div>
      )}
    </OmniCard>
  );
}

export function OutfitWidget({ hasAuth, onExpand }: { hasAuth: boolean; onExpand: () => void }) {
  const q = useQuery({
    queryKey: ["outfits", "home"],
    queryFn: () => omniApi.listOutfits(1, 3),
    enabled: hasAuth,
  });

  return (
    <OmniCard accent="violet" className="h-full space-y-3">
      <WidgetHeader title="Outfit Recommendation" href="/outfits" onExpand={onExpand} />
      {!hasAuth ? (
        <OmniStateBanner kind="empty" title="Sign in required" description="Add wardrobe items to unlock outfit recommendations." />
      ) : q.isLoading ? (
        <OmniSkeleton className="h-16 w-full" />
      ) : q.isError ? (
        <WidgetError message="Could not load outfits." onRetry={() => q.refetch()} />
      ) : (q.data?.data.length ?? 0) === 0 ? (
        <OmniStateBanner
          kind="empty"
          title="No outfits saved yet"
          description="Add garments to OmniCloset or compose your first look in OmniStudio."
        />
      ) : (
        <ul className="space-y-2 text-xs">
          {q.data!.data.map((o) => (
            <li key={o.id} className="flex items-center justify-between rounded-[12px] bg-[var(--omni-surface-elevated)] px-3 py-2">
              <span className="font-semibold">{o.name}</span>
              <span className="text-[var(--omni-text-muted)]">{o.occasion}</span>
            </li>
          ))}
        </ul>
      )}
    </OmniCard>
  );
}

export function PlanningWidget({ hasAuth, onExpand }: { hasAuth: boolean; onExpand: () => void }) {
  const q = useQuery({
    queryKey: ["events", "home"],
    queryFn: () => omniApi.listEvents(1, 4),
    enabled: hasAuth,
  });

  return (
    <OmniCard accent="teal" className="h-full space-y-3">
      <WidgetHeader title="Upcoming Events & Tasks" href="/calendar" onExpand={onExpand} />
      {!hasAuth ? (
        <OmniStateBanner kind="empty" title="No events" description="Sign in to view your calendar." />
      ) : q.isLoading ? (
        <OmniSkeleton className="h-16 w-full" />
      ) : q.isError ? (
        <WidgetError message="Could not load events." onRetry={() => q.refetch()} />
      ) : (q.data?.data.length ?? 0) === 0 ? (
        <OmniStateBanner
          kind="empty"
          title="Schedule is clear"
          description="Create an event in OmniPlan to generate dress-code & readiness checklists."
        />
      ) : (
        <ul className="space-y-2 text-xs">
          {q.data!.data.map((ev) => (
            <li key={ev.id} className="flex items-center justify-between rounded-[12px] bg-[var(--omni-surface-elevated)] px-3 py-2">
              <span className="font-semibold">{ev.title}</span>
              <span className="text-[var(--omni-text-muted)]">{ev.occasion_type}</span>
            </li>
          ))}
        </ul>
      )}
    </OmniCard>
  );
}

export function WeatherMobilityWidget({ hasAuth }: { hasAuth: boolean }) {
  const locQ = useQuery({
    queryKey: ["mobility", "locations"],
    queryFn: () => omniApi.listLocations(1, 3),
    enabled: hasAuth,
  });

  return (
    <OmniCard accent="cobalt" className="h-full space-y-3">
      <WidgetHeader title="Weather & Mobility" href="/calendar" />
      <OmniWeather condition="clear" tempC={24} />
      <p className="text-xs text-[var(--omni-text-muted)]">
        Saved locations: {hasAuth ? locQ.data?.pagination.total ?? 0 : 0}
      </p>
    </OmniCard>
  );
}

export function KnowledgeWidget({ hasAuth, onExpand }: { hasAuth: boolean; onExpand: () => void }) {
  const q = useQuery({
    queryKey: ["knowledge", "documents"],
    queryFn: () => omniApi.listDocuments(1, 3),
    enabled: hasAuth,
  });

  return (
    <OmniCard accent="cobalt" className="h-full space-y-3">
      <WidgetHeader title="Recent Knowledge & Docs" onExpand={onExpand} />
      {!hasAuth ? (
        <OmniStateBanner kind="empty" title="OmniMemory" description="Sign in to access your personal notes and documents." />
      ) : q.isLoading ? (
        <OmniSkeleton className="h-14 w-full" />
      ) : q.isError ? (
        <WidgetError message="Could not load documents." onRetry={() => q.refetch()} />
      ) : (q.data?.data.length ?? 0) === 0 ? (
        <OmniStateBanner kind="empty" title="No notes saved yet" description="Store notes and documents in OmniMemory for semantic retrieval." />
      ) : (
        <ul className="space-y-2 text-xs">
          {q.data!.data.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-[12px] bg-[var(--omni-surface-elevated)] px-3 py-2">
              <FileText className="h-3.5 w-3.5 text-[var(--omni-cobalt)]" />
              <span className="truncate font-medium">{d.title}</span>
            </li>
          ))}
        </ul>
      )}
    </OmniCard>
  );
}

export function InsightsAndCrossModuleWidget() {
  return (
    <OmniCard accent="violet" className="h-full space-y-3">
      <WidgetHeader title="Proactive Insights & Cross-Module" />
      <OmniPulse
        visible
        message="Tip: Add at least 3 wardrobe items and 1 monthly budget to unlock cross-module purchase analysis."
      />
      <OmniConnect source="OmniPlan" target="OmniStudio" active />
    </OmniCard>
  );
}

export function NotificationsWidget({ hasAuth }: { hasAuth: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["notifications", "home"],
    queryFn: () => omniApi.listNotifications(1, 3),
    enabled: hasAuth,
  });
  const readMut = useMutation({
    mutationFn: (id: string) => omniApi.markNotificationRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <OmniCard accent="copper" className="h-full space-y-3">
      <WidgetHeader title="Notifications" href="/reminders" />
      {!hasAuth || (q.data?.data.length ?? 0) === 0 ? (
        <OmniStateBanner kind="empty" title="All caught up" description="No unread notifications." />
      ) : (
        <ul className="space-y-2 text-xs">
          {q.data!.data.map((n) => (
            <li key={n.id} className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--omni-surface-elevated)] px-3 py-2">
              <span className="flex items-center gap-2 truncate">
                <Bell className="h-3.5 w-3.5 text-[var(--omni-copper)]" />
                <span className="truncate">{n.title}</span>
              </span>
              {!n.is_read && (
                <OmniButton size="sm" variant="ghost" onClick={() => readMut.mutate(n.id)}>
                  Mark read
                </OmniButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </OmniCard>
  );
}

export function QuickActionsWidget() {
  return (
    <OmniCard className="h-full space-y-3">
      <WidgetHeader title="Quick Actions" />
      <div className="grid grid-cols-2 gap-2">
        <Link href="/wardrobe">
          <OmniButton size="sm" variant="secondary" className="w-full" leftIcon={<Shirt className="h-3.5 w-3.5" />}>
            Closet
          </OmniButton>
        </Link>
        <Link href="/finance">
          <OmniButton size="sm" variant="secondary" className="w-full" leftIcon={<Wallet className="h-3.5 w-3.5" />}>
            Finance
          </OmniButton>
        </Link>
        <Link href="/calendar">
          <OmniButton size="sm" variant="secondary" className="w-full" leftIcon={<Calendar className="h-3.5 w-3.5" />}>
            Plan
          </OmniButton>
        </Link>
        <Link href="/assistant">
          <OmniButton size="sm" variant="tonal" className="w-full" leftIcon={<Sparkles className="h-3.5 w-3.5" />}>
            OP AI
          </OmniButton>
        </Link>
      </div>
    </OmniCard>
  );
}
