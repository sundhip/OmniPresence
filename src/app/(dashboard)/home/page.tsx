"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "motion/react";
import { GripVertical, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { omniApi } from "@/lib/api/client";
import {
  OmniBentoGrid,
  OmniButton,
  OmniDrawer,
  OmniModal,
  OmniSwitch,
} from "@/components/omnifluid";
import {
  DailyBriefingWidget,
  FinanceWidget,
  InsightsAndCrossModuleWidget,
  KnowledgeWidget,
  NotificationsWidget,
  OPAIWidget,
  OutfitWidget,
  PlanningWidget,
  QuickActionsWidget,
  WeatherMobilityWidget,
  WidgetConfig,
  WidgetId,
} from "@/components/command-center/DashboardWidgets";

const LAYOUT_STORAGE_KEY = "omnixperience_bento_layout_v1";

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: "op-ai", title: "OP AI Central Workspace", enabled: true, size: "wide" },
  { id: "briefing", title: "Daily Briefing", enabled: true, size: "compact" },
  { id: "finance", title: "Financial Overview", enabled: true, size: "compact" },
  { id: "outfit", title: "Outfit Recommendation", enabled: true, size: "compact" },
  { id: "planning", title: "Upcoming Events & Tasks", enabled: true, size: "compact" },
  { id: "weather", title: "Weather & Mobility", enabled: true, size: "compact" },
  { id: "knowledge", title: "Recent Knowledge & Docs", enabled: true, size: "compact" },
  { id: "insights", title: "Proactive Insights & Cross-Module", enabled: true, size: "standard" },
  { id: "notifications", title: "Notifications", enabled: true, size: "compact" },
  { id: "quick-actions", title: "Quick Actions", enabled: true, size: "compact" },
];

const SIZE_COL_CLASS: Record<WidgetConfig["size"], string> = {
  compact: "md:col-span-3 xl:col-span-4",
  standard: "md:col-span-6 xl:col-span-6",
  wide: "md:col-span-6 xl:col-span-8",
};

function SortableWidgetSlot({
  cfg,
  customizing,
  children,
}: {
  cfg: WidgetConfig;
  customizing: boolean;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: cfg.id, disabled: !customizing });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layoutId={`widget-shell-${cfg.id}`}
      className={`relative ${SIZE_COL_CLASS[cfg.size]}`}
    >
      {customizing && (
        <button
          type="button"
          aria-label={`Drag ${cfg.title}`}
          className="omni-focus-ring absolute right-3 top-3 z-20 cursor-grab rounded-[10px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-1.5 text-[var(--omni-text-muted)] shadow-sm active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}
      {children}
    </motion.div>
  );
}

export default function CommandCenterPage() {
  const { user } = useAuth();
  const [widgets, setWidgets] = useState<WidgetConfig[]>(DEFAULT_WIDGETS);
  const [hasAuthToken, setHasAuthToken] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [dragMode, setDragMode] = useState(false);
  const [expandedId, setExpandedId] = useState<WidgetId | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Hydrate auth status & persisted layout
  useEffect(() => {
    const token = localStorage.getItem("omnixperience_access_token");
    if (token) {
      omniApi.setAccessToken(token);
      setHasAuthToken(true);
      omniApi
        .listTwinAttributes()
        .then((res) => {
          const saved = res.data.find(
            (a) => a.namespace === "dashboard" && a.key === "bento_layout"
          );
          const list = saved?.value_json?.widgets as WidgetConfig[] | undefined;
          if (Array.isArray(list) && list.length > 0) {
            setWidgets(list);
          }
        })
        .catch(() => {});
    }

    try {
      const local = localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (local) {
        const parsed = JSON.parse(local) as WidgetConfig[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setWidgets(parsed);
        }
      }
    } catch {
      // Ignore invalid JSON
    }
  }, []);

  const persistWidgets = (next: WidgetConfig[]) => {
    setWidgets(next);
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    if (hasAuthToken) {
      omniApi
        .upsertTwinAttribute({
          namespace: "dashboard",
          key: "bento_layout",
          value_json: { widgets: next },
        })
        .catch(() => {});
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIdx = widgets.findIndex((w) => w.id === active.id);
      const newIdx = widgets.findIndex((w) => w.id === over.id);
      persistWidgets(arrayMove(widgets, oldIdx, newIdx));
    }
  };

  const [displayName, setDisplayName] = useState("Explorer");
  const [greeting, setGreeting] = useState("Welcome");

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
    const savedName = localStorage.getItem("omnixperience_display_name");
    if (user?.name) {
      setDisplayName(user.name);
    } else if (savedName) {
      setDisplayName(savedName);
    }
  }, [user?.name]);

  const visibleWidgets = widgets.filter((w) => w.enabled);

  const renderWidget = (id: WidgetId) => {
    switch (id) {
      case "op-ai":
        return <OPAIWidget hasAuth={hasAuthToken} onExpand={() => setExpandedId("op-ai")} />;
      case "briefing":
        return <DailyBriefingWidget hasAuth={hasAuthToken} />;
      case "finance":
        return <FinanceWidget hasAuth={hasAuthToken} onExpand={() => setExpandedId("finance")} />;
      case "outfit":
        return <OutfitWidget hasAuth={hasAuthToken} onExpand={() => setExpandedId("outfit")} />;
      case "planning":
        return <PlanningWidget hasAuth={hasAuthToken} onExpand={() => setExpandedId("planning")} />;
      case "weather":
        return <WeatherMobilityWidget hasAuth={hasAuthToken} />;
      case "knowledge":
        return <KnowledgeWidget hasAuth={hasAuthToken} onExpand={() => setExpandedId("knowledge")} />;
      case "insights":
        return <InsightsAndCrossModuleWidget />;
      case "notifications":
        return <NotificationsWidget hasAuth={hasAuthToken} />;
      case "quick-actions":
        return <QuickActionsWidget />;
      default:
        return null;
    }
  };

  const expandedConfig = widgets.find((w) => w.id === expandedId) || null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* Context-Aware Greeting Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
            omniXperience Command Center
          </p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {greeting}, {displayName}.
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OmniButton
            size="sm"
            variant={dragMode ? "primary" : "secondary"}
            onClick={() => setDragMode((d) => !d)}
          >
            {dragMode ? "Done Reordering" : "Reorder Tiles"}
          </OmniButton>
          <OmniButton
            size="sm"
            variant="tonal"
            leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
            onClick={() => setCustomizeOpen(true)}
          >
            Customize Canvas
          </OmniButton>
        </div>
      </div>

      {/* Asymmetric Bento Grid */}
      <DndContext
        id="command-center-dnd"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={visibleWidgets.map((w) => w.id)}
          strategy={rectSortingStrategy}
        >
          <OmniBentoGrid>
            {visibleWidgets.map((cfg) => (
              <SortableWidgetSlot key={cfg.id} cfg={cfg} customizing={dragMode}>
                {renderWidget(cfg.id)}
              </SortableWidgetSlot>
            ))}
          </OmniBentoGrid>
        </SortableContext>
      </DndContext>

      {/* Customize Canvas Drawer */}
      <OmniDrawer
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        title="Customize Command Center"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--omni-text-muted)]">
              Enable, disable, or resize widgets. Changes persist automatically.
            </p>
            <OmniButton
              size="sm"
              variant="ghost"
              onClick={() => persistWidgets(DEFAULT_WIDGETS)}
            >
              Reset
            </OmniButton>
          </div>
          <div className="space-y-2.5">
            {widgets.map((w) => (
              <div
                key={w.id}
                className="space-y-2 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3"
              >
                <OmniSwitch
                  label={w.title}
                  checked={w.enabled}
                  onCheckedChange={(checked) =>
                    persistWidgets(
                      widgets.map((item) =>
                        item.id === w.id ? { ...item, enabled: checked } : item
                      )
                    )
                  }
                />
                <div className="flex gap-1.5 px-1">
                  {(["compact", "standard", "wide"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      aria-pressed={w.size === sz}
                      onClick={() =>
                        persistWidgets(
                          widgets.map((item) =>
                            item.id === w.id ? { ...item, size: sz } : item
                          )
                        )
                      }
                      className={`omni-focus-ring flex-1 rounded-[9px] border py-1 text-[11px] font-medium capitalize ${
                        w.size === sz
                          ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                          : "border-[var(--omni-border)] text-[var(--omni-text-muted)]"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </OmniDrawer>

      {/* Shared-Element Expanded Module Modal */}
      <OmniModal
        open={Boolean(expandedConfig)}
        onOpenChange={(o) => !o && setExpandedId(null)}
        title={expandedConfig?.title || "Workspace"}
        description="Expanded module preview with live data."
        footer={
          <div className="flex gap-2">
            <OmniButton variant="ghost" onClick={() => setExpandedId(null)}>
              Close
            </OmniButton>
            {expandedId && (
              <Link
                href={
                  expandedId === "op-ai"
                    ? "/assistant"
                    : expandedId === "finance"
                    ? "/finance"
                    : expandedId === "outfit"
                    ? "/outfits"
                    : expandedId === "planning"
                    ? "/calendar"
                    : "/home"
                }
              >
                <OmniButton variant="primary">Open Full Module</OmniButton>
              </Link>
            )}
          </div>
        }
      >
        {expandedId && renderWidget(expandedId)}
      </OmniModal>
    </div>
  );
}
