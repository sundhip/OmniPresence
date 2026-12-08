import type { Metadata } from "next";
import { PublicShell } from "@/components/public/PublicShell";
import { OmniCard } from "@/components/omnifluid";

export const metadata: Metadata = {
  title: "Privacy Policy — omniXperience",
  description: "How omniXperience handles user data, consents, and account deletion.",
};

export default function PrivacyPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[860px] space-y-6 px-4 py-12 md:px-8">
        <h1 className="font-display text-3xl font-extrabold">Privacy Policy</h1>
        <OmniCard accent="cobalt" className="space-y-4 text-sm leading-relaxed text-[var(--omni-text-secondary)]">
          <p>
            omniXperience processes your wardrobe, financial, planning, and preference records
            strictly to power your personal workspace. We do not sell personal data or use your
            private records to train third-party advertising models.
          </p>
          <p>
            Optional features such as location-aware weather/transit and AI memory require
            explicit consent during onboarding or in your OmniTwin settings and can be revoked
            at any time.
          </p>
          <p>
            You may permanently delete your account and associated user-scoped records via
            <code className="mx-1 font-mono text-xs">DELETE /api/v1/identity/auth/me</code>.
          </p>
        </OmniCard>
      </div>
    </PublicShell>
  );
}
