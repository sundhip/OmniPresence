"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { omniApi, OmniApiError } from "@/lib/api/client";
import { OmniButton, OmniStateBanner, OmniTextField } from "@/components/omnifluid";
import { AuthShell, PasswordField } from "@/components/auth/AuthShell";

const signupSchema = z
  .object({
    displayName: z.string().min(1, "Display name is required.").max(120),
    email: z.string().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      message: "Please accept the Privacy Policy and Terms.",
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export default function SignupPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const parsed = signupSchema.safeParse({
      displayName,
      email,
      password,
      confirmPassword,
      acceptTerms,
    });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({
        displayName: flat.displayName?.[0],
        email: flat.email?.[0],
        password: flat.password?.[0],
        confirmPassword: flat.confirmPassword?.[0],
        acceptTerms: flat.acceptTerms?.[0],
      });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const res = await omniApi.register({
        display_name: parsed.data.displayName,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      omniApi.setAccessToken(res.data.access_token);
      localStorage.setItem("omnixperience_access_token", res.data.access_token);
      localStorage.setItem("omnixperience_refresh_token", res.data.refresh_token);
      localStorage.setItem("omnixperience_user_email", res.data.user.email);
      localStorage.setItem("omnixperience_display_name", parsed.data.displayName);
      router.push("/onboarding");
    } catch (err) {
      setServerError(
        err instanceof OmniApiError
          ? err.message
          : "Unable to reach registration server."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Private, user-scoped personal intelligence."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <OmniStateBanner kind="error" title="Registration failed" description={serverError} />
        )}
        <OmniTextField
          label="Display Name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          error={errors.displayName}
          placeholder="Alex Mercer"
        />
        <OmniTextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          placeholder="you@domain.com"
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
        />
        <PasswordField
          label="Confirm Password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          error={errors.confirmPassword}
          autoComplete="new-password"
        />
        <label className="flex items-start gap-2.5 text-xs text-[var(--omni-text-secondary)]">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            className="mt-0.5 accent-[#7265E8]"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="underline">Terms</Link> and{" "}
            <Link href="/privacy" className="underline">Privacy Policy</Link>.
          </span>
        </label>
        {errors.acceptTerms && (
          <p className="text-xs text-[var(--omni-error)]">{errors.acceptTerms}</p>
        )}
        <OmniButton type="submit" variant="chromatic" className="w-full" isLoading={loading}>
          Create Account &amp; Continue
        </OmniButton>
      </form>
      <p className="mt-4 text-center text-xs text-[var(--omni-text-muted)]">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[var(--omni-accent-contrast)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
