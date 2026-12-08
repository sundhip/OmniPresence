import type { Metadata } from "next";
import { PublicShell } from "@/components/public/PublicShell";
import { OmniCard } from "@/components/omnifluid";

export const metadata: Metadata = {
  title: "Terms of Service — omniXperience",
  description: "Terms governing the use of omniXperience.",
};

export default function TermsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[860px] space-y-6 px-4 py-12 md:px-8">
        <h1 className="font-display text-3xl font-extrabold">Terms of Service</h1>
        <OmniCard accent="copper" className="space-y-4 text-sm leading-relaxed text-[var(--omni-text-secondary)]">
          <p>
            omniXperience provides personal organization, style, planning, and budgeting
            assistance as informational decision support. Recommendations do not constitute
            financial, legal, or medical advice.
          </p>
          <p>
            You retain ownership of all content and images you upload. Automated tool actions
            that modify your records require explicit confirmation.
          </p>
        </OmniCard>
      </div>
    </PublicShell>
  );
}
