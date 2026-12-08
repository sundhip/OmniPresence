"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Compass,
  Layers,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { PublicShell } from "@/components/public/PublicShell";
import {
  OmniAdaptControls,
  OmniBentoGrid,
  OmniButton,
  OmniCard,
  OmniSwitch,
  omniButtonClasses,
} from "@/components/omnifluid";
import {
  OmniAssemble,
  OmniChromatic,
  OmniConnect,
  OmniDock,
  OmniLife,
  OmniLifeState,
  OmniPulse,
  OmniScan,
} from "@/components/omnimotion";

const ECOSYSTEM_MODULES = [
  {
    id: "op-ai",
    label: "OP AI",
    hex: "#7265E8",
    icon: <Sparkles className="h-3.5 w-3.5" />,
    summary: "Multimodal personal intelligence assistant with verified tool execution and deterministic fallbacks.",
  },
  {
    id: "closet",
    label: "OmniCloset",
    hex: "#268E82",
    icon: <Shirt className="h-3.5 w-3.5" />,
    summary: "Digital wardrobe with FashionCLIP classification, dominant color extraction, and laundry tracking.",
  },
  {
    id: "finance",
    label: "OmniFinance",
    hex: "#E99B62",
    icon: <Wallet className="h-3.5 w-3.5" />,
    summary: "Integer minor-unit expense tracking, monthly budgets, and purchase necessity analysis.",
  },
  {
    id: "plan",
    label: "OmniPlan",
    hex: "#4275D9",
    icon: <Calendar className="h-3.5 w-3.5" />,
    summary: "Event understanding, dress-code inference, readiness checklists, and multi-modal OmniTransit.",
  },
  {
    id: "memory",
    label: "OmniMemory",
    hex: "#C9C4E7",
    icon: <Layers className="h-3.5 w-3.5" />,
    summary: "Personal notes, study sessions, and structured knowledge indexed for semantic retrieval.",
  },
];

export default function LandingPage() {
  const [heroState, setHeroState] = useState<OmniLifeState>("thinking");
  const [activeModule, setActiveModule] = useState("op-ai");
  const [scanningDemo, setScanningDemo] = useState(false);
  const [twinMemoryConsent, setTwinMemoryConsent] = useState(true);
  const [twinVisualConsent, setTwinVisualConsent] = useState(false);

  const selectedMod =
    ECOSYSTEM_MODULES.find((m) => m.id === activeModule) || ECOSYSTEM_MODULES[0];

  return (
    <PublicShell>
      <div className="mx-auto max-w-[1320px] space-y-20 px-4 py-12 md:px-8 md:py-16">
        {/* Section 1 — Hero */}
        <section aria-labelledby="hero-heading">
          <OmniBentoGrid className="items-stretch">
            <OmniCard
              chromaticSurface
              className="flex flex-col justify-between gap-8 md:col-span-6 xl:col-span-7 p-7 md:p-10"
            >
              <div className="space-y-5">
                <span className="inline-flex items-center gap-2 rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] px-3.5 py-1 text-xs font-semibold text-[var(--omni-accent-contrast)]">
                  omniXperience · Personal Intelligence Ecosystem
                </span>
                <h1
                  id="hero-heading"
                  className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl"
                >
                  One Intelligence.{" "}
                  <span className="bg-gradient-to-r from-[#7265E8] via-[#4275D9] to-[#268E82] bg-clip-text text-transparent">
                    Infinite Experiences.
                  </span>
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-[var(--omni-text-secondary)]">
                  omniXperience connects your wardrobe, finances, calendar plans,
                  daily transit, and personal knowledge through one unified
                  intelligence layer — built for calm clarity, not noisy dashboards.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className={omniButtonClasses({ size: "lg", variant: "chromatic" })}
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login?demo=1"
                  className={omniButtonClasses({ size: "lg", variant: "secondary" })}
                >
                  Explore Demo
                </Link>
              </div>
            </OmniCard>

            {/* Interactive OP AI Preview */}
            <OmniCard
              elevated
              accent="violet"
              className="flex flex-col justify-between gap-6 md:col-span-6 xl:col-span-5 p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <OmniLife state={heroState} size={48} />
                  <div>
                    <p className="font-display text-sm font-bold">
                      OP AI Intelligence Core
                    </p>
                    <p className="text-xs text-[var(--omni-text-muted)]">
                      State: {heroState.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--omni-teal-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--omni-teal)]">
                  Live Preview
                </span>
              </div>

              <div className="space-y-3 rounded-[15px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-4 text-xs">
                <p className="font-medium text-[var(--omni-text-primary)]">
                  &ldquo;Prepare my outfit, metro departure, and budget check for tonight&apos;s review.&rdquo;
                </p>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-[10px] bg-[var(--omni-surface-elevated)] p-2.5">
                    <p className="text-[10px] text-[var(--omni-text-muted)]">OmniStudio</p>
                    <p className="font-semibold">Merino + Blazer</p>
                  </div>
                  <div className="rounded-[10px] bg-[var(--omni-surface-elevated)] p-2.5">
                    <p className="text-[10px] text-[var(--omni-text-muted)]">OmniTransit</p>
                    <p className="font-semibold">Leave 18:15</p>
                  </div>
                  <div className="rounded-[10px] bg-[var(--omni-surface-elevated)] p-2.5">
                    <p className="text-[10px] text-[var(--omni-text-muted)]">OmniFinance</p>
                    <p className="font-semibold">Within Budget</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["idle", "thinking", "retrieving", "executing_tool", "complete"] as OmniLifeState[]).map(
                  (st) => (
                    <OmniButton
                      key={st}
                      size="sm"
                      variant={heroState === st ? "primary" : "ghost"}
                      onClick={() => setHeroState(st)}
                    >
                      {st.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                    </OmniButton>
                  )
                )}
              </div>
            </OmniCard>
          </OmniBentoGrid>
        </section>

        {/* Section 2 — Connected Intelligence Ecosystem */}
        <section aria-labelledby="ecosystem-heading" className="space-y-6">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
              02 · Connected Ecosystem
            </p>
            <h2 id="ecosystem-heading" className="font-display text-2xl font-bold sm:text-3xl">
              Every module shares one context graph.
            </h2>
          </div>

          <OmniDock
            activeId={activeModule}
            onSelect={setActiveModule}
            items={ECOSYSTEM_MODULES.map((m) => ({
              id: m.id,
              label: m.label,
              icon: m.icon,
            }))}
          />

          <OmniChromatic
            accentHex={selectedMod.hex}
            className="rounded-[18px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-6"
          >
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold">{selectedMod.label}</h3>
                <p className="max-w-2xl text-sm text-[var(--omni-text-secondary)]">
                  {selectedMod.summary}
                </p>
              </div>
              <Link
                href="/features"
                className={omniButtonClasses({ variant: "secondary", size: "sm" })}
              >
                Explore Capabilities
              </Link>
            </div>
          </OmniChromatic>
        </section>

        {/* Section 3 — Intelligent Wardrobe (Explicitly Labeled Sample Demo) */}
        <section aria-labelledby="wardrobe-heading">
          <OmniCard accent="teal" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-teal)]">
                  03 · Intelligent Wardrobe
                </p>
                <span className="inline-block rounded-full bg-[var(--omni-teal-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--omni-teal)]">
                  Sample Demonstration
                </span>
                <h2 id="wardrobe-heading" className="mt-2 font-display text-2xl font-bold">
                  OmniCloset &amp; OmniStudio
                </h2>
              </div>
              <OmniButton
                size="sm"
                variant="secondary"
                onClick={() => setScanningDemo((s) => !s)}
              >
                {scanningDemo ? "Show Classified Result" : "Simulate Garment Scan"}
              </OmniButton>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <OmniScan
                scanning={scanningDemo}
                label="Classified: Tops · Merino Crewneck · Charcoal"
              />
              <OmniAssemble
                assembled={!scanningDemo}
                slots={[
                  { role: "Top", item: "Merino Crewneck", color: "#20232F" },
                  { role: "Bottom", item: "Tailored Chinos", color: "#268E82" },
                  { role: "Footwear", item: "Chelsea Boots", color: "#E99B62" },
                ]}
              />
            </div>
          </OmniCard>
        </section>

        {/* Section 4 & 5 — OmniLink & OmniCanvas */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <OmniCard accent="cobalt" className="space-y-4">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-cobalt)]">
              04 · OmniLink Orchestration
            </p>
            <h2 className="font-display text-xl font-bold">
              One request coordinates five domains.
            </h2>
            <p className="text-sm text-[var(--omni-text-secondary)]">
              OmniLink routes intent across validated backend tools without raw
              SQL or unverified side effects.
            </p>
            <div className="space-y-2.5">
              <OmniConnect source="OmniPlan Event" target="OmniStudio Dress Code" active />
              <OmniConnect source="OmniFinance Budget" target="OmniMarket Filter" active />
              <OmniConnect source="OmniTransit Route" target="OP Pulse Departure" active />
            </div>
          </OmniCard>

          <OmniCard accent="violet" className="space-y-4">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
              05 · OmniCanvas
            </p>
            <h2 className="font-display text-xl font-bold">
              Interactive workspaces, not walls of text.
            </h2>
            <p className="text-sm text-[var(--omni-text-secondary)]">
              Instead of static chat replies, OP AI composes actionable cards
              for your budget, outfit slots, and schedule.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-3.5">
                <p className="text-xs text-[var(--omni-text-muted)]">Outfit Readiness</p>
                <p className="omni-tabular font-display text-xl font-bold">94%</p>
              </div>
              <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-3.5">
                <p className="text-xs text-[var(--omni-text-muted)]">Purchase Verdict</p>
                <p className="font-display text-xl font-bold text-[var(--omni-teal)]">
                  Versatile Match
                </p>
              </div>
            </div>
          </OmniCard>
        </section>

        {/* Section 6 & 7 — OmniTwin & OP Pulse */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <OmniCard accent="copper" className="space-y-4">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-copper)]">
              06 · OmniTwin &amp; Consent Controls
            </p>
            <h2 className="font-display text-xl font-bold">
              A digital twin you inspect and control.
            </h2>
            <p className="text-sm text-[var(--omni-text-secondary)]">
              OmniTwin only learns from explicit preferences and feedback you
              approve. Toggle any memory scope at any time.
            </p>
            <div className="space-y-2.5">
              <OmniSwitch
                label="Personalization Memory"
                description="Allow OP AI to remember your preferred fits and color palette."
                checked={twinMemoryConsent}
                onCheckedChange={setTwinMemoryConsent}
              />
              <OmniSwitch
                label="Visual Profile Landmarks"
                description="Opt-in facial undertone & proportion guidance."
                checked={twinVisualConsent}
                onCheckedChange={setTwinVisualConsent}
              />
            </div>
          </OmniCard>

          <OmniCard accent="violet" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
                07 · OP Pulse (Example Insights)
              </p>
              <span className="rounded-full bg-[var(--omni-surface-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--omni-text-muted)]">
                Example
              </span>
            </div>
            <h2 className="font-display text-xl font-bold">
              Proactive nudges grounded in your real schedule.
            </h2>
            <div className="space-y-3">
              <OmniPulse
                visible
                message="Example: Light rain expected at 19:00 — pack an umbrella before leaving."
              />
              <OmniPulse
                visible
                message="Example: You already own 3 charcoal sweaters — review redundancy before buying."
              />
            </div>
          </OmniCard>
        </section>

        {/* Section 8 — Live Theme & Appearance Personalization */}
        <section aria-labelledby="personalization-heading" className="space-y-4">
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
              08 · OmniAdapt
            </p>
            <h2 id="personalization-heading" className="font-display text-2xl font-bold">
              Try live appearance personalization.
            </h2>
          </div>
          <OmniAdaptControls />
        </section>

        {/* Section 9 & 10 — Cross-Platform & Privacy */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <OmniCard accent="teal" className="space-y-3">
            <div className="flex items-center gap-2 text-[var(--omni-teal)]">
              <Smartphone className="h-5 w-5" />
              <span className="font-mono text-xs uppercase tracking-widest">
                09 · Web &amp; Android Continuity
              </span>
            </div>
            <h2 className="font-display text-xl font-bold">
              Shared FastAPI foundation across Web and Android.
            </h2>
            <p className="text-sm text-[var(--omni-text-secondary)]">
              Both the Next.js Web platform and the Flutter Android companion
              are converging onto the same `/api/v1` backend. Full bidirectional
              cross-device delta synchronization is actively being unified and
              will be enabled once end-to-end sync verification is complete.
            </p>
          </OmniCard>

          <OmniCard accent="cobalt" className="space-y-3">
            <div className="flex items-center gap-2 text-[var(--omni-cobalt)]">
              <ShieldCheck className="h-5 w-5" />
              <span className="font-mono text-xs uppercase tracking-widest">
                10 · Privacy &amp; Security
              </span>
            </div>
            <h2 className="font-display text-xl font-bold">
              Fail-closed authentication &amp; full data ownership.
            </h2>
            <p className="text-sm text-[var(--omni-text-secondary)]">
              Passwords are hashed with Argon2id, media is stored in private
              user-scoped buckets, monetary records use deterministic integer
              minor units, and you can permanently delete your account at any
              time via <code className="font-mono text-xs">DELETE /api/v1/identity/auth/me</code>.
            </p>
          </OmniCard>
        </section>

        {/* Section 11 — Final CTA */}
        <section>
          <OmniCard chromaticSurface className="flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
                Ready to experience omniXperience?
              </h2>
              <p className="text-sm text-[var(--omni-text-secondary)]">
                Create your private account or explore the isolated demo workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/signup"
                className={omniButtonClasses({ size: "lg", variant: "chromatic" })}
              >
                Create Account
              </Link>
              <Link
                href="/login?demo=1"
                className={omniButtonClasses({ size: "lg", variant: "secondary" })}
              >
                Explore Demo
              </Link>
            </div>
          </OmniCard>
        </section>
      </div>
    </PublicShell>
  );
}
