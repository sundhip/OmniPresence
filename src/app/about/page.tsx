import type { Metadata } from "next";
import { PublicShell } from "@/components/public/PublicShell";
import { OmniCard } from "@/components/omnifluid";

export const metadata: Metadata = {
  title: "About — omniXperience",
  description: "The engineering and design philosophy behind omniXperience.",
};

export default function AboutPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[960px] space-y-8 px-4 py-12 md:px-8">
        <div className="space-y-3">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
            About omniXperience
          </p>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
            Built for coherent everyday decisions.
          </h1>
        </div>

        <OmniCard accent="violet" className="space-y-4 text-sm leading-relaxed text-[var(--omni-text-secondary)]">
          <p>
            omniXperience began as an effort to unify fragmented personal tools — wardrobe
            planning, budgeting, calendars, transit, and personal notes — into a single
            architecture where decisions respect real constraints.
          </p>
          <p>
            We pair specialized open-weight vision and language models with deterministic
            calculation engines for money, dates, and distances so recommendations remain
            explainable, grounded in your actual data, and functional offline.
          </p>
        </OmniCard>
      </div>
    </PublicShell>
  );
}
