"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Plus, Search, Sparkles } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import { WardrobeItemDto } from "@/lib/api/types";
import {
  OmniButton,
  OmniCard,
  OmniMetricCard,
  OmniSelect,
  OmniSkeleton,
  OmniStateBanner,
} from "@/components/omnifluid";
import { OmniArrange, OmniReveal } from "@/components/omnimotion";
import { UploadScanModal } from "@/components/closet/UploadScanModal";
import { GarmentDetailModal } from "@/components/closet/GarmentDetailModal";

const CATEGORIES = [
  "All categories",
  "Tops",
  "Bottoms",
  "Outerwear",
  "Shoes",
  "Dresses",
  "Accessories",
];

export default function OmniClosetPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [search, setSearch] = useState("");
  const [semanticMode, setSemanticMode] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All categories");
  const [availability, setAvailability] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [viewMode, setViewMode] = useState<"masonry" | "grid" | "collections">("grid");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<WardrobeItemDto | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("omnixperience_access_token");
    if (token) {
      omniApi.setAccessToken(token);
      setHasAuth(true);
    }
  }, []);

  const listQ = useQuery({
    queryKey: ["wardrobe", "list", search, semanticMode, selectedCategory, availability, sortBy],
    queryFn: async () => {
      if (semanticMode && search.trim()) {
        const res = await omniApi.semanticSearchWardrobe(search.trim());
        return res.data;
      }
      const res = await omniApi.listWardrobe({
        q: search.trim() || undefined,
        category: selectedCategory === "All categories" ? undefined : selectedCategory,
        availability_status: availability || undefined,
        sort_by: sortBy,
        page_size: 48,
      });
      return res.data;
    },
    enabled: hasAuth,
  });

  const analyticsQ = useQuery({
    queryKey: ["wardrobe", "analytics"],
    queryFn: () => omniApi.getWardrobeAnalytics(),
    enabled: hasAuth,
  });

  const items = listQ.data || [];
  const stats = analyticsQ.data?.data;

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ["wardrobe"] });
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-teal)]">
            OmniCloset · Intelligent Wardrobe
          </p>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            My Wardrobe
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["grid", "masonry", "collections"] as const).map((mode) => (
            <OmniButton
              key={mode}
              size="sm"
              variant={viewMode === mode ? "tonal" : "ghost"}
              onClick={() => setViewMode(mode)}
            >
              <span className="capitalize">{mode}</span>
            </OmniButton>
          ))}
          <OmniButton
            size="sm"
            variant="primary"
            disabled={!hasAuth}
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setUploadOpen(true)}
          >
            Add Item
          </OmniButton>
        </div>
      </div>

      {/* Deterministic Analytics Strip */}
      {hasAuth && stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <OmniMetricCard label="Total Pieces" value={String(stats.total_items)} accent="teal" />
          <OmniMetricCard label="Available" value={String(stats.available_items)} accent="violet" />
          <OmniMetricCard label="In Laundry" value={String(stats.in_laundry_items)} accent="copper" />
          <OmniMetricCard
            label="Avg Cost / Wear"
            value={
              stats.average_cost_per_wear_minor !== null
                ? `₹${Math.round(stats.average_cost_per_wear_minor / 100)}`
                : "—"
            }
            accent="cobalt"
          />
        </div>
      )}

      {!hasAuth ? (
        <OmniStateBanner
          kind="empty"
          title="Sign in to access OmniCloset"
          description="Your garments, embeddings, and wear history are stored in private user-scoped storage."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Editorial Left Filter Rail */}
          <aside className="space-y-4 rounded-[18px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-4 lg:col-span-3 lg:self-start">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--omni-text-secondary)]">
                  Search
                </span>
                <button
                  type="button"
                  onClick={() => setSemanticMode((s) => !s)}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    semanticMode
                      ? "bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                      : "text-[var(--omni-text-muted)]"
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  Semantic
                </button>
              </div>
              <div className="flex items-center gap-2 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] px-3">
                <Search className="h-3.5 w-3.5 text-[var(--omni-text-muted)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search items..."
                  className="h-9 w-full bg-transparent text-xs text-[var(--omni-text-primary)] placeholder:text-[var(--omni-text-muted)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--omni-text-secondary)]">
                Category
              </p>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`omni-focus-ring flex w-full items-center justify-between rounded-[10px] px-3 py-1.5 text-left text-xs transition-colors ${
                    selectedCategory === cat
                      ? "bg-[var(--omni-accent-soft)] font-semibold text-[var(--omni-accent-contrast)]"
                      : "text-[var(--omni-text-secondary)] hover:bg-[var(--omni-surface-subtle)]"
                  }`}
                >
                  <span>{cat}</span>
                </button>
              ))}
            </div>

            <OmniSelect
              label="Availability"
              value={availability || "all"}
              onValueChange={(v) => setAvailability(v === "all" ? "" : v)}
              options={[
                { value: "all", label: "All statuses" },
                { value: "available", label: "Available" },
                { value: "in_laundry", label: "In Laundry" },
                { value: "dry_cleaning", label: "Dry Cleaning" },
              ]}
            />

            <OmniSelect
              label="Sort By"
              value={sortBy}
              onValueChange={setSortBy}
              options={[
                { value: "created_at", label: "Recently Added" },
                { value: "wear_count", label: "Most Worn" },
                { value: "name", label: "Alphabetical" },
              ]}
            />
          </aside>

          {/* Editorial Gallery */}
          <div className="lg:col-span-9">
            {listQ.isLoading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <OmniSkeleton className="h-52" />
                <OmniSkeleton className="h-52" />
                <OmniSkeleton className="h-52" />
              </div>
            ) : listQ.isError ? (
              <OmniStateBanner
                kind="error"
                title="Failed to load wardrobe"
                description="Could not fetch wardrobe items."
                actionLabel="Retry"
                onAction={() => listQ.refetch()}
              />
            ) : items.length === 0 ? (
              <OmniStateBanner
                kind="empty"
                title="Your OmniCloset is empty"
                description="Upload your first garment photo to run detection, color extraction, and build your digital wardrobe."
                actionLabel="Add First Garment"
                onAction={() => setUploadOpen(true)}
              />
            ) : viewMode === "collections" ? (
              <OmniArrange
                items={items.map((it) => ({
                  id: it.id,
                  label: it.name,
                  tag: it.collection_name || it.macro_category,
                }))}
              />
            ) : (
              <div
                className={
                  viewMode === "masonry"
                    ? "columns-1 gap-4 space-y-4 sm:columns-2 xl:columns-3"
                    : "grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4"
                }
              >
                {items.map((item) => (
                  <OmniReveal key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="omni-focus-ring group w-full break-inside-avoid overflow-hidden rounded-[16px] border border-[var(--omni-border)] bg-[var(--omni-surface)] text-left transition-transform hover:-translate-y-0.5"
                    >
                      <div className="relative flex h-36 items-center justify-center bg-[var(--omni-surface-elevated)]">
                        <span
                          className="h-12 w-12 rounded-full border border-white/20"
                          style={{ backgroundColor: "#7265E8" }}
                        />
                        {item.is_favorite && (
                          <Heart className="absolute right-3 top-3 h-4 w-4 fill-[#E99B62] text-[#E99B62]" />
                        )}
                      </div>
                      <div className="p-3.5 space-y-1">
                        <p className="truncate font-display text-sm font-bold text-[var(--omni-text-primary)]">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-[var(--omni-text-muted)]">
                          {item.primary_color} · {item.macro_category}
                        </p>
                      </div>
                    </button>
                  </OmniReveal>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <UploadScanModal
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onSaved={refreshAll}
      />

      <GarmentDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onUpdated={refreshAll}
      />
    </div>
  );
}
