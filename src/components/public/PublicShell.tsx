"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, SunMoon, X } from "lucide-react";
import { useOmniAdapt } from "@/context/OmniAdaptContext";
import { OmniButton, OmniIconButton } from "@/components/omnifluid";

const NAV_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/help", label: "Help" },
];

export function PublicShell({ children }: { children: React.ReactNode }) {
  const { resolvedTheme, updatePrefs } = useOmniAdapt();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--omni-canvas)] text-[var(--omni-text-primary)] flex flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--omni-border)] bg-[var(--omni-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3.5 md:px-8">
          <Link
            href="/"
            className="omni-focus-ring flex items-center gap-2.5 rounded-[12px]"
          >
            <span className="omni-gradient-fusion flex h-9 w-9 items-center justify-center rounded-[11px] font-display text-sm font-extrabold text-white">
              X
            </span>
            <span className="font-display text-base font-bold tracking-tight">
              omniXperience
            </span>
          </Link>

          <nav
            aria-label="Public navigation"
            className="hidden md:flex items-center gap-6 text-sm text-[var(--omni-text-secondary)]"
          >
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="omni-focus-ring rounded px-1 py-0.5 hover:text-[var(--omni-text-primary)] transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <OmniIconButton
              label="Toggle color theme"
              size="sm"
              variant="ghost"
              onClick={() =>
                updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" })
              }
            >
              <SunMoon className="h-4 w-4" />
            </OmniIconButton>
            <Link href="/login">
              <OmniButton size="sm" variant="ghost">
                Sign In
              </OmniButton>
            </Link>
            <Link href="/signup">
              <OmniButton size="sm" variant="primary">
                Get Started
              </OmniButton>
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <OmniIconButton
              label="Toggle color theme"
              size="sm"
              variant="ghost"
              onClick={() =>
                updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" })
              }
            >
              <SunMoon className="h-4 w-4" />
            </OmniIconButton>
            <OmniIconButton
              label={mobileOpen ? "Close menu" : "Open menu"}
              size="sm"
              variant="secondary"
              onClick={() => setMobileOpen((o) => !o)}
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </OmniIconButton>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-[var(--omni-border)] bg-[var(--omni-surface)] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              {NAV_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[10px] px-3 py-2 text-sm font-medium text-[var(--omni-text-secondary)] hover:bg-[var(--omni-surface-subtle)]"
                >
                  {l.label}
                </Link>
              ))}
              <div className="flex gap-2 pt-2 border-t border-[var(--omni-border-subtle)]">
                <Link href="/login" className="flex-1">
                  <OmniButton size="sm" variant="secondary" className="w-full">
                    Sign In
                  </OmniButton>
                </Link>
                <Link href="/signup" className="flex-1">
                  <OmniButton size="sm" variant="primary" className="w-full">
                    Get Started
                  </OmniButton>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[var(--omni-border)] bg-[var(--omni-surface)] py-10">
        <div className="mx-auto grid max-w-[1320px] grid-cols-2 gap-8 px-4 md:grid-cols-4 md:px-8">
          <div className="col-span-2 md:col-span-1 space-y-2">
            <p className="font-display text-sm font-bold">omniXperience</p>
            <p className="text-xs text-[var(--omni-text-muted)]">
              One Intelligence. Infinite Experiences.
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-[var(--omni-text-primary)]">Platform</p>
            <ul className="space-y-1.5 text-[var(--omni-text-muted)]">
              <li><Link href="/features" className="hover:text-[var(--omni-text-primary)]">Features</Link></li>
              <li><Link href="/roadmap" className="hover:text-[var(--omni-text-primary)]">Roadmap</Link></li>
              <li><Link href="/design-system" className="hover:text-[var(--omni-text-primary)]">OmniFluid UI</Link></li>
              <li><Link href="/motion-playground" className="hover:text-[var(--omni-text-primary)]">OmniMotion</Link></li>
            </ul>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-[var(--omni-text-primary)]">Company</p>
            <ul className="space-y-1.5 text-[var(--omni-text-muted)]">
              <li><Link href="/about" className="hover:text-[var(--omni-text-primary)]">About</Link></li>
              <li><Link href="/contact" className="hover:text-[var(--omni-text-primary)]">Contact</Link></li>
              <li><Link href="/help" className="hover:text-[var(--omni-text-primary)]">Help Center</Link></li>
            </ul>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-[var(--omni-text-primary)]">Trust &amp; Legal</p>
            <ul className="space-y-1.5 text-[var(--omni-text-muted)]">
              <li><Link href="/privacy" className="hover:text-[var(--omni-text-primary)]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[var(--omni-text-primary)]">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
