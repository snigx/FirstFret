"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Compass,
  Ear,
  Flame,
  Guitar,
  History,
  Home,
  Loader2,
  LogOut,
  Menu,
  Mic,
  Moon,
  Music,
  Radio,
  Settings,
  Sliders,
  Sun,
  X,
} from "lucide-react";
import { useAppStore, type InstrumentType } from "@/store/useAppStore";
import { MetronomeDock } from "@/components/MetronomeWidget";

interface AppShellProps {
  children: React.ReactNode;
  userName?: string | null;
  userEmail?: string | null;
  initialSettings?: {
    activeInstrument: InstrumentType;
    handedness: "RIGHT" | "LEFT";
    theme: "dark" | "light";
    noMicMode: boolean;
    audioLatencyOffsetMs?: number;
    zenMode?: boolean;
  };
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/tuner", label: "Tuner", icon: Mic },
  { href: "/songs", label: "Songs", icon: Music },
  { href: "/chords", label: "Chords", icon: Sliders },
];

const EXTRA_NAV_ITEMS = [
  { href: "/practice", label: "Practice", icon: Flame },
  { href: "/jam", label: "Jam Tracks", icon: Radio },
  { href: "/fretboard", label: "Fretboard", icon: Compass },
  { href: "/journal", label: "Practice Journal", icon: History },
  { href: "/ear-training", label: "Ear Training", icon: Ear },
];

export function AppShell({
  children,
  userName,
  userEmail,
  initialSettings,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreNavOpen, setMoreNavOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const {
    activeInstrument,
    handedness,
    theme,
    setActiveInstrument,
    setTheme,
    hydrate,
  } = useAppStore();

  useEffect(() => {
    setMoreNavOpen(false);
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (initialSettings) {
      hydrate(initialSettings);
    }
  }, [initialSettings, hydrate]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  async function handleInstrumentSwitch(next: InstrumentType) {
    setActiveInstrument(next);
    await fetch("/api/me/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activeInstrument: next }),
    }).catch(() => { });
    router.refresh();
  }

  async function handleThemeToggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    await fetch("/api/me/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: next }),
    }).catch(() => { });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <div className="min-h-screen flex flex-col xl:flex-row bg-slate-50 dark:bg-surface-950 text-slate-900 dark:text-slate-100">
      {/* Laptop / Desktop Persistent Sidebar (xl+) */}
      <aside
        data-testid="desktop-sidebar"
        className="hidden xl:flex xl:flex-col xl:w-64 xl:fixed xl:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 px-4 py-6"
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 px-2 mb-6 min-h-[44px] text-xl font-bold tracking-tight"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white">
            <Guitar className="h-5 w-5" />
          </span>
          <span>FirstFret</span>
        </Link>

        {/* Instrument Switcher */}
        <div
          role="group"
          aria-label="Select Instrument"
          className="grid grid-cols-2 gap-1 p-1 mb-6 rounded-xl bg-slate-100 dark:bg-surface-800"
        >
          {(["GUITAR", "UKULELE"] as InstrumentType[]).map((inst) => (
            <button
              key={inst}
              type="button"
              onClick={() => handleInstrumentSwitch(inst)}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${activeInstrument === inst
                ? "bg-brand-500 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              {inst === "GUITAR" ? "Guitar" : "Ukulele"}
            </button>
          ))}
        </div>

        <nav className="flex-1 overflow-y-auto min-h-0 pr-1 space-y-1">
          {[...NAV_ITEMS, ...EXTRA_NAV_ITEMS].map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            const pending = pendingHref === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => {
                  if (href !== pathname) setPendingHref(href);
                }}
                className={`flex items-center justify-between gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${active || pending
                  ? "bg-brand-500/15 text-brand-600 dark:text-brand-400"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-surface-800"
                  }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{label}</span>
                </span>
                {pending && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
              </Link>
            );
          })}
          <Link
            href="/settings"
            onClick={() => {
              if (pathname !== "/settings") setPendingHref("/settings");
            }}
            className={`flex items-center justify-between gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${pathname === "/settings" || pendingHref === "/settings"
              ? "bg-brand-500/15 text-brand-600 dark:text-brand-400"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-surface-800"
              }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Settings className="h-5 w-5 shrink-0" />
              <span>Settings</span>
            </span>
            {pendingHref === "/settings" && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
          </Link>
        </nav>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {handedness === "LEFT" && (
            <div className="px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-medium">
              Left-Handed Mode Active
            </div>
          )}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {userName || "Player"}
              </p>
              {userEmail && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {userEmail}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label="Toggle theme"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-surface-800"
            >
              {theme === "dark" ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-surface-800"
          >
            <LogOut className="h-4 w-4" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Phone & iPad Top Header (< xl) */}
      <header className="xl:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-surface-900/95 backdrop-blur relative">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-base sm:text-lg min-h-[44px] shrink-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white">
            <Guitar className="h-4 w-4" />
          </span>
          <span>FirstFret</span>
        </Link>

        {/* Tablet inline nav (md to xl) */}
        <nav className="hidden md:flex items-center gap-0.5">
          {[...NAV_ITEMS, EXTRA_NAV_ITEMS[0]].map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            const pending = pendingHref === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => {
                  if (href !== pathname) setPendingHref(href);
                }}
                className={`px-2.5 min-h-[44px] flex items-center gap-1 rounded-lg text-sm font-medium whitespace-nowrap ${active || pending
                  ? "bg-brand-500/15 text-brand-600 dark:text-brand-400"
                  : "text-slate-600 dark:text-slate-300"
                  }`}
              >
                <span>{label}</span>
                {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 shrink-0">
          <div className="flex rounded-lg bg-slate-100 dark:bg-surface-800 p-0.5">
            {(["GUITAR", "UKULELE"] as InstrumentType[]).map((inst) => (
              <button
                key={inst}
                type="button"
                onClick={() => handleInstrumentSwitch(inst)}
                className={`px-2.5 sm:px-3 min-h-[44px] min-w-[44px] rounded-md text-xs font-semibold ${activeInstrument === inst
                  ? "bg-brand-500 text-white"
                  : "text-slate-600 dark:text-slate-300"
                  }`}
              >
                {inst === "GUITAR" ? "Guitar" : "Uke"}
              </button>
            ))}
          </div>
          <Link
            href="/settings"
            aria-label="Settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-surface-800"
          >
            <Settings className="h-5 w-5" />
          </Link>
          <button
            type="button"
            data-testid="mobile-more-nav-btn"
            aria-label="More navigation"
            aria-expanded={moreNavOpen}
            onClick={() => setMoreNavOpen((open) => !open)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-surface-800"
          >
            {moreNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {moreNavOpen && (
          <nav
            data-testid="mobile-more-nav-menu"
            aria-label="More pages navigation"
            className="absolute top-full right-3 mt-1.5 w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-900 shadow-2xl p-2 space-y-1 z-40"
          >
            {EXTRA_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              const pending = pendingHref === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => {
                    setMoreNavOpen(false);
                    if (href !== pathname) setPendingHref(href);
                  }}
                  className={`flex items-center justify-between gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium ${active || pending
                    ? "bg-brand-500/15 text-brand-600 dark:text-brand-400"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-surface-800"
                    }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </span>
                  {pending && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
                </Link>
              );
            })}
            <div className="border-t border-slate-200 dark:border-slate-800 my-1" />
            <Link
              href="/settings"
              onClick={() => {
                setMoreNavOpen(false);
                if (pathname !== "/settings") setPendingHref("/settings");
              }}
              className="flex items-center justify-between gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-surface-800"
            >
              <span className="flex items-center gap-3">
                <Settings className="h-4 w-4 shrink-0" />
                <span>Settings</span>
              </span>
              {pendingHref === "/settings" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              )}
            </Link>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 xl:pl-64 pb-24 md:pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>

      {/* Global Precision Metronome Dock */}
      <MetronomeDock />

      {/* Phone Fixed Bottom Tab Bar (< md) */}
      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-surface-900/95 backdrop-blur safe-bottom"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          const pending = pendingHref === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={() => {
                if (href !== pathname) setPendingHref(href);
              }}
              className={`flex flex-col items-center justify-center min-h-[56px] gap-0.5 text-[11px] font-medium ${active || pending
                ? "text-brand-600 dark:text-brand-400"
                : "text-slate-500 dark:text-slate-400"
                }`}
            >
              <Icon className={`h-5 w-5 ${pending ? "animate-pulse" : ""}`} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
