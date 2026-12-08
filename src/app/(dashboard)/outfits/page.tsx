"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, RefreshCw, Sparkles, ThumbsDown, ThumbsUp, Trash2, Unlock } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import { OutfitCandidateDto, WardrobeItemDto } from "@/lib/api/types";
import {
  OmniButton,
  OmniCard,
  OmniFileUploader,
  OmniSelect,
  OmniStateBanner,
  OmniSwitch,
  OmniTabs,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniAssemble, OmniCompare, OmniCount } from "@/components/omnimotion";

export default function OmniStudioPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);

  // Builder & Recommender State
  const [occasion, setOccasion] = useState("Casual");
  const [tempC, setTempC] = useState(24);
  const [rain, setRain] = useState(false);
  const [outfitName, setOutfitName] = useState("Studio Look");
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);
  const [lockedIds, setLockedIds] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<OutfitCandidateDto[]>([]);

  // Try-On State
  const [tryOnConsent, setTryOnConsent] = useState(false);
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [tryOnError, setTryOnError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("omnixperience_access_token");
    if (token) {
      omniApi.setAccessToken(token);
      setHasAuth(true);
    }
  }, []);

  const wardrobeQ = useQuery({
    queryKey: ["wardrobe", "studio"],
    queryFn: () => omniApi.listWardrobe({ availability_status: "available", page_size: 100 }),
    enabled: hasAuth,
  });

  const outfitsQ = useQuery({
    queryKey: ["outfits", "studio"],
    queryFn: () => omniApi.listOutfits(1, 30),
    enabled: hasAuth,
  });

  const tryOnJobsQ = useQuery({
    queryKey: ["outfits", "try-on"],
    queryFn: () => omniApi.listTryOnJobs(),
    enabled: hasAuth,
  });

  const recommendMut = useMutation({
    mutationFn: () =>
      omniApi.recommendOutfits({
        occasion,
        temp_c: tempC,
        rain_expected: rain,
        locked_item_ids: lockedIds,
        limit: 3,
      }),
    onSuccess: (res) => {
      setCandidates(res.data);
      if (res.data[0]) setSelectedSlotIds(res.data[0].item_ids);
    },
  });

  const saveOutfitMut = useMutation({
    mutationFn: () =>
      omniApi.createOutfit({
        name: outfitName.trim() || "Studio Look",
        occasion,
        item_ids: selectedSlotIds,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["outfits"] }),
  });

  const capsuleMut = useMutation({
    mutationFn: () => omniApi.generateCapsule({ max_items: 10, days: 5 }),
  });

  const feedbackMut = useMutation({
    mutationFn: ({ id, signal }: { id: string; signal: "liked" | "disliked" | "saved" }) =>
      omniApi.recordOutfitFeedback(id, signal),
  });

  const deleteOutfitMut = useMutation({
    mutationFn: (id: string) => omniApi.deleteOutfit(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["outfits"] }),
  });

  const tryOnMut = useMutation({
    mutationFn: () => omniApi.createTryOnJob(personFile!, selectedSlotIds, tryOnConsent),
    onSuccess: () => {
      setTryOnError(null);
      qc.invalidateQueries({ queryKey: ["outfits", "try-on"] });
    },
    onError: (err) => setTryOnError(err instanceof Error ? err.message : "Try-on failed."),
  });

  const availableItems: WardrobeItemDto[] = wardrobeQ.data?.data || [];
  const selectedItems = availableItems.filter((it) => selectedSlotIds.includes(it.id));

  const toggleItemSelection = (id: string) => {
    setSelectedSlotIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleLock = (id: string) => {
    setLockedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
            OmniStudio · Fashion &amp; Outfit Workspace
          </p>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Outfit Studio
          </h1>
        </div>
        {hasAuth && (
          <div className="text-xs text-[var(--omni-text-muted)]">
            Eligible garments: <OmniCount value={availableItems.length} />
          </div>
        )}
      </div>

      {!hasAuth ? (
        <OmniStateBanner
          kind="empty"
          title="Sign in to open OmniStudio"
          description="Outfit recommendations and virtual try-on jobs only run against your real owned garments."
        />
      ) : (
        <OmniTabs
          variant="segmented"
          items={[
            {
              value: "builder",
              label: "Outfit Builder & AI",
              content: (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Controls & Eligible Wardrobe */}
                  <OmniCard accent="violet" className="space-y-4 lg:col-span-5">
                    <h2 className="font-display text-base font-bold">
                      Styling Constraints
                    </h2>
                    <div className="grid grid-cols-2 gap-3">
                      <OmniSelect
                        label="Occasion"
                        value={occasion}
                        onValueChange={setOccasion}
                        options={[
                          { value: "Casual", label: "Casual" },
                          { value: "Formal", label: "Formal" },
                          { value: "Athletic", label: "Athletic" },
                          { value: "Festive", label: "Festive" },
                        ]}
                      />
                      <OmniTextField
                        label="Temp (°C)"
                        type="number"
                        value={String(tempC)}
                        onChange={(e) => setTempC(Number(e.target.value) || 24)}
                      />
                    </div>
                    <OmniSwitch
                      label="Rain Expected (Layering)"
                      checked={rain}
                      onCheckedChange={setRain}
                    />
                    <OmniButton
                      variant="chromatic"
                      className="w-full"
                      isLoading={recommendMut.isPending}
                      disabled={availableItems.length === 0}
                      leftIcon={<Sparkles className="h-4 w-4" />}
                      onClick={() => recommendMut.mutate()}
                    >
                      Generate Recommendations
                    </OmniButton>

                    <div className="space-y-2 border-t border-[var(--omni-border-subtle)] pt-3">
                      <p className="text-xs font-semibold text-[var(--omni-text-secondary)]">
                        Eligible Garments (Laundry excluded)
                      </p>
                      {availableItems.length === 0 ? (
                        <OmniStateBanner
                          kind="empty"
                          title="No eligible garments"
                          description="Add available items in OmniCloset first."
                        />
                      ) : (
                        <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                          {availableItems.map((it) => {
                            const selected = selectedSlotIds.includes(it.id);
                            const locked = lockedIds.includes(it.id);
                            return (
                              <div
                                key={it.id}
                                className={`flex items-center justify-between rounded-[12px] border px-3 py-2 text-xs ${
                                  selected
                                    ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)]"
                                    : "border-[var(--omni-border)] bg-[var(--omni-surface)]"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleItemSelection(it.id)}
                                  className="flex-1 text-left font-medium"
                                >
                                  {it.name} ({it.macro_category})
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Lock ${it.name}`}
                                  onClick={() => toggleLock(it.id)}
                                  className="p-1 text-[var(--omni-text-muted)] hover:text-[var(--omni-text-primary)]"
                                >
                                  {locked ? <Lock className="h-3.5 w-3.5 text-[#E99B62]" /> : <Unlock className="h-3.5 w-3.5" />}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </OmniCard>

                  {/* Assembly Canvas & Recommendations */}
                  <div className="space-y-4 lg:col-span-7">
                    <OmniCard accent="teal" className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-base font-bold">
                          Composed Outfit Canvas
                        </h2>
                        <div className="flex gap-2">
                          <OmniTextField
                            label="Outfit Name"
                            value={outfitName}
                            onChange={(e) => setOutfitName(e.target.value)}
                          />
                          <OmniButton
                            size="sm"
                            variant="primary"
                            className="self-end"
                            disabled={selectedSlotIds.length === 0}
                            isLoading={saveOutfitMut.isPending}
                            onClick={() => saveOutfitMut.mutate()}
                          >
                            Save Outfit
                          </OmniButton>
                        </div>
                      </div>

                      {selectedItems.length > 0 ? (
                        <OmniAssemble
                          assembled
                          slots={selectedItems.map((it) => ({
                            role: it.macro_category,
                            item: it.name,
                            color: "#7265E8",
                          }))}
                        />
                      ) : (
                        <OmniStateBanner
                          kind="empty"
                          title="Canvas is empty"
                          description="Select garments on the left or click Generate Recommendations."
                        />
                      )}
                    </OmniCard>

                    {candidates.length > 0 && (
                      <OmniCard accent="copper" className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-bold">
                            Ranked Candidates (Initial Heuristics)
                          </h3>
                          <OmniButton
                            size="sm"
                            variant="ghost"
                            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                            onClick={() => recommendMut.mutate()}
                          >
                            Regenerate
                          </OmniButton>
                        </div>
                        {candidates.map((c, idx) => (
                          <div
                            key={idx}
                            className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-3.5 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold">
                                {c.item_names.join(" + ")}
                              </span>
                              <span className="omni-tabular rounded-full bg-[var(--omni-accent-soft)] px-2.5 py-0.5 font-bold text-[var(--omni-accent-contrast)]">
                                {c.total_score}% heuristic
                              </span>
                            </div>
                            <p className="text-[var(--omni-text-muted)]">{c.explanation}</p>
                            <OmniButton
                              size="sm"
                              variant="secondary"
                              onClick={() => setSelectedSlotIds(c.item_ids)}
                            >
                              Load into Canvas
                            </OmniButton>
                          </div>
                        ))}
                      </OmniCard>
                    )}
                  </div>
                </div>
              ),
            },
            {
              value: "saved",
              label: "Saved & Compare",
              badge: outfitsQ.data?.pagination.total ?? 0,
              content: (
                <div className="space-y-5">
                  <OmniCompare
                    beforeLabel={outfitsQ.data?.data[0]?.name || "Look A"}
                    afterLabel={outfitsQ.data?.data[1]?.name || "Look B"}
                    beforeContent={
                      <span className="text-xs font-semibold">
                        {outfitsQ.data?.data[0]?.name || "Save 2 outfits to compare"}
                      </span>
                    }
                    afterContent={
                      <span className="text-xs font-semibold text-[#7265E8]">
                        {outfitsQ.data?.data[1]?.name || "Comparison Look B"}
                      </span>
                    }
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {(outfitsQ.data?.data || []).map((o) => (
                      <OmniCard key={o.id} className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-bold">{o.name}</h3>
                          <span className="text-xs text-[var(--omni-text-muted)]">{o.occasion}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <OmniButton
                            size="sm"
                            variant="ghost"
                            leftIcon={<ThumbsUp className="h-3.5 w-3.5" />}
                            onClick={() => feedbackMut.mutate({ id: o.id, signal: "liked" })}
                          >
                            Like
                          </OmniButton>
                          <OmniButton
                            size="sm"
                            variant="ghost"
                            leftIcon={<ThumbsDown className="h-3.5 w-3.5" />}
                            onClick={() => feedbackMut.mutate({ id: o.id, signal: "disliked" })}
                          >
                            Pass
                          </OmniButton>
                          <OmniButton
                            size="sm"
                            variant="danger"
                            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => deleteOutfitMut.mutate(o.id)}
                          >
                            Delete
                          </OmniButton>
                        </div>
                      </OmniCard>
                    ))}
                  </div>
                </div>
              ),
            },
            {
              value: "capsule",
              label: "Capsule & Packing",
              content: (
                <OmniCard accent="teal" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-base font-bold">
                        Capsule Wardrobe &amp; 5-Day Packing List
                      </h2>
                      <p className="text-xs text-[var(--omni-text-muted)]">
                        Generated strictly from your available OmniCloset items.
                      </p>
                    </div>
                    <OmniButton
                      size="sm"
                      variant="primary"
                      isLoading={capsuleMut.isPending}
                      onClick={() => capsuleMut.mutate()}
                    >
                      Build Capsule
                    </OmniButton>
                  </div>
                  {capsuleMut.data?.data && (
                    <div className="space-y-2 text-xs">
                      <p className="text-[var(--omni-teal)]">{capsuleMut.data.data.note}</p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {capsuleMut.data.data.items.map((it) => (
                          <div key={it.id} className="rounded-[12px] bg-[var(--omni-surface-elevated)] p-3">
                            <p className="font-semibold">{it.name}</p>
                            <p className="text-[var(--omni-text-muted)]">{it.category}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </OmniCard>
              ),
            },
            {
              value: "tryon",
              label: "Virtual Try-On",
              content: (
                <OmniCard accent="copper" className="space-y-4">
                  <OmniStateBanner
                    kind="empty"
                    title="Visual Approximation Notice"
                    description="Generated previews are visual approximations and do not guarantee physical fit. Non-commercial VTON checkpoints are excluded from production."
                  />
                  {tryOnError && (
                    <OmniStateBanner kind="error" title="Try-On Error" description={tryOnError} />
                  )}
                  <OmniSwitch
                    label="Consent to Process Uploaded Photo"
                    description="Stored privately under your user account and deletable anytime."
                    checked={tryOnConsent}
                    onCheckedChange={setTryOnConsent}
                  />
                  <OmniFileUploader onFilesSelected={(files) => setPersonFile(files[0] || null)} />
                  <OmniButton
                    variant="chromatic"
                    disabled={!personFile || !tryOnConsent}
                    isLoading={tryOnMut.isPending}
                    onClick={() => tryOnMut.mutate()}
                  >
                    Generate Visual Preview
                  </OmniButton>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--omni-text-secondary)]">
                      Try-On Job History ({tryOnJobsQ.data?.data.length ?? 0})
                    </p>
                    {(tryOnJobsQ.data?.data || []).map((j) => (
                      <div key={j.id} className="flex items-center justify-between rounded-[12px] bg-[var(--omni-surface-elevated)] px-3 py-2 text-xs">
                        <span>Job {j.id.slice(0, 8)} · {j.status}</span>
                        <OmniButton
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            omniApi.deleteTryOnJob(j.id).then(() =>
                              qc.invalidateQueries({ queryKey: ["outfits", "try-on"] })
                            )
                          }
                        >
                          Delete
                        </OmniButton>
                      </div>
                    ))}
                  </div>
                </OmniCard>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
