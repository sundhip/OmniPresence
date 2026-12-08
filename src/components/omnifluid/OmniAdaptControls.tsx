"use client";

import React from "react";
import {
  OmniAccent,
  OmniDensity,
  OmniFontScale,
  OmniMotionIntensity,
  OmniThemeMode,
  useOmniAdapt,
} from "@/context/OmniAdaptContext";
import { OmniButton } from "./Button";
import { OmniCard } from "./BentoCard";

const ACCENT_OPTIONS: { id: OmniAccent; label: string; hex: string }[] = [
  { id: "fusion-violet", label: "Fusion Violet", hex: "#7265E8" },
  { id: "solar-copper", label: "Solar Copper", hex: "#E99B62" },
  { id: "mineral-teal", label: "Mineral Teal", hex: "#268E82" },
  { id: "electric-cobalt", label: "Electric Cobalt", hex: "#4275D9" },
];

export function OmniAdaptControls() {
  const { prefs, updatePrefs, resetPrefs, isSaving } = useOmniAdapt();

  return (
    <OmniCard accent="violet" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-[var(--omni-text-primary)]">
            OmniAdapt Appearance
          </h3>
          <p className="text-xs text-[var(--omni-text-muted)]">
            Customize theme, accent, density, motion, and typography scale.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isSaving && (
            <span className="text-xs text-[var(--omni-text-muted)]">
              Syncing...
            </span>
          )}
          <OmniButton size="sm" variant="ghost" onClick={resetPrefs}>
            Reset
          </OmniButton>
        </div>
      </div>

      {/* Theme Mode */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-[var(--omni-text-secondary)]">
          Theme Mode
        </span>
        <div className="grid grid-cols-3 gap-2">
          {(["dark", "light", "system"] as OmniThemeMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={prefs.theme === mode}
              onClick={() => updatePrefs({ theme: mode })}
              className={`omni-focus-ring rounded-[12px] border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                prefs.theme === mode
                  ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                  : "border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] text-[var(--omni-text-secondary)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Accent Selection */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-[var(--omni-text-secondary)]">
          Primary Accent
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ACCENT_OPTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={prefs.accent === a.id}
              onClick={() => updatePrefs({ accent: a.id })}
              className={`omni-focus-ring flex items-center gap-2 rounded-[12px] border px-3 py-2 text-xs font-medium transition-colors ${
                prefs.accent === a.id
                  ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-text-primary)]"
                  : "border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] text-[var(--omni-text-secondary)]"
              }`}
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: a.hex }}
              />
              <span className="truncate">{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Density & Font Scale */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[var(--omni-text-secondary)]">
            Density
          </span>
          <div className="flex gap-1.5">
            {(["compact", "comfortable", "spacious"] as OmniDensity[]).map(
              (d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={prefs.density === d}
                  onClick={() => updatePrefs({ density: d })}
                  className={`omni-focus-ring flex-1 rounded-[10px] border px-2 py-1.5 text-[11px] font-medium capitalize ${
                    prefs.density === d
                      ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                      : "border-[var(--omni-border)] text-[var(--omni-text-muted)]"
                  }`}
                >
                  {d}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[var(--omni-text-secondary)]">
            Motion Intensity
          </span>
          <div className="flex gap-1.5">
            {(["full", "reduced", "none"] as OmniMotionIntensity[]).map(
              (m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={prefs.motion === m}
                  onClick={() => updatePrefs({ motion: m })}
                  className={`omni-focus-ring flex-1 rounded-[10px] border px-2 py-1.5 text-[11px] font-medium capitalize ${
                    prefs.motion === m
                      ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                      : "border-[var(--omni-border)] text-[var(--omni-text-muted)]"
                  }`}
                >
                  {m}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[var(--omni-text-secondary)]">
            Font Scale
          </span>
          <div className="flex gap-1.5">
            {(["sm", "base", "lg"] as OmniFontScale[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={prefs.fontScale === s}
                onClick={() => updatePrefs({ fontScale: s })}
                className={`omni-focus-ring flex-1 rounded-[10px] border px-2 py-1.5 text-[11px] font-medium uppercase ${
                  prefs.fontScale === s
                    ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                    : "border-[var(--omni-border)] text-[var(--omni-text-muted)]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    </OmniCard>
  );
}
