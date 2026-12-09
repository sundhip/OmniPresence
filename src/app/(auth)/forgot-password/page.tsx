"use client";

import React, { useState } from "react";
import Link from "next/link";
import { omniApi, OmniApiError } from "@/lib/api/client";
import { OmniButton, OmniStateBanner, OmniTextField } from "@/components/omnifluid";
import { AuthShell, PasswordField } from "@/components/auth/AuthShell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<"request" | "confirm" | "done">("request");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await omniApi.requestPasswordReset(email);
      if (res.data.dev_reset_token) {
        setToken(res.data.dev_reset_token);
      }
      setStep("confirm");
    } catch (err) {
      setError(err instanceof OmniApiError ? err.message : "Request failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await omniApi.confirmPasswordReset(token, newPassword);
      setStep("done");
    } catch (err) {
      setError(err instanceof OmniApiError ? err.message : "Reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Recover access to your omniXperience account."
    >
      {error && <div className="mb-4"><OmniStateBanner kind="error" title="Error" description={error} /></div>}

      {step === "request" && (
        <form onSubmit={handleRequest} className="space-y-4">
          <OmniTextField
            label="Account Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <OmniButton type="submit" className="w-full" isLoading={loading}>
            Request Reset Token
          </OmniButton>
        </form>
      )}

      {step === "confirm" && (
        <form onSubmit={handleConfirm} className="space-y-4">
          <OmniTextField
            label="Reset Token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
          <PasswordField
            label="New Password"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
          />
          <OmniButton type="submit" className="w-full" isLoading={loading}>
            Update Password
          </OmniButton>
        </form>
      )}

      {step === "done" && (
        <OmniStateBanner
          kind="success"
          title="Password updated"
          description="You can now sign in with your new password."
        />
      )}

      <p className="mt-4 text-center text-xs text-[var(--omni-text-muted)]">
        <Link href="/login" className="text-[var(--omni-accent-contrast)] hover:underline">
          Return to Sign In
        </Link>
      </p>
    </AuthShell>
  );
}
