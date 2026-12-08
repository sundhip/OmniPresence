"use client";

import React, { useState } from "react";
import { Compass, Layers, Shirt, Sparkles, Wallet } from "lucide-react";
import { useOmniAdapt } from "@/context/OmniAdaptContext";
import { OmniButton, OmniCard } from "@/components/omnifluid";
import {
  OmniArrange,
  OmniAssemble,
  OmniBloom,
  OmniChromatic,
  OmniCompare,
  OmniConnect,
  OmniCount,
  OmniDock,
  OmniExplore,
  OmniFlow,
  OmniFocus,
  OmniGraph,
  OmniLife,
  OmniLifeState,
  OmniMorph,
  OmniMotionProvider,
  OmniPulse,
  OmniReveal,
  OmniRipple,
  OmniScan,
  OmniSkeletonMotion,
  OmniSnap,
  OmniStack,
  OmniSuccess,
  OmniSync,
  OmniTheme,
  OmniTimelineMotion,
  OmniUndo,
  OmniVoice,
  OmniWeather,
} from "@/components/omnimotion";

const MORPH_ITEMS = [
  {
    id: "op-ai",
    title: "OP AI",
    subtitle: "Connected intelligence workspace.",
    accentHex: "#7265E8",
    badgeShape: "circle" as const,
    detail: "Shared-element morphing preserves spatial context when expanding an OP AI card into a workspace.",
  },
  {
    id: "closet",
    title: "Closet",
    subtitle: "14 cataloged garments",
    accentHex: "#268E82",
    badgeShape: "squircle" as const,
    detail: "Inspect garment embeddings, laundry availability, and wear frequency without losing your place.",
  },
  {
    id: "studio",
    title: "Studio",
    subtitle: "Outfit composition",
    accentHex: "#E99B62",
    badgeShape: "squircle" as const,
    detail: "Weather-aware outfit assembly with deterministic fit and rotation scoring.",
  },
];

export default function MotionPlaygroundPage() {
  const { prefs, resolvedTheme, updatePrefs } = useOmniAdapt();
  const [dockTab, setDockTab] = useState("ai");
  const [lifeState, setLifeState] = useState<OmniLifeState>("thinking");
  const [arrangeItems, setArrangeItems] = useState([
    { id: "a", label: "OmniCloset", tag: "Wardrobe" },
    { id: "b", label: "OmniFinance", tag: "Budgets" },
    { id: "c", label: "OmniPlan", tag: "Calendar" },
  ]);
  const [bloomOpen, setBloomOpen] = useState(false);
  const [flowStep, setFlowStep] = useState(1);
  const [scanning, setScanning] = useState(true);
  const [assembled, setAssembled] = useState(true);
  const [metricVal, setMetricVal] = useState(18450);
  const [stack, setStack] = useState([
    { id: "n1", title: "Rain Alert", body: "45% rain probability at 19:00." },
    { id: "n2", title: "Budget Check", body: "Wardrobe spend under monthly target." },
  ]);
  const [focused, setFocused] = useState(true);
  const [graphActive, setGraphActive] = useState(true);
  const [undoVisible, setUndoVisible] = useState(true);
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "synced" | "error">("syncing");
  const [chromaticHex, setChromaticHex] = useState("#7265E8");
  const [weatherCond, setWeatherCond] = useState<"clear" | "rain" | "overcast">("clear");
  const [speaking, setSpeaking] = useState(true);
  const [pulseVisible, setPulseVisible] = useState(true);

  return (
    <OmniMotionProvider>
      <OmniTheme
        themeKey={resolvedTheme}
        className="min-h-screen bg-[var(--omni-canvas)] text-[var(--omni-text-primary)] p-4 md:p-8"
      >
        <div className="mx-auto max-w-[1320px] space-y-6">
          {/* Header & Intensity Selector */}
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
                OMNIMOTION / 28 SIGNATURE SYSTEMS
              </p>
              <h1 className="font-display text-2xl font-extrabold">
                OmniMotion Playground
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(["full", "reduced", "none"] as const).map((m) => (
                <OmniButton
                  key={m}
                  size="sm"
                  aria-pressed={prefs.motion === m}
                  variant={prefs.motion === m ? "primary" : "secondary"}
                  onClick={() => updatePrefs({ motion: m })}
                >
                  Motion: {m}
                </OmniButton>
              ))}
              <OmniButton
                size="sm"
                variant="tonal"
                onClick={() =>
                  updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" })
                }
              >
                Theme: {resolvedTheme}
              </OmniButton>
            </div>
          </header>

          {/* 1. OmniMorph & 3. OmniLife */}
          <OmniCard accent="violet" className="space-y-4">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
              1. OMNIMORPH &amp; 3. OMNILIFE
            </p>
            <OmniMorph items={MORPH_ITEMS} />
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-4">
              <div className="flex items-center gap-4">
                <OmniLife state={lifeState} />
                <div>
                  <p className="font-display text-sm font-bold">OmniLife</p>
                  <p className="text-xs text-[var(--omni-text-muted)]">
                    State-dependent intelligence core ({lifeState})
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["idle", "thinking", "retrieving", "executing_tool", "complete"] as OmniLifeState[]).map((s) => (
                  <OmniButton
                    key={s}
                    size="sm"
                    variant={lifeState === s ? "primary" : "ghost"}
                    onClick={() => setLifeState(s)}
                  >
                    {s}
                  </OmniButton>
                ))}
              </div>
            </div>
          </OmniCard>

          {/* 2. OmniDock, 4. OmniArrange, 5. OmniBloom, 6. OmniFlow */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <OmniCard accent="cobalt" className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                2. OMNIDOCK &amp; 6. OMNIFLOW
              </p>
              <OmniDock
                activeId={dockTab}
                onSelect={(id) => {
                  setDockTab(id);
                  setFlowStep((s) => s + 1);
                }}
                items={[
                  { id: "ai", label: "OP AI", icon: <Sparkles className="h-3.5 w-3.5" /> },
                  { id: "closet", label: "Closet", icon: <Shirt className="h-3.5 w-3.5" /> },
                  { id: "finance", label: "Finance", icon: <Wallet className="h-3.5 w-3.5" /> },
                  { id: "plan", label: "Plan", icon: <Compass className="h-3.5 w-3.5" /> },
                ]}
              />
              <OmniFlow routeKey={`${dockTab}-${flowStep}`}>
                <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-4 text-sm">
                  Active Workspace View: <strong className="uppercase">{dockTab}</strong>
                </div>
              </OmniFlow>
            </OmniCard>

            <OmniCard accent="teal" className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                  4. OMNIARRANGE &amp; 5. OMNIBLOOM
                </p>
                <div className="flex gap-2">
                  <OmniButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setArrangeItems((prev) => [...prev].reverse())}
                  >
                    Reverse FLIP
                  </OmniButton>
                  <OmniButton
                    size="sm"
                    variant="tonal"
                    onClick={() => setBloomOpen((o) => !o)}
                  >
                    Bloom Menu
                  </OmniButton>
                </div>
              </div>
              <OmniArrange items={arrangeItems} />
              <OmniBloom
                open={bloomOpen}
                items={[
                  { id: "1", label: "Pin to OmniCanvas" },
                  { id: "2", label: "Inspect Telemetry" },
                ]}
                onSelect={() => setBloomOpen(false)}
              />
            </OmniCard>
          </div>

          {/* 7. OmniSnap, 8. OmniRipple, 9. OmniScan, 10. OmniAssemble */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <OmniCard accent="copper" className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                7. OMNISNAP, 8. OMNIRIPPLE &amp; 9. OMNISCAN
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <OmniSnap>
                  <div className="inline-flex items-center gap-2 rounded-[14px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] px-4 py-2.5 text-xs font-semibold">
                    <Layers className="h-3.5 w-3.5 text-[#E99B62]" />
                    Drag &amp; Snap Tile
                  </div>
                </OmniSnap>
                <OmniRipple
                  onClick={() => setScanning((s) => !s)}
                  className="rounded-[14px] bg-[#7265E8] px-4 py-2.5 text-xs font-semibold text-white"
                >
                  {scanning ? "Pause OmniScan" : "Resume OmniScan"}
                </OmniRipple>
              </div>
              <OmniScan scanning={scanning} />
            </OmniCard>

            <OmniCard accent="teal" className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                  10. OMNIASSEMBLE &amp; 11. OMNICOUNT
                </p>
                <div className="flex gap-2">
                  <OmniButton size="sm" variant="secondary" onClick={() => setAssembled((a) => !a)}>
                    Toggle Outfit
                  </OmniButton>
                  <OmniButton size="sm" variant="tonal" onClick={() => setMetricVal((v) => v + 1250)}>
                    +₹1,250
                  </OmniButton>
                </div>
              </div>
              <OmniAssemble
                assembled={assembled}
                slots={[
                  { role: "Top", item: "Merino Knit", color: "#7265E8" },
                  { role: "Bottom", item: "Wool Trousers", color: "#268E82" },
                  { role: "Shoes", item: "Chelsea Boots", color: "#E99B62" },
                ]}
              />
              <div className="text-xl">
                Budget: <OmniCount value={metricVal} prefix="₹" />
              </div>
            </OmniCard>
          </div>

          {/* 12-21 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <OmniCard className="space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                12. REVEAL, 13. STACK &amp; 14. FOCUS
              </p>
              <OmniReveal>
                <OmniFocus focused={focused}>
                  <div className="rounded-[12px] border border-[var(--omni-border)] p-3 text-xs">
                    Focus State: {focused ? "Active" : "Dimmed"}
                  </div>
                </OmniFocus>
              </OmniReveal>
              <OmniButton size="sm" variant="ghost" onClick={() => setFocused((f) => !f)}>
                Toggle Focus
              </OmniButton>
              <OmniStack
                items={stack}
                onDismiss={(id) => setStack((s) => s.filter((i) => i.id !== id))}
              />
            </OmniCard>

            <OmniCard className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                  15. GRAPH, 16. SUCCESS, 17. UNDO
                </p>
                <OmniButton size="sm" variant="ghost" onClick={() => setGraphActive((g) => !g)}>
                  Replay
                </OmniButton>
              </div>
              <OmniGraph active={graphActive} />
              <OmniSuccess active label="Schema Verified" />
              <OmniUndo
                visible={undoVisible}
                label="Archived 1 note"
                onUndo={() => setUndoVisible(false)}
              />
            </OmniCard>

            <OmniChromatic accentHex={chromaticHex} className="rounded-[18px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-5 space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                18. SYNC, 19. SKELETON, 21. CHROMATIC
              </p>
              <div className="flex flex-wrap gap-2">
                <OmniSync status={syncStatus} />
                <OmniButton
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setSyncStatus((s) => (s === "syncing" ? "synced" : "syncing"))
                  }
                >
                  Toggle Sync
                </OmniButton>
              </div>
              <OmniSkeletonMotion className="h-7 w-full" />
              <div className="flex gap-2">
                {["#7265E8", "#268E82", "#E99B62", "#4275D9"].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Set chromatic accent ${hex}`}
                    onClick={() => setChromaticHex(hex)}
                    className="h-6 w-6 rounded-full border border-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </OmniChromatic>
          </div>

          {/* 22-28 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <OmniCard className="space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                22. CONNECT, 23. WEATHER, 24. VOICE, 25. TIMELINE
              </p>
              <OmniConnect source="OmniPlan" target="OmniStudio" active />
              <div className="grid grid-cols-2 gap-3">
                <OmniWeather condition={weatherCond} tempC={24} />
                <div className="flex flex-col items-start justify-between rounded-[15px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-4">
                  <OmniVoice speaking={speaking} />
                  <div className="flex gap-1.5">
                    <OmniButton size="sm" variant="ghost" onClick={() => setSpeaking((s) => !s)}>
                      Voice
                    </OmniButton>
                    <OmniButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setWeatherCond((c) => (c === "clear" ? "rain" : "clear"))
                      }
                    >
                      Weather
                    </OmniButton>
                  </div>
                </div>
              </div>
              <OmniTimelineMotion
                entries={[
                  { id: "1", time: "09:00", title: "Morning Briefing" },
                  { id: "2", time: "14:00", title: "Design Review" },
                ]}
              />
            </OmniCard>

            <OmniCard className="space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-text-muted)]">
                26. EXPLORE, 27. COMPARE &amp; 28. PULSE
              </p>
              <OmniExplore
                items={[
                  { id: "e1", title: "Obsidian Coat", swatch: "#20232F" },
                  { id: "e2", title: "Teal Overshirt", swatch: "#268E82" },
                  { id: "e3", title: "Copper Knit", swatch: "#E99B62" },
                ]}
              />
              <OmniCompare
                beforeLabel="Original"
                afterLabel="Styled"
                beforeContent={<span className="text-xs text-[var(--omni-text-muted)]">Casual Tee</span>}
                afterContent={<span className="text-xs font-semibold text-[#7265E8]">Layered Blazer Look</span>}
              />
              <OmniPulse
                visible={pulseVisible}
                message="OP Pulse: Pack an umbrella for your 19:00 commute."
                onAction={() => setPulseVisible(false)}
              />
            </OmniCard>
          </div>
        </div>
      </OmniTheme>
    </OmniMotionProvider>
  );
}
