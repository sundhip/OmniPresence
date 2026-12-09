"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpDown, Search } from "lucide-react";

export interface OmniColumn<T> {
  key: keyof T;
  header: string;
  align?: "left" | "right";
  render?: (row: T) => React.ReactNode;
}

export function OmniDataTable<T extends { id: string }>({
  rows,
  columns,
  searchPlaceholder = "Filter rows...",
}: {
  rows: T[];
  columns: OmniColumn<T>[];
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<keyof T | null>(null);
  const [asc, setAsc] = useState(true);

  const processed = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? rows.filter((r) =>
          Object.values(r).some((v) => String(v).toLowerCase().includes(q))
        )
      : rows;
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const av = String(a[sortKey] ?? "");
      const bv = String(b[sortKey] ?? "");
      return asc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [rows, query, sortKey, asc]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3.5">
        <Search className="h-4 w-4 text-[var(--omni-text-muted)]" />
        <input
          aria-label={searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-10 w-full bg-transparent text-sm text-[var(--omni-text-primary)] placeholder:text-[var(--omni-text-muted)] focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-[16px] border border-[var(--omni-border)] bg-[var(--omni-surface)]">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] text-xs text-[var(--omni-text-muted)]">
            <tr>
              {columns.map((col) => (
                <th key={String(col.key)} className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortKey === col.key) {
                        setAsc((a) => !a);
                      } else {
                        setSortKey(col.key);
                        setAsc(true);
                      }
                    }}
                    className="omni-focus-ring inline-flex items-center gap-1.5 rounded hover:text-[var(--omni-text-primary)]"
                  >
                    <span>{col.header}</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--omni-border-subtle)]">
            {processed.map((row) => (
              <tr
                key={row.id}
                className="hover:bg-[var(--omni-surface-subtle)]/50 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={String(col.key)}
                    className={`px-4 py-3 ${
                      col.align === "right" ? "text-right omni-tabular" : ""
                    }`}
                  >
                    {col.render ? col.render(row) : String(row[col.key] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
