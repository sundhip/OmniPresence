"use client";

import React, { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { useOmniAdapt } from "@/context/OmniAdaptContext";
import { OmniCard } from "./BentoCard";

export function OmniChart({
  option,
  height = 240,
  ariaLabel = "Analytics chart",
}: {
  option: echarts.EChartsOption;
  height?: number;
  ariaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useOmniAdapt();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el);
    const textColor = resolvedTheme === "dark" ? "#C9C4E7" : "#3C4055";
    const splitLineColor =
      resolvedTheme === "dark"
        ? "rgba(201,196,231,0.10)"
        : "rgba(17,19,27,0.08)";

    chart.setOption({
      color: ["#7265E8", "#268E82", "#E99B62", "#4275D9", "#C9C4E7"],
      backgroundColor: "transparent",
      textStyle: { color: textColor, fontFamily: "var(--font-geist), sans-serif" },
      grid: { left: 36, right: 16, top: 24, bottom: 28 },
      xAxis: {
        axisLine: { lineStyle: { color: splitLineColor } },
        axisLabel: { color: textColor, fontSize: 11 },
      },
      yAxis: {
        splitLine: { lineStyle: { color: splitLineColor } },
        axisLabel: { color: textColor, fontSize: 11 },
      },
      ...option,
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [option, resolvedTheme]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ height }}
      className="w-full"
    />
  );
}

export function OmniMetricCard({
  label,
  value,
  delta,
  tone = "teal",
  accent = "violet",
}: {
  label: string;
  value: string;
  delta?: string;
  tone?: "teal" | "copper" | "cobalt" | "violet";
  accent?: "violet" | "copper" | "teal" | "cobalt";
}) {
  const toneCls = {
    teal: "bg-[var(--omni-teal-soft)] text-[var(--omni-teal)]",
    copper: "bg-[var(--omni-copper-soft)] text-[var(--omni-copper)]",
    cobalt: "bg-[var(--omni-cobalt-soft)] text-[var(--omni-cobalt)]",
    violet: "bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]",
  }[tone];

  return (
    <OmniCard accent={accent}>
      <p className="text-xs font-medium text-[var(--omni-text-muted)]">
        {label}
      </p>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="omni-tabular font-display text-2xl font-bold tracking-tight text-[var(--omni-text-primary)]">
          {value}
        </span>
        {delta && (
          <span
            className={`omni-tabular rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneCls}`}
          >
            {delta}
          </span>
        )}
      </div>
    </OmniCard>
  );
}
