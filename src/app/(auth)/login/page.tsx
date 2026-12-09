"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useAuth } from "@/context/AuthContext";
import { omniApi, OmniApiError } from "@/lib/api/client";
import { OmniButton, OmniStateBanner, OmniTextField } from "@/components/omnifluid";
import { AuthShell, PasswordField } from "@/components/auth/AuthShell";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export default function LoginPage() {
  const router = useRouter();
  const { demoSignIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const googleConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setFieldErrors({ email: flat.email?.[0], password: flat.password?.[0] });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await omniApi.login({ email: parsed.data.email, password: parsed.data.password });
      omniApi.setAccessToken(res.data.access_token);
      localStorage.setItem("omnixperience_access_token", res.data.access_token);
      localStorage.setItem("omnixperience_refresh_token", res.data.refresh_token);
      localStorage.setItem("omnixperience_user_email", res.data.user.email);
      router.push("/home");
    } catch (err) {
      setServerError(
        err instanceof OmniApiError
          ? err.message
          : "Unable to reach authentication server."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    await demoSignIn();
    router.push("/home");
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your private omniXperience workspace."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <OmniStateBanner kind="error" title="Sign in failed" description={serverError} />
        )}
        <OmniTextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          placeholder="you@domain.com"
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
        />
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs text-[var(--omni-accent-contrast)] hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <OmniButton type="submit" variant="primary" className="w-full" isLoading={loading}>
          Sign In
        </OmniButton>
      </form>

      <div className="mt-5 space-y-2.5 border-t border-[var(--omni-border-subtle)] pt-4">
        <OmniButton
          variant="secondary"
          className="w-full"
          disabled={!googleConfigured}
          title={googleConfigured ? "Sign in with Google" : "Google OAuth is not configured"}
        >
          {googleConfigured ? "Continue with Google" : "Google Sign-In (Not Configured)"}
        </OmniButton>
        <OmniButton variant="tonal" className="w-full" onClick={handleDemo}>
          Explore Isolated Demo Mode
        </OmniButton>
      </div>

      <p className="mt-4 text-center text-xs text-[var(--omni-text-muted)]">
        New to omniXperience?{" "}
        <Link href="/signup" className="font-semibold text-[var(--omni-accent-contrast)] hover:underline">
          Create account
        </Link>
      </p>
    </AuthShell>
  );
}
