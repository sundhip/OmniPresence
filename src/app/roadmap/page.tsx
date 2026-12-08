import type { Metadata } from "next";
import { PublicShell } from "@/components/public/PublicShell";
import { OmniCard } from "@/components/omnifluid";

export const metadata: Metadata = {
  title: "Roadmap — omniXperience",
  description: "Phased engineering roadmap for omniXperience.",
};

const PHASES = [
  { phase: "Phase 0", status: "Completed", detail: "Modular FastAPI monolith, PostgreSQL + pgvector schema, Alembic migrations, fail-closed Argon2id/JWT auth, and private storage." },
  { phase: "Phase 1", status: "Completed", detail: "OmniFluid — Chromatic Fusion design system, OmniAdapt appearance customization, and /design-system showcase." },
  { phase: "Phase 2", status: "Completed", detail: "OmniMotion framework with 28 signature animation systems and /motion-playground." },
  { phase: "Phase 3", status: "In Progress", detail: "Public website, accessible authentication flows, and 7-step progressive onboarding." },
  { phase: "Upcoming", status: "Planned", detail: "Full Web + Android OmniSync convergence, pgvector OmniMemory RAG, OmniCanvas workspaces, and OP Pulse SSE streaming." },
];

export default function RoadmapPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[960px] space-y-8 px-4 py-12 md:px-8">
        <div className="space-y-3">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
            Development Roadmap
          </p>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
            Incremental vertical slices.
          </h1>
        </div>
        <div className="space-y-4">
          {PHASES.map((p) => (
            <OmniCard key={p.phase} accent="teal" className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold">{p.phase}</h2>
                <p className="text-sm text-[var(--omni-text-secondary)]">{p.detail}</p>
              </div>
              <span className="shrink-0 self-start rounded-full bg-[var(--omni-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--omni-accent-contrast)]">
                {p.status}
              </span>
            </OmniCard>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
