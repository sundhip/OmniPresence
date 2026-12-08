"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, Check, Heart, Trash2 } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import { WardrobeItemDto } from "@/lib/api/types";
import {
  OmniButton,
  OmniModal,
  OmniSelect,
  OmniTextField,
} from "@/components/omnifluid";

export function GarmentDetailModal({
  item,
  onClose,
  onUpdated,
}: {
  item: WardrobeItemDto | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(item?.name || "");
  const [material, setMaterial] = useState(item?.material || "");
  const [condition, setCondition] = useState<string>(item?.condition || "excellent");
  const [collectionName, setCollectionName] = useState(item?.collection_name || "");

  React.useEffect(() => {
    if (item) {
      setName(item.name);
      setMaterial(item.material || "");
      setCondition(item.condition);
      setCollectionName(item.collection_name || "");
    }
  }, [item]);

  const wearHistQ = useQuery({
    queryKey: ["wardrobe", "wear-history", item?.id],
    queryFn: () => omniApi.getWearHistory(item!.id),
    enabled: Boolean(item),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      omniApi.updateWardrobeItem(item!.id, {
        name,
        material: material || null,
        attributes_verified: true,
        condition,
        collection_name: collectionName || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wardrobe"] });
      onUpdated();
      onClose();
    },
  });

  const wearMut = useMutation({
    mutationFn: () => omniApi.logWardrobeWear(item!.id, "Daily Wear"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wardrobe"] });
      onUpdated();
    },
  });

  const laundryMut = useMutation({
    mutationFn: (st: "available" | "in_laundry" | "dry_cleaning") =>
      omniApi.updateLaundryStatus(item!.id, st),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wardrobe"] });
      onUpdated();
    },
  });

  const favMut = useMutation({
    mutationFn: () =>
      omniApi.updateWardrobeItem(item!.id, { is_favorite: !item!.is_favorite }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wardrobe"] });
      onUpdated();
    },
  });

  const archiveMut = useMutation({
    mutationFn: () => omniApi.archiveWardrobeItem(item!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wardrobe"] });
      onUpdated();
      onClose();
    },
  });

  const deleteMut = useMutation({
    mutationFn: () => omniApi.deleteWardrobeItem(item!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wardrobe"] });
      onUpdated();
      onClose();
    },
  });

  if (!item) return null;

  const cpwText =
    item.cost_per_wear_minor !== null
      ? `₹${Math.round(item.cost_per_wear_minor / 100)}`
      : "—";

  return (
    <OmniModal
      open={Boolean(item)}
      onOpenChange={(o) => !o && onClose()}
      title={item.name}
      description={`${item.macro_category} · ${item.primary_color} · ${item.availability_status.replace("_", " ")}`}
    >
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        {/* Metrics & Quick Actions */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-[12px] bg-[var(--omni-surface)] p-3">
            <p className="text-[var(--omni-text-muted)]">Wears</p>
            <p className="omni-tabular font-display text-lg font-bold">{item.wear_count}</p>
          </div>
          <div className="rounded-[12px] bg-[var(--omni-surface)] p-3">
            <p className="text-[var(--omni-text-muted)]">Cost / Wear</p>
            <p className="omni-tabular font-display text-lg font-bold">{cpwText}</p>
          </div>
          <div className="rounded-[12px] bg-[var(--omni-surface)] p-3">
            <p className="text-[var(--omni-text-muted)]">Verified</p>
            <p className="font-display text-sm font-bold">
              {item.attributes_verified ? "Yes" : "Needs Review"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <OmniButton size="sm" variant="primary" isLoading={wearMut.isPending} onClick={() => wearMut.mutate()}>
            Log Wear Today
          </OmniButton>
          <OmniButton
            size="sm"
            variant="secondary"
            leftIcon={<Heart className="h-3.5 w-3.5" />}
            onClick={() => favMut.mutate()}
          >
            {item.is_favorite ? "Favorited" : "Favorite"}
          </OmniButton>
          <OmniButton
            size="sm"
            variant="tonal"
            onClick={() =>
              laundryMut.mutate(
                item.availability_status === "in_laundry" ? "available" : "in_laundry"
              )
            }
          >
            {item.availability_status === "in_laundry" ? "Mark Clean" : "Send to Laundry"}
          </OmniButton>
        </div>

        {/* Editable Fields */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <OmniTextField label="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <OmniTextField label="Material" value={material} onChange={(e) => setMaterial(e.target.value)} />
          <OmniSelect
            label="Condition"
            value={condition}
            onValueChange={setCondition}
            options={[
              { value: "new", label: "New" },
              { value: "excellent", label: "Excellent" },
              { value: "good", label: "Good" },
              { value: "worn", label: "Worn" },
              { value: "repair_needed", label: "Repair Needed" },
            ]}
          />
          <OmniTextField
            label="Collection"
            value={collectionName}
            onChange={(e) => setCollectionName(e.target.value)}
          />
        </div>

        {/* Wear History */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[var(--omni-text-secondary)]">
            Wear History ({wearHistQ.data?.data.length ?? 0})
          </p>
          {wearHistQ.data?.data.slice(0, 3).map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between rounded-[10px] bg-[var(--omni-surface)] px-3 py-1.5 text-xs"
            >
              <span>{w.occasion || "Wear"}</span>
              <span className="font-mono text-[var(--omni-text-muted)]">
                {w.worn_at.slice(0, 10)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--omni-border-subtle)] pt-3">
          <div className="flex gap-2">
            <OmniButton
              size="sm"
              variant="ghost"
              leftIcon={<Archive className="h-3.5 w-3.5" />}
              onClick={() => archiveMut.mutate()}
            >
              Archive
            </OmniButton>
            <OmniButton
              size="sm"
              variant="danger"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => deleteMut.mutate()}
            >
              Delete
            </OmniButton>
          </div>
          <OmniButton
            size="sm"
            variant="primary"
            isLoading={saveMut.isPending}
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={() => saveMut.mutate()}
          >
            Save Changes
          </OmniButton>
        </div>
      </div>
    </OmniModal>
  );
}
