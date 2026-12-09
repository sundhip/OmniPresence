"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, RotateCcw, Shield, Trash2 } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniAdaptControls,
  OmniBentoGrid,
  OmniButton,
  OmniCard,
  OmniModal,
  OmniSelect,
  OmniStateBanner,
  OmniSwitch,
  OmniTabs,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniChromatic, OmniGraph, OmniReveal } from "@/components/omnimotion";

interface TwinOverviewData {
  profile: { display_name: string | null; location: string | null; timezone_name: string };
  preferences: {
    primary_style: string | null;
    preferred_fit: string | null;
    currency: string;
    theme_mode: string;
  };
  attributes: {
    id: string;
    namespace: string;
    key: string;
    value_json: Record<string, unknown>;
    updated_at: string;
  }[];
  memories: { id: string; category: string; summary: string; source: string; confidence: number }[];
  feedback_history: { id: string; entity_type: string; signal: string; created_at: string }[];
  consents: { id: string; consent_type: string; granted: boolean }[];
}

export default function OmniTwinPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  const [primaryStyle, setPrimaryStyle] = useState("Minimalist");
  const [preferredFit, setPreferredFit] = useState("Tailored");
  const [goalText, setGoalText] = useState("");
  const [travelPref, setTravelPref] = useState("Metro");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/+$/, "");

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
    }
  }, []);

  const overviewQ = useQuery({
    queryKey: ["omnitwin", "overview"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/personalization/twin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load OmniTwin");
      return (await res.json()) as { data: TwinOverviewData };
    },
    enabled: hasAuth && Boolean(token),
  });

  useEffect(() => {
    const pref = overviewQ.data?.data.preferences;
    if (pref?.primary_style) setPrimaryStyle(pref.primary_style);
    if (pref?.preferred_fit) setPreferredFit(pref.preferred_fit);
  }, [overviewQ.data]);

  const savePreferencesMut = useMutation({
    mutationFn: async () => {
      await omniApi.updatePreferences({
        primary_style: primaryStyle,
        preferred_fit: preferredFit,
      });
      await fetch(`${apiBase}/personalization/twin/domain`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          namespace: "travel",
          key: "preferred_mode",
          value_json: { mode: travelPref },
          source: "explicit",
        }),
      });
      if (goalText.trim()) {
        await fetch(`${apiBase}/personalization/twin/domain`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            namespace: "goals",
            key: "primary_goal",
            value_json: { goal: goalText.trim() },
            source: "explicit",
          }),
        });
      }
    },
    onSuccess: () => {
      setSavedMsg("Explicit OmniTwin preferences saved with 100% provenance.");
      qc.invalidateQueries({ queryKey: ["omnitwin"] });
    },
  });

  const resetMut = useMutation({
    mutationFn: () =>
      fetch(`${apiBase}/personalization/twin/reset`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }),
    onSuccess: () => {
      setSavedMsg("Personalization attributes and memories have been reset.");
      qc.invalidateQueries({ queryKey: ["omnitwin"] });
    },
  });

  const handleExport = async () => {
    if (!token) return;
    const res = await fetch(`${apiBase}/personalization/twin/export`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json());
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "omnitwin-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (!token) return;
    await fetch(`${apiBase}/identity/auth/me`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    localStorage.clear();
    omniApi.setAccessToken(null);
    router.push("/");
  };

  const overview = overviewQ.data?.data;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
            OmniTwin · Practical Digital Twin
          </p>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Personal Intelligence Profile
          </h1>
        </div>
        {hasAuth && (
          <div className="flex flex-wrap gap-2">
            <OmniButton size="sm" variant="secondary" leftIcon={<Download className="h-3.5 w-3.5" />} onClick={handleExport}>
              Export JSON
            </OmniButton>
            <OmniButton size="sm" variant="ghost" leftIcon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => resetMut.mutate()}>
              Reset Twin
            </OmniButton>
          </div>
        )}
      </div>

      {savedMsg && <OmniStateBanner kind="success" title="Updated" description={savedMsg} />}

      {!hasAuth ? (
        <OmniStateBanner
          kind="empty"
          title="Sign in to inspect your OmniTwin"
          description="Your editable preferences, learning history, and privacy consents live securely in your user account."
        />
      ) : (
        <OmniTabs
          variant="segmented"
          items={[
            {
              value: "domains",
              label: "Preference Domains",
              content: (
                <OmniBentoGrid>
                  <OmniCard accent="violet" className="space-y-4 md:col-span-6 xl:col-span-6">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-bold">
                        Explicit Style &amp; Mobility Preferences
                      </h2>
                      <span className="rounded-full bg-[var(--omni-teal-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--omni-teal)]">
                        Source: Explicit (100%)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <OmniSelect
                        label="Primary Style"
                        value={primaryStyle}
                        onValueChange={setPrimaryStyle}
                        options={[
                          { value: "Minimalist", label: "Minimalist" },
                          { value: "Smart Casual", label: "Smart Casual" },
                          { value: "Classic Tailored", label: "Classic Tailored" },
                          { value: "Streetwear", label: "Streetwear" },
                        ]}
                      />
                      <OmniSelect
                        label="Preferred Fit"
                        value={preferredFit}
                        onValueChange={setPreferredFit}
                        options={[
                          { value: "Tailored", label: "Tailored" },
                          { value: "Relaxed", label: "Relaxed" },
                          { value: "Slim", label: "Slim" },
                        ]}
                      />
                      <OmniSelect
                        label="Travel Mode"
                        value={travelPref}
                        onValueChange={setTravelPref}
                        options={[
                          { value: "Metro", label: "Metro" },
                          { value: "Cab", label: "Cab" },
                          { value: "Walk", label: "Walk" },
                        ]}
                      />
                      <OmniTextField
                        label="Personal Goal"
                        value={goalText}
                        onChange={(e) => setGoalText(e.target.value)}
                        placeholder="e.g. Build a 12-piece capsule wardrobe"
                      />
                    </div>
                    <OmniButton
                      variant="primary"
                      isLoading={savePreferencesMut.isPending}
                      onClick={() => savePreferencesMut.mutate()}
                    >
                      Save Explicit Preferences
                    </OmniButton>
                  </OmniCard>

                  <OmniChromatic
                    accentHex="#7265E8"
                    className="rounded-[18px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-5 md:col-span-6 xl:col-span-6 space-y-4"
                  >
                    <h2 className="font-display text-base font-bold">
                      Style DNA &amp; Personal Knowledge Graph
                    </h2>
                    <OmniGraph active />
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-[12px] bg-[var(--omni-surface-elevated)] p-3">
                        <p className="text-[var(--omni-text-muted)]">Stored Attributes</p>
                        <p className="omni-tabular font-display text-lg font-bold">
                          {overview?.attributes.length ?? 0}
                        </p>
                      </div>
                      <div className="rounded-[12px] bg-[var(--omni-surface-elevated)] p-3">
                        <p className="text-[var(--omni-text-muted)]">Approved Memories</p>
                        <p className="omni-tabular font-display text-lg font-bold">
                          {overview?.memories.length ?? 0}
                        </p>
                      </div>
                    </div>
                  </OmniChromatic>

                  <div className="md:col-span-6 xl:col-span-12">
                    <OmniReveal>
                      <OmniCard className="space-y-3">
                        <h3 className="font-display text-sm font-bold">
                          Attribute Provenance Ledger
                        </h3>
                        {(overview?.attributes.length ?? 0) === 0 ? (
                          <p className="text-xs text-[var(--omni-text-muted)]">
                            No custom domain attributes recorded yet. Save preferences above to populate.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {overview!.attributes.map((a) => (
                              <div key={a.id} className="rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-3 text-xs">
                                <p className="font-semibold">{a.namespace} · {a.key}</p>
                                <p className="font-mono text-[11px] text-[var(--omni-text-muted)]">
                                  Updated {a.updated_at.slice(0, 10)}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </OmniCard>
                    </OmniReveal>
                  </div>
                </OmniBentoGrid>
              ),
            },
            {
              value: "learning",
              label: "Learning & Feedback",
              badge: overview?.feedback_history.length ?? 0,
              content: (
                <OmniCard accent="teal" className="space-y-3">
                  <h2 className="font-display text-base font-bold">
                    Interpretable Feedback History
                  </h2>
                  <p className="text-xs text-[var(--omni-text-muted)]">
                    omniXperience uses transparent, interpretable preference weights rather than opaque cold-start ML.
                  </p>
                  {(overview?.feedback_history.length ?? 0) === 0 ? (
                    <OmniStateBanner kind="empty" title="No feedback yet" description="Like or dislike outfits in OmniStudio to tune recommendations." />
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {overview!.feedback_history.map((f) => (
                        <li key={f.id} className="flex items-center justify-between rounded-[12px] bg-[var(--omni-surface-elevated)] px-3 py-2">
                          <span>{f.entity_type} · <strong>{f.signal}</strong></span>
                          <span className="font-mono text-[var(--omni-text-muted)]">{f.created_at.slice(0, 10)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </OmniCard>
              ),
            },
            {
              value: "privacy",
              label: "Privacy & Appearance",
              content: (
                <div className="space-y-5">
                  <OmniAdaptControls />
                  <OmniCard accent="copper" className="space-y-4">
                    <div className="flex items-center gap-2 text-[var(--omni-copper)]">
                      <Shield className="h-4 w-4" />
                      <h2 className="font-display text-base font-bold">
                        Consent Ledger &amp; Account Deletion
                      </h2>
                    </div>
                    <div className="space-y-2">
                      {(overview?.consents || []).map((c) => (
                        <OmniSwitch
                          key={c.id}
                          label={c.consent_type}
                          checked={c.granted}
                          onCheckedChange={(val) =>
                            omniApi
                              .recordConsent({ consent_type: c.consent_type, granted: val })
                              .then(() => qc.invalidateQueries({ queryKey: ["omnitwin"] }))
                          }
                        />
                      ))}
                    </div>
                    <div className="border-t border-[var(--omni-border-subtle)] pt-4">
                      <OmniButton
                        variant="danger"
                        size="sm"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setDeleteOpen(true)}
                      >
                        Permanently Delete Account
                      </OmniButton>
                    </div>
                  </OmniCard>
                </div>
              ),
            },
          ]}
        />
      )}

      <OmniModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Account Permanently?"
        description="This permanently erases your user account, wardrobe, outfits, finances, and memories."
        footer={
          <>
            <OmniButton variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </OmniButton>
            <OmniButton variant="danger" onClick={handleDeleteAccount}>
              Confirm Permanent Deletion
            </OmniButton>
          </>
        }
      >
        <p className="text-sm text-[var(--omni-text-secondary)]">
          This action cannot be undone. Export your JSON data first if you wish to keep a copy.
        </p>
      </OmniModal>
    </div>
  );
}
