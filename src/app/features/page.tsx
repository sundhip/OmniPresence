import type { Metadata } from "next";
import { PublicShell } from "@/components/public/PublicShell";
import { OmniBentoGrid, OmniCard } from "@/components/omnifluid";

export const metadata: Metadata = {
  title: "Features — omniXperience",
  description: "Explore the 18 interconnected systems of the omniXperience personal intelligence ecosystem.",
};

const FEATURES = [
  { name: "OP AI", accent: "violet" as const, desc: "Multimodal personal assistant with allowlisted tool calling and deterministic offline fallbacks." },
  { name: "OmniCloset", accent: "teal" as const, desc: "Digital wardrobe with FashionCLIP classification, dominant color extraction, and laundry status." },
  { name: "OmniStudio", accent: "copper" as const, desc: "Weather-aware outfit composition, occasion matching, and rotation scoring." },
  { name: "OmniFinance", accent: "copper" as const, desc: "Integer minor-unit expense tracking, budgets, and purchase necessity checks." },
  { name: "OmniMarket", accent: "cobalt" as const, desc: "Provider-abstracted catalog search with wardrobe redundancy and budget context." },
  { name: "OmniPlan & OmniTransit", accent: "teal" as const, desc: "Semantic event dress-code inference, readiness checklists, and multi-modal departure planning." },
  { name: "OmniMemory", accent: "cobalt" as const, desc: "Personal notes, documents, and study sessions indexed for semantic retrieval." },
  { name: "OmniTwin & OP Pulse", accent: "violet" as const, desc: "Editable digital twin with explicit consent controls and proactive context reminders." },
];

export default function FeaturesPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[1320px] space-y-10 px-4 py-12 md:px-8">
        <div className="space-y-3">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
            Ecosystem Capabilities
          </p>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
            Eighteen systems. One shared intelligence.
          </h1>
          <p className="max-w-2xl text-sm text-[var(--omni-text-secondary)]">
            Every module reads from and contributes to your consented personal context graph.
          </p>
        </div>

        <OmniBentoGrid>
          {FEATURES.map((f) => (
            <OmniCard key={f.name} accent={f.accent} className="md:col-span-3 xl:col-span-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{f.name}</h2>
              <p className="text-sm text-[var(--omni-text-secondary)]">{f.desc}</p>
            </OmniCard>
          ))}
        </OmniBentoGrid>
      </div>
    </PublicShell>
  );
}
