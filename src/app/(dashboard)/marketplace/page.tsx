"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Plus, Search, ShieldAlert, Trash2 } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniBentoGrid,
  OmniButton,
  OmniCard,
  OmniFileUploader,
  OmniSelect,
  OmniStateBanner,
  OmniTabs,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniCompare, OmniReveal } from "@/components/omnimotion";

interface MarketProduct {
  id: string;
  provider: string;
  is_sample_demo: boolean;
  price_freshness: string;
  title: string;
  brand: string;
  category: string;
  color: string;
  price_minor: number;
  currency: string;
}

interface PurchaseEvaluation {
  verdict: string;
  similar_owned_count: number;
  complementary_count: number;
  estimated_cpw_minor: number;
  remaining_budget_minor: number;
  after_purchase_minor: number;
  reasons: string[];
}

interface WishlistRow {
  id: string;
  title: string;
  target_price_minor: number | null;
  currency: string;
}

export default function OmniMarketPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [selectedProd, setSelectedProd] = useState<MarketProduct | null>(null);
  const [compareProd, setCompareProd] = useState<MarketProduct | null>(null);
  const [expectedWears, setExpectedWears] = useState(25);
  const [evaluation, setEvaluation] = useState<PurchaseEvaluation | null>(null);

  // User-entered product
  const [customTitle, setCustomTitle] = useState("");
  const [customPriceMajor, setCustomPriceMajor] = useState("");
  const [customCat, setCustomCat] = useState("Tops");

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/+$/, "");

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
    }
  }, []);

  const authHeaders = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const searchQ = useQuery({
    queryKey: ["marketplace", "search", query, category],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (query.trim()) qs.set("q", query.trim());
      if (category) qs.set("category", category);
      const res = await fetch(`${apiBase}/marketplace/search?${qs.toString()}`, { headers: authHeaders });
      return (await res.json()) as { data: { items: MarketProduct[]; live_providers_configured: boolean } };
    },
    enabled: hasAuth && Boolean(token),
  });

  const wishlistQ = useQuery({
    queryKey: ["marketplace", "wishlist"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/marketplace/wishlist`, { headers: authHeaders });
      return (await res.json()) as { data: WishlistRow[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const analyzeMut = useMutation({
    mutationFn: async (prod: MarketProduct) => {
      const res = await fetch(`${apiBase}/marketplace/analyze`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          item_query: prod.title,
          price_minor: prod.price_minor,
          category: prod.category,
          color: prod.color,
          expected_wears: expectedWears,
        }),
      });
      return (await res.json()) as { data: PurchaseEvaluation };
    },
    onSuccess: (res) => setEvaluation(res.data),
  });

  const addCustomMut = useMutation({
    mutationFn: async () => {
      await fetch(`${apiBase}/marketplace/products/custom`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: customTitle.trim(),
          category: customCat,
          price_minor: Math.round(Number(customPriceMajor) * 100),
        }),
      });
    },
    onSuccess: () => {
      setCustomTitle("");
      setCustomPriceMajor("");
      qc.invalidateQueries({ queryKey: ["marketplace", "search"] });
    },
  });

  const addWishlistMut = useMutation({
    mutationFn: async (prod: MarketProduct) => {
      await fetch(`${apiBase}/marketplace/wishlist`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: prod.title,
          target_price_minor: prod.price_minor,
          currency: prod.currency,
        }),
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["marketplace", "wishlist"] }),
  });

  const handleVisualSearch = async (files: File[]) => {
    if (!files[0] || !token) return;
    const form = new FormData();
    form.append("file", files[0]);
    const res = await fetch(`${apiBase}/marketplace/visual-search`, {
      method: "POST",
      headers: authHeaders,
      body: form,
    }).then((r) => r.json());
    if (res?.data?.detected_category) {
      setCategory(res.data.detected_category);
    }
  };

  const products = searchQ.data?.data.items || [];

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-[#E99B62]">
          OmniMarket · Mindful Purchase Intelligence
        </p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
          Shopping &amp; Purchase Analysis
        </h1>
      </div>

      {!hasAuth ? (
        <OmniStateBanner
          kind="empty"
          title="Sign in to access OmniMarket"
          description="Purchase evaluations connect directly to your OmniCloset inventory and OmniFinance monthly budget."
        />
      ) : (
        <>
          <OmniStateBanner
            kind="empty"
            title="Live Retail APIs Not Configured"
            description="Amazon PA-API, Flipkart Affiliate, and SerpApi keys are unset. Showing user-entered products and explicitly labeled Sample Demo items."
          />

          <OmniTabs
            variant="segmented"
            items={[
              {
                value: "discover",
                label: "Discover & Analyze",
                content: (
                  <OmniBentoGrid>
                    {/* Feed */}
                    <div className="space-y-4 md:col-span-7">
                      <OmniCard className="flex flex-wrap items-center gap-3">
                        <div className="flex flex-1 items-center gap-2 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] px-3">
                          <Search className="h-3.5 w-3.5 text-[var(--omni-text-muted)]" />
                          <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search user-entered or sample products..."
                            className="h-9 w-full bg-transparent text-xs focus:outline-none"
                          />
                        </div>
                        <OmniSelect
                          label="Category"
                          value={category || "all"}
                          onValueChange={(v) => setCategory(v === "all" ? "" : v)}
                          options={[
                            { value: "all", label: "All" },
                            { value: "Tops", label: "Tops" },
                            { value: "Bottoms", label: "Bottoms" },
                            { value: "Outerwear", label: "Outerwear" },
                          ]}
                        />
                      </OmniCard>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {products.map((p) => (
                          <OmniReveal key={p.id}>
                            <OmniCard accent={p.is_sample_demo ? "cobalt" : "copper"} className="space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="rounded-full bg-[var(--omni-surface-subtle)] px-2 py-0.5 text-[10px] font-mono text-[var(--omni-text-muted)]">
                                    {p.is_sample_demo ? "Sample Demo · Static" : "User Entered"}
                                  </span>
                                  <h3 className="mt-1.5 font-display text-sm font-bold">{p.title}</h3>
                                  <p className="text-xs text-[var(--omni-text-muted)]">
                                    {p.brand} · {p.category} · {p.color}
                                  </p>
                                </div>
                                <span className="omni-tabular font-mono text-sm font-bold text-[#E99B62]">
                                  ₹{Math.round(p.price_minor / 100)}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <OmniButton
                                  size="sm"
                                  variant="primary"
                                  onClick={() => {
                                    setSelectedProd(p);
                                    analyzeMut.mutate(p);
                                  }}
                                >
                                  Analyze Need
                                </OmniButton>
                                <OmniButton
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setCompareProd(p)}
                                >
                                  Compare
                                </OmniButton>
                                <OmniButton
                                  size="sm"
                                  variant="ghost"
                                  leftIcon={<Bookmark className="h-3.5 w-3.5" />}
                                  onClick={() => addWishlistMut.mutate(p)}
                                >
                                  Save
                                </OmniButton>
                              </div>
                            </OmniCard>
                          </OmniReveal>
                        ))}
                      </div>
                    </div>

                    {/* Purchase Intelligence Panel */}
                    <div className="space-y-4 md:col-span-5">
                      <OmniCard accent="copper" className="space-y-4">
                        <div className="flex items-center gap-2 text-[#E99B62]">
                          <ShieldAlert className="h-4 w-4" />
                          <h2 className="font-display text-base font-bold">
                            Purchase Necessity Analysis
                          </h2>
                        </div>
                        <OmniTextField
                          label="Expected Wears"
                          type="number"
                          value={String(expectedWears)}
                          onChange={(e) => setExpectedWears(Math.max(1, Number(e.target.value) || 20))}
                        />
                        {!selectedProd || !evaluation ? (
                          <p className="text-xs text-[var(--omni-text-muted)]">
                            Select any product and click &ldquo;Analyze Need&rdquo; to evaluate wardrobe overlap, outfit pairings, and budget impact.
                          </p>
                        ) : (
                          <div className="space-y-3 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-4 text-xs">
                            <p className="font-display text-base font-bold text-[#4275D9]">
                              {evaluation.verdict}
                            </p>
                            <ul className="list-disc space-y-1 pl-4 text-[var(--omni-text-secondary)]">
                              {evaluation.reasons.map((r) => (
                                <li key={r}>{r}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </OmniCard>

                      <OmniCard accent="cobalt" className="space-y-3">
                        <h3 className="font-display text-sm font-bold">Add Custom Product</h3>
                        <OmniTextField label="Product Title" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="e.g. Merino Polo" />
                        <div className="grid grid-cols-2 gap-2">
                          <OmniTextField label="Price (₹)" type="number" value={customPriceMajor} onChange={(e) => setCustomPriceMajor(e.target.value)} placeholder="2200" />
                          <OmniSelect
                            label="Category"
                            value={customCat}
                            onValueChange={setCustomCat}
                            options={[
                              { value: "Tops", label: "Tops" },
                              { value: "Bottoms", label: "Bottoms" },
                              { value: "Outerwear", label: "Outerwear" },
                            ]}
                          />
                        </div>
                        <OmniButton
                          size="sm"
                          variant="secondary"
                          disabled={!customTitle || !customPriceMajor}
                          leftIcon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => addCustomMut.mutate()}
                        >
                          Add Product
                        </OmniButton>
                      </OmniCard>

                      <OmniCard className="space-y-2">
                        <h3 className="font-display text-sm font-bold">Visual Search</h3>
                        <OmniFileUploader onFilesSelected={handleVisualSearch} />
                      </OmniCard>
                    </div>
                  </OmniBentoGrid>
                ),
              },
              {
                value: "compare",
                label: "Compare & Wishlist",
                badge: wishlistQ.data?.data.length ?? 0,
                content: (
                  <div className="space-y-5">
                    <OmniCompare
                      beforeLabel={selectedProd?.title || "Product A"}
                      afterLabel={compareProd?.title || "Product B"}
                      beforeContent={
                        <span className="text-xs font-semibold">
                          {selectedProd ? `${selectedProd.title} (₹${Math.round(selectedProd.price_minor / 100)})` : "Select Product A"}
                        </span>
                      }
                      afterContent={
                        <span className="text-xs font-semibold text-[#4275D9]">
                          {compareProd ? `${compareProd.title} (₹${Math.round(compareProd.price_minor / 100)})` : "Click Compare on Product B"}
                        </span>
                      }
                    />
                    <OmniCard className="space-y-3">
                      <h2 className="font-display text-base font-bold">Saved Wishlist</h2>
                      {(wishlistQ.data?.data.length ?? 0) === 0 ? (
                        <OmniStateBanner kind="empty" title="Wishlist is empty" description="Save products to track target prices." />
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {wishlistQ.data!.data.map((w) => (
                            <li key={w.id} className="flex items-center justify-between rounded-[12px] bg-[var(--omni-surface-elevated)] px-3 py-2">
                              <span className="font-semibold">{w.title}</span>
                              <div className="flex items-center gap-3">
                                <span className="font-mono">
                                  {w.target_price_minor ? `₹${Math.round(w.target_price_minor / 100)}` : "—"}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Remove from wishlist"
                                  onClick={() =>
                                    fetch(`${apiBase}/marketplace/wishlist/${w.id}`, {
                                      method: "DELETE",
                                      headers: authHeaders,
                                    }).then(() => qc.invalidateQueries({ queryKey: ["marketplace", "wishlist"] }))
                                  }
                                  className="text-[var(--omni-text-muted)] hover:text-[var(--omni-error)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </OmniCard>
                  </div>
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
