"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  Command,
  Compass,
  Layers,
  LayoutGrid,
  LogOut,
  Navigation,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shirt,
  ShoppingBag,
  Sparkles,
  SunMoon,
  User,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useOmniAdapt } from "@/context/OmniAdaptContext";
import { omniApi } from "@/lib/api/client";
import {
  OmniButton,
  OmniCommandPalette,
  OmniDrawer,
  OmniDropdownMenu,
  OmniIconButton,
} from "@/components/omnifluid";

const NAV_ITEMS = [
  { href: "/home", label: "Command", shortLabel: "Home", icon: <Compass className="h-4 w-4" /> },
  { href: "/assistant", label: "OP AI", shortLabel: "OP AI", icon: <Sparkles className="h-4 w-4" /> },
  { href: "/canvas", label: "OmniCanvas", shortLabel: "Canvas", icon: <Layers className="h-4 w-4" /> },
  { href: "/insights", label: "OmniInsights", shortLabel: "Insights", icon: <BarChart3 className="h-4 w-4" /> },
  { href: "/sync", label: "OmniSync", shortLabel: "Sync", icon: <RefreshCw className="h-4 w-4" /> },
  { href: "/wardrobe", label: "OmniCloset", shortLabel: "Closet", icon: <Shirt className="h-4 w-4" /> },
  { href: "/outfits", label: "OmniStudio", shortLabel: "Studio", icon: <Palette className="h-4 w-4" /> },
  { href: "/finance", label: "OmniFinance", shortLabel: "Finance", icon: <Wallet className="h-4 w-4" /> },
  { href: "/calendar", label: "OmniPlan", shortLabel: "Plan", icon: <Calendar className="h-4 w-4" /> },
  { href: "/transit", label: "OmniTransit", shortLabel: "Transit", icon: <Navigation className="h-4 w-4" /> },
  { href: "/knowledge", label: "OmniMemory", shortLabel: "Memory", icon: <BookOpen className="h-4 w-4" /> },
  { href: "/marketplace", label: "OmniMarket", shortLabel: "Market", icon: <ShoppingBag className="h-4 w-4" /> },
  { href: "/profile", label: "OmniTwin", shortLabel: "Twin", icon: <User className="h-4 w-4" /> },
  { href: "/settings", label: "Settings", shortLabel: "Settings", icon: <Settings className="h-4 w-4" /> },
];

const MOBILE_DOCK_HREFS = ["/home", "/assistant", "/wardrobe", "/calendar"];

export function CommandShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { resolvedTheme, updatePrefs } = useOmniAdapt();

  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Hydrate omniApi token from localStorage on mount
  useEffect(() => {
    const token = localStorage.getItem("omnixperience_access_token");
    if (token) omniApi.setAccessToken(token);
  }, []);

  const currentLabel = useMemo(() => {
    const found = NAV_ITEMS.find((n) => pathname.startsWith(n.href));
    return found?.label || "Workspace";
  }, [pathname]);

  const handleLogout = async () => {
    localStorage.removeItem("omnixperience_access_token");
    localStorage.removeItem("omnixperience_refresh_token");
    omniApi.setAccessToken(null);
    await signOut();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[var(--omni-canvas)] text-[var(--omni-text-primary)] flex">
      {/* Desktop Sidebar & Tablet Rail */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden md:flex sticky top-0 h-screen flex-col justify-between border-r border-[var(--omni-border)] bg-[var(--omni-surface)] p-3 transition-all duration-200 ${
          collapsed ? "w-[74px]" : "md:w-[74px] lg:w-[236px]"
        }`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1.5">
            <Link href="/home" className="omni-focus-ring flex items-center gap-2.5 rounded-[10px]">
              <span className="omni-gradient-fusion flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] font-display text-sm font-extrabold text-white">
                X
              </span>
              {!collapsed && (
                <span className="hidden lg:inline font-display text-sm font-bold tracking-tight">
                  omniXperience
                </span>
              )}
            </Link>
            <OmniIconButton
              label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              size="sm"
              className="hidden lg:inline-flex"
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </OmniIconButton>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={item.label}
                  className={`omni-focus-ring flex items-center gap-3 rounded-[13px] px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                      : "text-[var(--omni-text-secondary)] hover:bg-[var(--omni-surface-subtle)] hover:text-[var(--omni-text-primary)]"
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="hidden lg:inline truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[var(--omni-border-subtle)] pt-3">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="omni-focus-ring flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-xs font-medium text-[var(--omni-text-muted)] hover:bg-[var(--omni-error-soft)] hover:text-[var(--omni-error)]"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="hidden lg:inline">Sign Out</span>}
            </button>
          ) : (
            <Link
              href="/login"
              className="omni-focus-ring flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-xs font-medium text-[var(--omni-accent-contrast)] hover:bg-[var(--omni-accent-soft)]"
            >
              <User className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="hidden lg:inline">Sign In</span>}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 md:pb-6">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-30 border-b border-[var(--omni-border)] bg-[var(--omni-canvas)]/90 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 px-3 py-3 md:px-6">
            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
              <Link href="/home" className="hidden sm:inline text-[var(--omni-text-muted)] hover:text-[var(--omni-text-primary)]">
                omniXperience
              </Link>
              <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-[var(--omni-text-muted)]" />
              <span className="truncate font-semibold text-[var(--omni-text-primary)]">
                {currentLabel}
              </span>
            </nav>

            {/* Global Search + Actions */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                aria-label="Search or run command"
                onClick={() => setCmdOpen(true)}
                className="omni-focus-ring flex h-9 items-center gap-2 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3 text-xs text-[var(--omni-text-muted)] hover:border-[var(--omni-border-strong)]"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Search or run command...</span>
                <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded bg-[var(--omni-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px]">
                  <Command className="h-2.5 w-2.5" />K
                </kbd>
              </button>

              <OmniDropdownMenu
                trigger={
                  <OmniButton
                    size="sm"
                    variant="tonal"
                    aria-label="Quick Action"
                    className="w-9 px-0 gap-0 sm:w-auto sm:px-3.5 sm:gap-1.5"
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    <span className="hidden sm:inline">Quick Action</span>
                  </OmniButton>
                }
                items={[
                  { id: "q-ai", label: "Ask OP AI", onSelect: () => router.push("/assistant") },
                  { id: "q-closet", label: "Add Garment", onSelect: () => router.push("/wardrobe") },
                  { id: "q-fin", label: "Open Finance", onSelect: () => router.push("/finance") },
                  { id: "q-plan", label: "Schedule Event", onSelect: () => router.push("/calendar") },
                ]}
              />

              <OmniIconButton
                label="Notifications"
                size="sm"
                variant="secondary"
                onClick={() => setNotifOpen(true)}
              >
                <Bell className="h-4 w-4" />
              </OmniIconButton>

              <OmniIconButton
                label="Toggle theme"
                size="sm"
                variant="ghost"
                onClick={() =>
                  updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" })
                }
              >
                <SunMoon className="h-4 w-4" />
              </OmniIconButton>

              <OmniDropdownMenu
                trigger={
                  <button
                    type="button"
                    aria-label="Account menu"
                    className="omni-focus-ring flex h-9 w-9 items-center justify-center rounded-full border border-[var(--omni-border)] bg-[var(--omni-accent-soft)] text-xs font-bold text-[var(--omni-accent-contrast)]"
                  >
                    {(user?.name || "U")[0].toUpperCase()}
                  </button>
                }
                items={[
                  { id: "p", label: "OmniTwin Profile", onSelect: () => router.push("/profile") },
                  { id: "s", label: "Settings", onSelect: () => router.push("/settings") },
                  { id: "out", label: "Sign Out", danger: true, onSelect: handleLogout },
                ]}
              />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
      </div>

      {/* Adaptive Mobile Dock */}
      <nav
        aria-label="Mobile navigation dock"
        className="fixed bottom-3 left-3 right-3 z-40 flex md:hidden items-center justify-around rounded-[18px] border border-[var(--omni-border-strong)] bg-[var(--omni-surface-elevated)] px-2 py-1.5 shadow-[var(--omni-shadow-elevated)]"
      >
        {NAV_ITEMS.filter((i) => MOBILE_DOCK_HREFS.includes(i.href)).map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`omni-focus-ring flex min-h-[44px] min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-medium ${
                active
                  ? "bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                  : "text-[var(--omni-text-muted)]"
              }`}
            >
              {item.icon}
              <span className="whitespace-nowrap">{item.shortLabel}</span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-label="All modules"
          onClick={() => setMobileNavOpen(true)}
          className="omni-focus-ring flex min-h-[44px] min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-medium text-[var(--omni-text-muted)]"
        >
          <LayoutGrid className="h-4 w-4" />
          <span className="whitespace-nowrap">More</span>
        </button>
      </nav>

      {/* Mobile All-Modules Drawer */}
      <OmniDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        title="All omniXperience Modules"
      >
        <div className="grid grid-cols-2 gap-2">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`omni-focus-ring flex items-center gap-2.5 rounded-[12px] border px-3 py-2.5 text-xs font-medium ${
                  active
                    ? "border-[var(--omni-accent)] bg-[var(--omni-accent-soft)] text-[var(--omni-accent-contrast)]"
                    : "border-[var(--omni-border)] bg-[var(--omni-surface)] text-[var(--omni-text-primary)]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </OmniDrawer>

      {/* Global Command Palette */}
      <OmniCommandPalette
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        items={[
          ...NAV_ITEMS.map((n) => ({
            id: `nav-${n.href}`,
            label: `Go to ${n.label}`,
            group: "Navigation",
            onSelect: () => router.push(n.href),
          })),
          {
            id: "theme-toggle",
            label: "Toggle Dark / Light Theme",
            group: "Appearance",
            onSelect: () =>
              updatePrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" }),
          },
        ]}
      />

      {/* Notification Center Drawer */}
      <OmniDrawer
        open={notifOpen}
        onOpenChange={setNotifOpen}
        title="OP Pulse · Notifications"
      >
        <p className="text-xs text-[var(--omni-text-secondary)]">
          Proactive reminders and cross-module updates appear here when triggered by your schedule or budgets.
        </p>
      </OmniDrawer>
    </div>
  );
}
