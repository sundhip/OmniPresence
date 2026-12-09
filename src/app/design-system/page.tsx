"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  Command,
  Compass,
  Layers,
  MoreVertical,
  Shirt,
  Sparkles,
  SunMoon,
  Wallet,
} from "lucide-react";
import { useOmniAdapt } from "@/context/OmniAdaptContext";
import {
  ChromaticPrismVisual,
  OmniAIConversationBubble,
  OmniAIStateIndicator,
  OmniAdaptControls,
  OmniBentoGrid,
  OmniButton,
  OmniCalendarStrip,
  OmniCard,
  OmniChart,
  OmniColumn,
  OmniCommandPalette,
  OmniDataTable,
  OmniDragCanvas,
  OmniDrawer,
  OmniDropdownMenu,
  OmniExpandablePanel,
  OmniFileUploader,
  OmniIconButton,
  OmniImageGallery,
  OmniMetricCard,
  OmniMobileDock,
  OmniModal,
  OmniProgressBar,
  OmniSelect,
  OmniSidebar,
  OmniSkeleton,
  OmniStateBanner,
  OmniSwitch,
  OmniTabs,
  OmniTextField,
  OmniTimeline,
  OmniToolExecutionCard,
  OmniUndoBar,
} from "@/components/omnifluid";

const PALETTE_SWATCHES = [
  { name: "Fusion Violet", hex: "#7265E8" },
  { name: "Solar Copper", hex: "#E99B62" },
  { name: "Mineral Teal", hex: "#268E82" },
  { name: "Electric Cobalt", hex: "#4275D9" },
  { name: "Silver Lavender", hex: "#C9C4E7" },
  { name: "Soft Olive", hex: "#D9DCC7" },
  { name: "Obsidian", hex: "#11131B" },
  { name: "Graphite", hex: "#20232F" },
  { name: "Pearl", hex: "#F4F3FA" },
];

interface WardrobeSampleRow {
  id: string;
  item: string;
  category: string;
  wears: number;
  status: string;
}

const SAMPLE_ROWS: WardrobeSampleRow[] = [
  { id: "1", item: "Obsidian Merino Crewneck", category: "Tops", wears: 18, status: "Available" },
  { id: "2", item: "Tailored Charcoal Trousers", category: "Bottoms", wears: 24, status: "Available" },
  { id: "3", item: "Mineral Teal Linen Overshirt", category: "Outerwear", wears: 9, status: "In Laundry" },
];

const TABLE_COLUMNS: OmniColumn<WardrobeSampleRow>[] = [
  { key: "item", header: "Garment" },
  { key: "category", header: "Category" },
  { key: "wears", header: "Wears", align: "right" },
  { key: "status", header: "Availability" },
];

export default function DesignSystemShowcasePage() {
  const { resolvedTheme, updatePrefs } = useOmniAdapt();
  const [activeNav, setActiveNav] = useState("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectVal, setSelectVal] = useState("casual");
  const [switchVal, setSwitchVal] = useState(true);
  const [toolStatus, setToolStatus] = useState<"pending_confirmation" | "executed" | "rejected">("pending_confirmation");
  const [showUndo, setShowUndo] = useState(true);

  const navItems = useMemo(
    () => [
      { id: "overview", label: "Overview", icon: <Compass className="h-4 w-4" /> },
      { id: "closet", label: "OmniCloset", icon: <Shirt className="h-4 w-4" />, badge: 14 },
      { id: "finance", label: "OmniFinance", icon: <Wallet className="h-4 w-4" /> },
      { id: "plan", label: "OmniPlan", icon: <Calendar className="h-4 w-4" />, badge: 3 },
      { id: "canvas", label: "OmniCanvas", icon: <Layers className="h-4 w-4" /> },
    ],
    []
  );

  const chartOption = useMemo(
    () => ({
      xAxis: { type: "category" as const, data: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
      yAxis: { type: "value" as const },
      series: [
        { name: "Wardrobe Utility", type: "line" as const, smooth: true, data: [72, 78, 84, 81, 89, 92, 95] },
        { name: "Plan Readiness", type: "bar" as const, barWidth: 14, data: [65, 70, 82, 79, 88, 84, 91] },
      ],
    }),
    []
  );

  return (
    <div className="min-h-screen bg-[var(--omni-canvas)] text-[var(--omni-text-primary)] p-4 pb-24 md:p-6">
      <div className="mx-auto flex max-w-[1440px] gap-5">
        <OmniSidebar
          items={navItems}
          activeId={activeNav}
          onSelect={setActiveNav}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />

        <main className="flex-1 min-w-0 space-y-6">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-5 py-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[var(--omni-accent-contrast)]">
                OmniFluid · Chromatic Fusion
              </p>
              <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Intelligence, in your element.
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <OmniButton
                variant="secondary"
                size="sm"
                leftIcon={<Command className="h-3.5 w-3.5" />}
                onClick={() => setCmdOpen(true)}
              >
                Command Palette
              </OmniButton>
              <OmniButton
                variant="chromatic"
                size="sm"
                leftIcon={<SunMoon className="h-3.5 w-3.5" />}
                onClick={() =>
                  updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" })
                }
              >
                {resolvedTheme === "dark" ? "Switch to Light" : "Switch to Dark"}
              </OmniButton>
            </div>
          </header>

          {/* Brand Swatches + Hero Bento */}
          <OmniBentoGrid>
            <OmniCard className="md:col-span-6 xl:col-span-8" chromaticSurface>
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--omni-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--omni-accent-contrast)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Chromatic Fusion Palette
                  </span>
                  <h2 className="font-display text-xl font-bold">
                    Expressive by design. Intelligent by nature.
                  </h2>
                  <p className="max-w-lg text-sm text-[var(--omni-text-secondary)]">
                    Built on Obsidian, Graphite, Pearl, Fusion Violet, Solar Copper,
                    Mineral Teal, Electric Cobalt, Silver Lavender, and Soft Olive.
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <OmniButton variant="primary">Explore intelligence</OmniButton>
                    <OmniButton variant="secondary" onClick={() => setModalOpen(true)}>
                      Open Modal
                    </OmniButton>
                    <OmniButton variant="tonal" onClick={() => setDrawerOpen(true)}>
                      Open Drawer
                    </OmniButton>
                  </div>
                </div>
                <ChromaticPrismVisual className="h-32 w-full max-w-[260px] shrink-0" />
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2.5 sm:grid-cols-9">
                {PALETTE_SWATCHES.map((s) => (
                  <div key={s.name} className="flex flex-col gap-1">
                    <div
                      className="h-10 rounded-[12px] border border-[var(--omni-border)]"
                      style={{ backgroundColor: s.hex }}
                    />
                    <span className="truncate text-[11px] font-medium text-[var(--omni-text-primary)]">
                      {s.name}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--omni-text-muted)]">
                      {s.hex}
                    </span>
                  </div>
                ))}
              </div>
            </OmniCard>

            <div className="flex flex-col gap-[var(--omni-space-gap)] md:col-span-6 xl:col-span-4">
              <OmniMetricCard
                label="Monthly Budget Remaining"
                value="₹18,450"
                delta="+12.4%"
                tone="teal"
                accent="teal"
              />
              <OmniMetricCard
                label="Wardrobe Readiness Score"
                value="94 / 100"
                delta="Optimal"
                tone="violet"
                accent="violet"
              />
              <OmniMetricCard
                label="Upcoming Events"
                value="3 Today"
                delta="1 Formal"
                tone="copper"
                accent="copper"
              />
            </div>
          </OmniBentoGrid>

          {/* OmniAdapt Controls */}
          <OmniAdaptControls />

          {/* Charts + AI + Timeline */}
          <OmniBentoGrid>
            <OmniCard accent="cobalt" className="md:col-span-6 xl:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-bold">
                  OmniInsights · Cross-Module Velocity
                </h3>
                <OmniDropdownMenu
                  trigger={
                    <OmniIconButton label="Chart options" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </OmniIconButton>
                  }
                  items={[
                    { id: "7d", label: "Last 7 days", shortcut: "7D", onSelect: () => {} },
                    { id: "30d", label: "Last 30 days", shortcut: "30D", onSelect: () => {} },
                  ]}
                />
              </div>
              <OmniChart option={chartOption} height={240} />
            </OmniCard>

            <OmniCard accent="violet" className="flex flex-col gap-4 md:col-span-6 xl:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">OP AI Components</h3>
                <OmniAIStateIndicator state="analyzing" />
              </div>
              <OmniAIConversationBubble
                role="user"
                content="Check if my evening dinner fits the rain forecast and budget."
              />
              <OmniAIConversationBubble
                role="assistant"
                modelLabel="OmniLink"
                content="Light rain expected at 19:30. Paired your Mineral Teal Overshirt with waterproof Chelsea boots."
              />
              <OmniToolExecutionCard
                toolName="planning.add_umbrella_reminder"
                summary="Add 18:45 departure reminder with umbrella check."
                status={toolStatus}
                onApprove={() => setToolStatus("executed")}
                onReject={() => setToolStatus("rejected")}
              />
            </OmniCard>
          </OmniBentoGrid>

          {/* Forms, Tabs, DataTable */}
          <OmniBentoGrid>
            <OmniCard accent="teal" className="space-y-4 md:col-span-6 xl:col-span-5">
              <h3 className="font-display text-base font-bold">Form Controls & Tabs</h3>
              <OmniTextField
                label="Wardrobe Item Name"
                placeholder="e.g. Obsidian Merino Crewneck"
                hint="Stored privately in your OmniCloset."
              />
              <OmniSelect
                label="Primary Occasion"
                value={selectVal}
                onValueChange={setSelectVal}
                options={[
                  { value: "casual", label: "Smart Casual" },
                  { value: "formal", label: "Executive Formal" },
                  { value: "athletic", label: "Athletic & Travel" },
                ]}
              />
              <OmniSwitch
                label="Weather-Aware Auto-Layering"
                description="Suggest outerwear when rain probability > 40%."
                checked={switchVal}
                onCheckedChange={setSwitchVal}
              />
              <OmniTabs
                variant="segmented"
                items={[
                  { value: "all", label: "All", badge: 14, content: <p className="text-xs text-[var(--omni-text-secondary)]">Showing all 14 curated items.</p> },
                  { value: "tops", label: "Tops", badge: 4, content: <p className="text-xs text-[var(--omni-text-secondary)]">Showing 4 tops.</p> },
                  { value: "outer", label: "Outerwear", badge: 2, content: <p className="text-xs text-[var(--omni-text-secondary)]">Showing 2 outerwear pieces.</p> },
                ]}
              />
            </OmniCard>

            <OmniCard accent="copper" className="space-y-4 md:col-span-6 xl:col-span-7">
              <h3 className="font-display text-base font-bold">Sortable Data Table</h3>
              <OmniDataTable rows={SAMPLE_ROWS} columns={TABLE_COLUMNS} />
              <OmniExpandablePanel
                title="Methodology & Scoring Weights"
                subtitle="Deterministic wear rotation & weather fit"
              >
                Every recommendation combines temperature comfort (40%), occasion dress code (35%), and wear-rotation freshness (25%).
              </OmniExpandablePanel>
            </OmniCard>
          </OmniBentoGrid>

          {/* Timeline, Drag & Drop, Media, Feedback */}
          <OmniBentoGrid>
            <OmniCard accent="teal" className="space-y-4 md:col-span-6 xl:col-span-4">
              <h3 className="font-display text-base font-bold">OmniPlan Timeline</h3>
              <OmniCalendarStrip
                days={[
                  { key: "mon", weekday: "Mon", dateNum: "08", hasEvent: true },
                  { key: "tue", weekday: "Tue", dateNum: "09", hasEvent: true },
                  { key: "wed", weekday: "Wed", dateNum: "10" },
                  { key: "thu", weekday: "Thu", dateNum: "11", hasEvent: true },
                  { key: "fri", weekday: "Fri", dateNum: "12" },
                  { key: "sat", weekday: "Sat", dateNum: "13" },
                  { key: "sun", weekday: "Sun", dateNum: "14" },
                ]}
              />
              <OmniTimeline
                entries={[
                  { id: "1", time: "09:30", title: "Architecture Review", category: "OmniPlan · Formal", accent: "violet" },
                  { id: "2", time: "18:45", title: "Metro to Indiranagar", category: "OmniTransit · 24m", accent: "teal" },
                  { id: "3", time: "20:00", title: "Budget Reconciliation", category: "OmniFinance", accent: "copper" },
                ]}
              />
            </OmniCard>

            <OmniCard accent="violet" className="space-y-4 md:col-span-6 xl:col-span-4">
              <h3 className="font-display text-base font-bold">OmniCanvas Drag & Drop</h3>
              <OmniDragCanvas
                initialWidgets={[
                  { id: "w1", title: "OP AI Brief", module: "Intelligence", accentHex: "#7265E8" },
                  { id: "w2", title: "Cashflow Pulse", module: "OmniFinance", accentHex: "#E99B62" },
                  { id: "w3", title: "Outfit Studio", module: "OmniStudio", accentHex: "#268E82" },
                  { id: "w4", title: "Transit ETA", module: "OmniTransit", accentHex: "#4275D9" },
                ]}
              />
              <OmniFileUploader />
            </OmniCard>

            <OmniCard accent="cobalt" className="space-y-4 md:col-span-12 xl:col-span-4">
              <h3 className="font-display text-base font-bold">Gallery & States</h3>
              <OmniImageGallery
                assets={[
                  { id: "g1", title: "Fusion Indigo Jacket", subtitle: "Outerwear", swatch: "#4275D9" },
                  { id: "g2", title: "Mineral Overshirt", subtitle: "Tops", swatch: "#268E82" },
                  { id: "g3", title: "Solar Knit Polo", subtitle: "Tops", swatch: "#E99B62" },
                ]}
              />
              <OmniProgressBar label="Wardrobe Indexing" value={78} />
              <div className="flex gap-2">
                <OmniSkeleton className="h-6 w-24" />
                <OmniSkeleton className="h-6 flex-1" />
              </div>
              <OmniStateBanner
                kind="success"
                title="Preferences Synced"
                description="OmniAdapt tokens applied across Dark & Light surfaces."
              />
              <OmniStateBanner
                kind="empty"
                title="No Pending Laundry"
                description="All 14 garments are currently available."
              />
              <OmniStateBanner
                kind="error"
                title="Provider Unconfigured"
                description="Live retail API keys are not set; showing local catalog."
              />
              {showUndo && (
                <OmniUndoBar
                  message="Archived 1 outfit draft"
                  onUndo={() => setShowUndo(false)}
                  onDismiss={() => setShowUndo(false)}
                />
              )}
            </OmniCard>
          </OmniBentoGrid>
        </main>
      </div>

      {/* Mobile Navigation Dock */}
      <div className="fixed bottom-3 left-3 right-3 z-40 md:hidden">
        <OmniMobileDock items={navItems} activeId={activeNav} onSelect={setActiveNav} />
      </div>

      {/* Overlays */}
      <OmniCommandPalette
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        items={[
          {
            id: "toggle-theme",
            label: "Toggle Dark / Light Theme",
            group: "OmniAdapt",
            onSelect: () =>
              updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" }),
          },
          {
            id: "open-modal",
            label: "Open Sample Modal",
            group: "Overlays",
            onSelect: () => setModalOpen(true),
          },
          {
            id: "open-drawer",
            label: "Open Sample Drawer",
            group: "Overlays",
            onSelect: () => setDrawerOpen(true),
          },
        ]}
      />

      <OmniModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Confirm Wardrobe Action"
        description="Accessible Radix Dialog with Chromatic Fusion styling."
        footer={
          <>
            <OmniButton variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </OmniButton>
            <OmniButton variant="primary" onClick={() => setModalOpen(false)}>
              Confirm
            </OmniButton>
          </>
        }
      >
        <p className="text-sm text-[var(--omni-text-secondary)]">
          Keyboard focus is trapped inside this modal and Escape closes it cleanly.
        </p>
      </OmniModal>

      <OmniDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="OmniTwin Quick Inspector"
      >
        <p className="text-sm text-[var(--omni-text-secondary)]">
          Responsive drawer: slides from the right on desktop and from the bottom on mobile screens.
        </p>
      </OmniDrawer>
    </div>
  );
}
