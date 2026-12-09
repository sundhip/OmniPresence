"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus, Receipt, Search, ShoppingBag, Trash2 } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniBentoGrid,
  OmniButton,
  OmniCard,
  OmniChart,
  OmniFileUploader,
  OmniProgressBar,
  OmniSelect,
  OmniStateBanner,
  OmniSwitch,
  OmniTabs,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniCount, OmniReveal } from "@/components/omnimotion";

interface TxRow {
  id: string;
  kind: "expense" | "income";
  amount_minor: number;
  currency: string;
  merchant: string | null;
  description: string | null;
  is_subscription: boolean;
  is_recurring: boolean;
  occurred_at: string;
}

interface GoalRow {
  id: string;
  title: string;
  target_minor: number;
  current_minor: number;
  currency: string;
}

interface SummaryData {
  period_month: string;
  currency: string;
  total_budget_minor: number;
  total_spent_minor: number;
  total_income_minor: number;
  remaining_budget_minor: number;
  subscription_total_minor: number;
  forecast_low_minor: number;
  forecast_high_minor: number;
  forecast_note: string;
  alerts: string[];
  by_category_minor: Record<string, number>;
}

export default function OmniFinancePage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const month = new Date().toISOString().slice(0, 7);
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/+$/, "");

  // Forms
  const [txKind, setTxKind] = useState<"expense" | "income">("expense");
  const [txAmountMajor, setTxAmountMajor] = useState("");
  const [txMerchant, setTxMerchant] = useState("");
  const [txSub, setTxSub] = useState(false);
  const [budgetLimitMajor, setBudgetLimitMajor] = useState("");
  const [txSearch, setTxSearch] = useState("");

  // Receipt OCR Review
  const [receiptDraft, setReceiptDraft] = useState<{
    receipt_storage_key: string;
    merchant: string;
    amount_major: string;
    ocr_confidence: number;
  } | null>(null);

  // Goals & Purchase Analyzer
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTargetMajor, setGoalTargetMajor] = useState("");
  const [purchaseItem, setPurchaseItem] = useState("");
  const [purchasePriceMajor, setPurchasePriceMajor] = useState("");
  const [purchaseCat, setPurchaseCat] = useState("Tops");
  const [purchaseVerdict, setPurchaseVerdict] = useState<{
    verdict: string;
    after_purchase_minor: number;
    similar_owned_count: number;
  } | null>(null);

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
    }
  }, []);

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const summaryQ = useQuery({
    queryKey: ["finance", "summary", month],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/finance/summary?period_month=${month}`, { headers: authHeaders });
      return (await res.json()) as { data: SummaryData };
    },
    enabled: hasAuth && Boolean(token),
  });

  const txQ = useQuery({
    queryKey: ["finance", "transactions", txSearch],
    queryFn: async () => {
      const qs = txSearch.trim() ? `?q=${encodeURIComponent(txSearch.trim())}` : "";
      const res = await fetch(`${apiBase}/finance/transactions${qs}`, { headers: authHeaders });
      return (await res.json()) as { data: TxRow[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const goalsQ = useQuery({
    queryKey: ["finance", "goals"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/finance/goals`, { headers: authHeaders });
      return (await res.json()) as { data: GoalRow[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const addTxMut = useMutation({
    mutationFn: async (payload: {
      kind: "expense" | "income";
      amount_minor: number;
      merchant: string;
      is_subscription: boolean;
      receipt_storage_key?: string;
      ocr_confidence?: number;
    }) => {
      const res = await fetch(`${apiBase}/finance/transactions`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to add transaction");
      return res.json();
    },
    onSuccess: () => {
      setTxAmountMajor("");
      setTxMerchant("");
      setReceiptDraft(null);
      qc.invalidateQueries({ queryKey: ["finance"] });
    },
  });

  const setBudgetMut = useMutation({
    mutationFn: async () => {
      const limitMinor = Math.round(Number(budgetLimitMajor) * 100);
      await fetch(`${apiBase}/finance/budgets`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Monthly ${month}`,
          period_month: month,
          limit_minor: limitMinor,
        }),
      });
    },
    onSuccess: () => {
      setBudgetLimitMajor("");
      qc.invalidateQueries({ queryKey: ["finance"] });
    },
  });

  const addGoalMut = useMutation({
    mutationFn: async () => {
      await fetch(`${apiBase}/finance/goals`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: goalTitle.trim(),
          target_minor: Math.round(Number(goalTargetMajor) * 100),
        }),
      });
    },
    onSuccess: () => {
      setGoalTitle("");
      setGoalTargetMajor("");
      qc.invalidateQueries({ queryKey: ["finance"] });
    },
  });

  const handleReceiptUpload = async (files: File[]) => {
    if (!files[0] || !token) return;
    const form = new FormData();
    form.append("file", files[0]);
    const res = await fetch(`${apiBase}/finance/receipts/extract`, {
      method: "POST",
      headers: authHeaders,
      body: form,
    }).then((r) => r.json());
    if (res?.data) {
      setReceiptDraft({
        receipt_storage_key: res.data.receipt_storage_key,
        merchant: res.data.extracted.merchant,
        amount_major: String((res.data.extracted.amount_minor || 0) / 100),
        ocr_confidence: res.data.extracted.ocr_confidence,
      });
    }
  };

  const handleAnalyzePurchase = async () => {
    if (!token || !purchaseItem.trim() || !purchasePriceMajor) return;
    const res = await fetch(`${apiBase}/finance/analyze-purchase`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({
        item_query: purchaseItem.trim(),
        price_minor: Math.round(Number(purchasePriceMajor) * 100),
        category: purchaseCat,
      }),
    }).then((r) => r.json());
    if (res?.data) setPurchaseVerdict(res.data);
  };

  const handleExportCsv = async () => {
    if (!token) return;
    const text = await fetch(`${apiBase}/finance/export.csv`, { headers: authHeaders }).then((r) => r.text());
    const blob = new Blob([text], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "omnifinance-transactions.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const sum = summaryQ.data?.data;
  const budgetPct =
    sum && sum.total_budget_minor > 0
      ? Math.min(100, Math.round((sum.total_spent_minor * 100) / sum.total_budget_minor))
      : 0;

  const chartOption = useMemo(() => {
    const cats = Object.entries(sum?.by_category_minor || {});
    return {
      xAxis: { type: "category" as const, data: cats.length ? cats.map(([k]) => k) : ["No Expenses"] },
      yAxis: { type: "value" as const },
      series: [
        {
          name: "Spend (₹)",
          type: "bar" as const,
          barWidth: 22,
          itemStyle: { color: "#268E82", borderRadius: [6, 6, 0, 0] },
          data: cats.length ? cats.map(([, v]) => Math.round(v / 100)) : [0],
        },
      ],
    };
  }, [sum]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#268E82]">
            OmniFinance · Deterministic Financial Intelligence
          </p>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Money &amp; Purchase Intelligence
          </h1>
        </div>
        {hasAuth && (
          <OmniButton size="sm" variant="secondary" leftIcon={<Download className="h-3.5 w-3.5" />} onClick={handleExportCsv}>
            Export CSV
          </OmniButton>
        )}
      </div>

      {!hasAuth ? (
        <OmniStateBanner
          kind="empty"
          title="Sign in to access OmniFinance"
          description="All financial records use integer minor-unit arithmetic and remain strictly private to your account."
        />
      ) : (
        <>
          {sum?.alerts && sum.alerts.length > 0 && (
            <OmniStateBanner
              kind="error"
              title="Budget Alert"
              description={sum.alerts.join(" ")}
            />
          )}

          {/* Top Bento: Progress Ring + KPIs + Category Chart */}
          <OmniBentoGrid>
            <OmniCard accent="teal" className="flex items-center justify-between gap-4 md:col-span-6 xl:col-span-4">
              <div className="space-y-1">
                <p className="text-xs text-[var(--omni-text-muted)]">Monthly Budget ({month})</p>
                <p className="text-2xl">
                  <OmniCount value={Math.round((sum?.remaining_budget_minor ?? 0) / 100)} prefix="₹" />
                </p>
                <p className="text-xs text-[var(--omni-text-secondary)]">
                  Remaining of ₹{Math.round((sum?.total_budget_minor ?? 0) / 100)}
                </p>
                <p className="pt-1 text-[11px] text-[var(--omni-text-muted)]">
                  Subscriptions: ₹{Math.round((sum?.subscription_total_minor ?? 0) / 100)}
                </p>
              </div>
              <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0" aria-label="Budget progress ring">
                <circle cx="40" cy="40" r="32" fill="none" stroke="var(--omni-surface-subtle)" strokeWidth="8" />
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="none"
                  stroke={budgetPct >= 90 ? "#E99B62" : "#268E82"}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${(budgetPct / 100) * 201} 201`}
                  transform="rotate(-90 40 40)"
                />
                <text x="40" y="44" textAnchor="middle" className="fill-current text-xs font-bold">
                  {budgetPct}%
                </text>
              </svg>
            </OmniCard>

            <OmniCard accent="copper" className="md:col-span-6 xl:col-span-4 space-y-2">
              <p className="text-xs text-[var(--omni-text-muted)]">Spending Forecast Band</p>
              <p className="omni-tabular font-display text-xl font-bold text-[#E99B62]">
                ₹{Math.round((sum?.forecast_low_minor ?? 0) / 100)} – ₹{Math.round((sum?.forecast_high_minor ?? 0) / 100)}
              </p>
              <p className="text-xs text-[var(--omni-text-muted)]">
                {sum?.forecast_note || "Informational estimate (±15% range) — not a financial guarantee."}
              </p>
              <div className="flex gap-2 pt-2">
                <OmniTextField
                  label="Set Budget (₹)"
                  type="number"
                  value={budgetLimitMajor}
                  onChange={(e) => setBudgetLimitMajor(e.target.value)}
                  placeholder="5000"
                />
                <OmniButton
                  size="sm"
                  variant="primary"
                  className="self-end"
                  disabled={!budgetLimitMajor}
                  onClick={() => setBudgetMut.mutate()}
                >
                  Save
                </OmniButton>
              </div>
            </OmniCard>

            <OmniCard accent="teal" className="md:col-span-12 xl:col-span-4">
              <p className="mb-2 text-xs font-semibold text-[var(--omni-text-secondary)]">
                Category Breakdown
              </p>
              <OmniChart option={chartOption} height={160} />
            </OmniCard>
          </OmniBentoGrid>

          <OmniTabs
            variant="segmented"
            items={[
              {
                value: "transactions",
                label: "Transactions & Subscriptions",
                content: (
                  <OmniBentoGrid>
                    <OmniCard accent="teal" className="space-y-3 md:col-span-5">
                      <h2 className="font-display text-base font-bold">Record Transaction</h2>
                      <div className="grid grid-cols-2 gap-3">
                        <OmniSelect
                          label="Type"
                          value={txKind}
                          onValueChange={(v) => setTxKind(v as "expense" | "income")}
                          options={[
                            { value: "expense", label: "Expense" },
                            { value: "income", label: "Income" },
                          ]}
                        />
                        <OmniTextField
                          label="Amount (₹)"
                          type="number"
                          value={txAmountMajor}
                          onChange={(e) => setTxAmountMajor(e.target.value)}
                          placeholder="450"
                        />
                      </div>
                      <OmniTextField
                        label="Merchant / Note"
                        value={txMerchant}
                        onChange={(e) => setTxMerchant(e.target.value)}
                        placeholder="e.g. Metro Card / Coffee"
                      />
                      <OmniSwitch
                        label="Subscription / Recurring"
                        checked={txSub}
                        onCheckedChange={setTxSub}
                      />
                      <OmniButton
                        variant="primary"
                        className="w-full"
                        disabled={!txAmountMajor || Number(txAmountMajor) <= 0}
                        leftIcon={<Plus className="h-4 w-4" />}
                        onClick={() =>
                          addTxMut.mutate({
                            kind: txKind,
                            amount_minor: Math.round(Number(txAmountMajor) * 100),
                            merchant: txMerchant || "Manual Entry",
                            is_subscription: txSub,
                          })
                        }
                      >
                        Add Transaction
                      </OmniButton>
                    </OmniCard>

                    <OmniCard className="space-y-3 md:col-span-7">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-base font-bold">Transaction Timeline</h2>
                        <div className="flex items-center gap-2 rounded-[12px] border border-[var(--omni-border)] px-3">
                          <Search className="h-3.5 w-3.5 text-[var(--omni-text-muted)]" />
                          <input
                            value={txSearch}
                            onChange={(e) => setTxSearch(e.target.value)}
                            placeholder="Search..."
                            className="h-8 w-36 bg-transparent text-xs focus:outline-none"
                          />
                        </div>
                      </div>
                      {(txQ.data?.data.length ?? 0) === 0 ? (
                        <OmniStateBanner kind="empty" title="No transactions yet" description="Record an income or expense entry to begin." />
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {txQ.data!.data.map((tx) => (
                            <OmniReveal key={tx.id}>
                              <li className="flex items-center justify-between rounded-[12px] bg-[var(--omni-surface-elevated)] px-3.5 py-2.5">
                                <div>
                                  <p className="font-semibold">{tx.merchant || tx.kind}</p>
                                  <p className="text-[var(--omni-text-muted)]">
                                    {tx.occurred_at.slice(0, 10)} {tx.is_subscription ? "· Subscription" : ""}
                                  </p>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className={`omni-tabular font-mono font-bold ${tx.kind === "income" ? "text-[#268E82]" : ""}`}>
                                    {tx.kind === "income" ? "+" : "-"}₹{(tx.amount_minor / 100).toFixed(2)}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Delete transaction"
                                    onClick={() =>
                                      fetch(`${apiBase}/finance/transactions/${tx.id}`, {
                                        method: "DELETE",
                                        headers: authHeaders,
                                      }).then(() => qc.invalidateQueries({ queryKey: ["finance"] }))
                                    }
                                    className="text-[var(--omni-text-muted)] hover:text-[var(--omni-error)]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </li>
                            </OmniReveal>
                          ))}
                        </ul>
                      )}
                    </OmniCard>
                  </OmniBentoGrid>
                ),
              },
              {
                value: "receipt",
                label: "Receipt Review",
                content: (
                  <OmniCard accent="copper" className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Receipt className="h-4 w-4 text-[#E99B62]" />
                      <h2 className="font-display text-base font-bold">
                        Receipt Upload &amp; Editable Extraction
                      </h2>
                    </div>
                    <OmniFileUploader onFilesSelected={handleReceiptUpload} />
                    {receiptDraft && (
                      <div className="space-y-3 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-4">
                        <p className="text-xs text-[var(--omni-text-muted)]">
                          Extraction confidence: {Math.round(receiptDraft.ocr_confidence * 100)}% — verify before saving.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <OmniTextField
                            label="Merchant"
                            value={receiptDraft.merchant}
                            onChange={(e) => setReceiptDraft({ ...receiptDraft, merchant: e.target.value })}
                          />
                          <OmniTextField
                            label="Amount (₹)"
                            type="number"
                            value={receiptDraft.amount_major}
                            onChange={(e) => setReceiptDraft({ ...receiptDraft, amount_major: e.target.value })}
                          />
                        </div>
                        <OmniButton
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            addTxMut.mutate({
                              kind: "expense",
                              amount_minor: Math.round(Number(receiptDraft.amount_major) * 100),
                              merchant: receiptDraft.merchant,
                              is_subscription: false,
                              receipt_storage_key: receiptDraft.receipt_storage_key,
                              ocr_confidence: receiptDraft.ocr_confidence,
                            })
                          }
                        >
                          Confirm &amp; Save Transaction
                        </OmniButton>
                      </div>
                    )}
                  </OmniCard>
                ),
              },
              {
                value: "goals",
                label: "Savings Goals & Affordability",
                content: (
                  <OmniBentoGrid>
                    <OmniCard accent="teal" className="space-y-4 md:col-span-6">
                      <h2 className="font-display text-base font-bold">Savings Goals</h2>
                      <div className="grid grid-cols-2 gap-3">
                        <OmniTextField label="Goal Title" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Emergency Fund" />
                        <OmniTextField label="Target (₹)" type="number" value={goalTargetMajor} onChange={(e) => setGoalTargetMajor(e.target.value)} placeholder="50000" />
                      </div>
                      <OmniButton size="sm" variant="primary" disabled={!goalTitle || !goalTargetMajor} onClick={() => addGoalMut.mutate()}>
                        Create Goal
                      </OmniButton>
                      <div className="space-y-3">
                        {(goalsQ.data?.data || []).map((g) => (
                          <OmniProgressBar
                            key={g.id}
                            label={`${g.title} (₹${g.current_minor / 100} / ₹${g.target_minor / 100})`}
                            value={g.current_minor}
                            max={g.target_minor}
                          />
                        ))}
                      </div>
                    </OmniCard>

                    <OmniCard accent="copper" className="space-y-4 md:col-span-6">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="h-4 w-4 text-[#E99B62]" />
                        <h2 className="font-display text-base font-bold">
                          Purchase Affordability Analysis
                        </h2>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <OmniTextField label="Item" value={purchaseItem} onChange={(e) => setPurchaseItem(e.target.value)} placeholder="Linen Shirt" />
                        <OmniTextField label="Price (₹)" type="number" value={purchasePriceMajor} onChange={(e) => setPurchasePriceMajor(e.target.value)} placeholder="2500" />
                        <OmniSelect
                          label="Category"
                          value={purchaseCat}
                          onValueChange={setPurchaseCat}
                          options={[
                            { value: "Tops", label: "Tops" },
                            { value: "Bottoms", label: "Bottoms" },
                            { value: "Outerwear", label: "Outerwear" },
                            { value: "Shoes", label: "Shoes" },
                          ]}
                        />
                      </div>
                      <OmniButton size="sm" variant="chromatic" onClick={handleAnalyzePurchase}>
                        Evaluate Purchase
                      </OmniButton>
                      {purchaseVerdict && (
                        <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] p-4 text-xs space-y-1">
                          <p className="font-display text-sm font-bold text-[#268E82]">
                            Verdict: {purchaseVerdict.verdict}
                          </p>
                          <p>Similar owned in OmniCloset: {purchaseVerdict.similar_owned_count}</p>
                          <p>Remaining budget after purchase: ₹{Math.round(purchaseVerdict.after_purchase_minor / 100)}</p>
                        </div>
                      )}
                    </OmniCard>
                  </OmniBentoGrid>
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
