"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useOmniAdapt } from "@/context/OmniAdaptContext";
import { useAuth } from "@/context/AuthContext";
import { omniApi } from "@/lib/api/client";
import {
  OmniAdaptControls,
  OmniButton,
  OmniCard,
  OmniProgressBar,
  OmniSelect,
  OmniStateBanner,
  OmniSwitch,
  OmniTextField,
} from "@/components/omnifluid";
import { AuthShell } from "@/components/auth/AuthShell";

const STEPS = [
  { id: "profile", title: "Basic Profile", optional: false },
  { id: "modules", title: "Preferred Modules", optional: true },
  { id: "style", title: "Style Preferences", optional: true },
  { id: "appearance", title: "Appearance", optional: true },
  { id: "location", title: "Location Permission", optional: true },
  { id: "memory", title: "AI Memory", optional: true },
  { id: "notifications", title: "Notifications", optional: true },
];

const MODULE_CHOICES = [
  "OmniCloset",
  "OmniStudio",
  "OmniFinance",
  "OmniPlan",
  "OmniTransit",
  "OmniMemory",
];

export default function OnboardingPage() {
  const router = useRouter();
  const { prefs } = useOmniAdapt();
  const { signUp: syncLocalSession } = useAuth();

  const [stepIdx, setStepIdx] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [location, setLocation] = useState("Bengaluru");
  const [timezoneName, setTimezoneName] = useState("Asia/Kolkata");
  const [selectedModules, setSelectedModules] = useState<string[]>([
    "OmniCloset",
    "OmniPlan",
    "OmniFinance",
  ]);
  const [primaryStyle, setPrimaryStyle] = useState("Minimalist");
  const [preferredFit, setPreferredFit] = useState("Tailored");
  const [allowLocation, setAllowLocation] = useState(false);
  const [allowAIMemory, setAllowAIMemory] = useState(true);
  const [allowNotifications, setAllowNotifications] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const savedName = localStorage.getItem("omnixperience_display_name");
    if (savedName) setDisplayName(savedName);
  }, []);

  const current = STEPS[stepIdx];

  const toggleModule = (mod: string) => {
    setSelectedModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const finishOnboarding = async () => {
    setError(null);
    setSaving(true);
    try {
      const token = localStorage.getItem("omnixperience_access_token");
      const email = localStorage.getItem("omnixperience_user_email") || "user@omnixperience.dev";
      const finalName = displayName.trim() || "omniXperience User";

      if (token) {
        omniApi.setAccessToken(token);
        await omniApi.updateProfile({
          display_name: finalName,
          location: allowLocation ? location : undefined,
          timezone_name: timezoneName,
          onboarding_completed: true,
        });
        await omniApi.updatePreferences({
          primary_style: primaryStyle,
          preferred_fit: preferredFit,
          theme_mode: prefs.theme,
          reduced_motion: prefs.motion !== "full",
        });
        await omniApi.recordConsent({ consent_type: "location_weather", granted: allowLocation });
        await omniApi.recordConsent({ consent_type: "ai_memory", granted: allowAIMemory });
        await omniApi.recordConsent({ consent_type: "op_pulse_notifications", granted: allowNotifications });
      }

      // Keep web AuthContext hydrated for dashboard navigation
      await syncLocalSession(finalName, email);
      localStorage.setItem("omnixperience_onboarding_completed", "true");
      router.push("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save onboarding.");
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    if (stepIdx === 0 && !displayName.trim()) {
      setError("Please enter your display name.");
      return;
    }
    setError(null);
    if (stepIdx < STEPS.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      finishOnboarding();
    }
  };

  const handleSkip = () => {
    setError(null);
    if (stepIdx < STEPS.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      finishOnboarding();
    }
  };

  return (
    <AuthShell
      title={`Onboarding · ${current.title}`}
      subtitle={`Step ${stepIdx + 1} of ${STEPS.length}${current.optional ? " (Optional)" : ""}`}
    >
      <div className="space-y-5">
        <OmniProgressBar
          label="Setup Progress"
          value={stepIdx + 1}
          max={STEPS.length}
        />

        {error && (
          <OmniStateBanner kind="error" title="Check input" description={error} />
        )}

        {stepIdx === 0 && (
          <div className="space-y-4">
            <OmniTextField
              label="Display Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
            />
            <OmniTextField
              label="City / Region"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <OmniTextField
              label="Timezone"
              value={timezoneName}
              onChange={(e) => setTimezoneName(e.target.value)}
            />
          </div>
        )}

        {stepIdx === 1 && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--omni-text-secondary)]">
              Choose which modules to surface first in your workspace.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {MODULE_CHOICES.map((mod) => {
                const active = selectedModules.includes(mod);
                return (
                  <button
                    key={mod}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleModule(mod)}
                    className={`omni-focus-ring rounded-[12px] border px-3 py-2.5 text-xs font-medium ${
                      active
                        ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                        : "border-[var(--omni-border)] text-[var(--omni-text-secondary)]"
                    }`}
                  >
                    {mod}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {stepIdx === 2 && (
          <div className="space-y-4">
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
          </div>
        )}

        {stepIdx === 3 && <OmniAdaptControls />}

        {stepIdx === 4 && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-[var(--omni-text-secondary)]">
              <strong>Why we ask:</strong> Location is used solely to fetch local
              weather forecasts for outfit layering and compute OmniTransit departure
              times. You can skip this or enter a city manually later.
            </p>
            <OmniSwitch
              label="Enable Location Context"
              description="Weather-aware outfits and transit departure estimates."
              checked={allowLocation}
              onCheckedChange={setAllowLocation}
            />
          </div>
        )}

        {stepIdx === 5 && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-[var(--omni-text-secondary)]">
              <strong>Why we ask:</strong> AI Memory lets OmniTwin retain preferences
              and feedback you explicitly approve. You can inspect or erase memories anytime.
            </p>
            <OmniSwitch
              label="Enable OmniTwin AI Memory"
              description="Remember approved style, budget, and schedule preferences."
              checked={allowAIMemory}
              onCheckedChange={setAllowAIMemory}
            />
          </div>
        )}

        {stepIdx === 6 && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-[var(--omni-text-secondary)]">
              <strong>Why we ask:</strong> OP Pulse sends timely reminders for event
              dress codes, rain alerts, and budget thresholds.
            </p>
            <OmniSwitch
              label="Enable OP Pulse Notifications"
              description="Receive proactive preparation and weather alerts."
              checked={allowNotifications}
              onCheckedChange={setAllowNotifications}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--omni-border-subtle)]">
          <OmniButton
            variant="ghost"
            size="sm"
            disabled={stepIdx === 0 || saving}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            Back
          </OmniButton>
          <div className="flex items-center gap-2">
            {current.optional && (
              <OmniButton variant="secondary" size="sm" disabled={saving} onClick={handleSkip}>
                Skip
              </OmniButton>
            )}
            <OmniButton variant="primary" size="sm" isLoading={saving} onClick={handleNext}>
              {stepIdx === STEPS.length - 1 ? "Finish Setup" : "Continue"}
            </OmniButton>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
