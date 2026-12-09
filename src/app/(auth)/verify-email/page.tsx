"use client";

import React, { useState } from "react";
import Link from "next/link";
import { omniApi, OmniApiError } from "@/lib/api/client";
import { OmniButton, OmniStateBanner, OmniTextField } from "@/components/omnifluid";
import { AuthShell } from "@/components/auth/AuthShell";

export default function VerifyEmailPage() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setLoading(true);
    try {
      await omniApi.verifyEmail(token.trim());
      setStatus("success");
      setMessage("Your email address has been verified.");
    } catch (err) {
      setStatus("error");
      setMessage(
        err instanceof OmniApiError ? err.message : "Verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Verify your email"
      subtitle="Enter the verification token sent to your inbox."
    >
      <form onSubmit={handleVerify} className="space-y-4">
        {status === "success" && (
          <OmniStateBanner kind="success" title="Email Verified" description={message} />
        )}
        {status === "error" && (
          <OmniStateBanner kind="error" title="Verification Error" description={message} />
        )}
        <OmniTextField
          label="Verification Token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Paste verification token"
          required
        />
        <OmniButton type="submit" className="w-full" isLoading={loading}>
          Verify Email
        </OmniButton>
      </form>
      <p className="mt-4 text-center text-xs text-[var(--omni-text-muted)]">
        <Link href="/login" className="text-[var(--omni-accent-contrast)] hover:underline">
          Back to Sign In
        </Link>
      </p>
    </AuthShell>
  );
}
