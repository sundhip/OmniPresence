"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { omniApi } from "@/lib/api/client";

export type OmniThemeMode = "dark" | "light" | "system";
export type OmniAccent = "fusion-violet" | "solar-copper" | "mineral-teal" | "electric-cobalt";
export type OmniDensity = "compact" | "comfortable" | "spacious";
export type OmniMotionIntensity = "full" | "reduced" | "none";
export type OmniFontScale = "sm" | "base" | "lg";
export type OmniNavPosition = "sidebar" | "compact-rail";

export interface OmniAdaptPreferences {
  theme: OmniThemeMode;
  accent: OmniAccent;
  density: OmniDensity;
  motion: OmniMotionIntensity;
  fontScale: OmniFontScale;
  navLayout: OmniNavPosition;
  pinnedWidgets: string[];
}

const DEFAULT_PREFERENCES: OmniAdaptPreferences = {
  theme: "dark",
  accent: "fusion-violet",
  density: "comfortable",
  motion: "full",
  fontScale: "base",
  navLayout: "sidebar",
  pinnedWidgets: ["op-ai", "closet", "finance", "plan"],
};

const STORAGE_KEY = "omnixperience_adapt_prefs_v1";

interface OmniAdaptContextValue {
  prefs: OmniAdaptPreferences;
  resolvedTheme: "dark" | "light";
  isSaving: boolean;
  updatePrefs: (partial: Partial<OmniAdaptPreferences>) => void;
  resetPrefs: () => void;
}

const OmniAdaptContext = createContext<OmniAdaptContextValue | undefined>(undefined);

export function OmniAdaptProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<OmniAdaptPreferences>(DEFAULT_PREFERENCES);
  const [resolvedTheme, setResolvedTheme] = useState<"dark" | "light">("dark");
  const [isSaving, setIsSaving] = useState(false);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OmniAdaptPreferences>;
        setPrefs((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  // Apply DOM attributes for theme, accent, density, motion, and font scale
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const active =
        prefs.theme === "system" ? (media.matches ? "dark" : "light") : prefs.theme;
      setResolvedTheme(active);
      root.setAttribute("data-omni-theme", active);
      root.classList.toggle("dark", active === "dark");
      root.classList.toggle("light", active === "light");
    };

    applyTheme();
    root.setAttribute("data-omni-accent", prefs.accent);
    root.setAttribute("data-omni-density", prefs.density);
    root.setAttribute("data-omni-motion", prefs.motion);
    root.setAttribute("data-omni-font-scale", prefs.fontScale);

    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [prefs]);

  const updatePrefs = useCallback((partial: Partial<OmniAdaptPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      // Best-effort sync to FastAPI if authenticated
      if (omniApi.hasAccessToken()) {
        setIsSaving(true);
        omniApi
          .updatePreferences({
            theme_mode: next.theme,
            reduced_motion: next.motion !== "full",
          })
          .catch(() => {})
          .finally(() => setIsSaving(false));
      }
      return next;
    });
  }, []);

  const resetPrefs = useCallback(() => {
    updatePrefs(DEFAULT_PREFERENCES);
  }, [updatePrefs]);

  return (
    <OmniAdaptContext.Provider
      value={{ prefs, resolvedTheme, isSaving, updatePrefs, resetPrefs }}
    >
      {children}
    </OmniAdaptContext.Provider>
  );
}

export function useOmniAdapt() {
  const ctx = useContext(OmniAdaptContext);
  if (!ctx) {
    throw new Error("useOmniAdapt must be used inside OmniAdaptProvider");
  }
  return ctx;
}
