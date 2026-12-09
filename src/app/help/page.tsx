import type { Metadata } from "next";
import { PublicShell } from "@/components/public/PublicShell";
import { OmniExpandablePanel } from "@/components/omnifluid";

export const metadata: Metadata = {
  title: "Help Center — omniXperience",
  description: "Frequently asked questions about omniXperience.",
};

const FAQS = [
  {
    q: "Does omniXperience work without external AI API keys?",
    a: "Yes. Every core calculation (budgets, readiness, transit estimates, and wardrobe matching) has a deterministic offline fallback.",
  },
  {
    q: "How is Demo Mode separated from my account?",
    a: "Demo Mode is explicitly labeled and isolated from authenticated FastAPI user accounts.",
  },
  {
    q: "Can I skip optional permissions during onboarding?",
    a: "Yes. Location, AI memory, and notification preferences are optional and can be skipped or changed later.",
  },
];

export default function HelpPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[860px] space-y-6 px-4 py-12 md:px-8">
        <h1 className="font-display text-3xl font-extrabold">Help Center</h1>
        <div className="space-y-3">
          {FAQS.map((f, idx) => (
            <OmniExpandablePanel key={f.q} title={f.q} defaultOpen={idx === 0}>
              {f.a}
            </OmniExpandablePanel>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
