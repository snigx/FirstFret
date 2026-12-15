import Link from "next/link";
import { Guitar } from "lucide-react";

interface GuestHeaderProps {
  activePath?: "/" | "/tuner" | "/chords" | "/fretboard";
}

export function GuestHeader({ activePath }: GuestHeaderProps) {
  const navLinkClass = (path: string) =>
    `min-h-[44px] px-2.5 sm:px-3.5 flex items-center rounded-xl text-xs sm:text-sm font-medium transition-colors ${
      activePath === path
        ? "bg-brand-500/15 text-brand-700 dark:text-brand-400"
        : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
    }`;

  return (
    <header className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800/80">
      <Link
        href="/"
        className="min-h-[44px] flex items-center gap-2 text-lg sm:text-xl font-bold"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shrink-0">
          <Guitar className="h-5 w-5" />
        </span>
        <span>FirstFret</span>
      </Link>

      <nav
        aria-label="Guest Navigation"
        className="flex flex-wrap items-center gap-1 sm:gap-2"
      >
        <Link href="/tuner" className={navLinkClass("/tuner")}>
          Tuner
        </Link>
        <Link href="/chords" className={navLinkClass("/chords")}>
          Chords
        </Link>
        <Link
          href="/login"
          className="min-h-[44px] px-2.5 sm:px-3.5 flex items-center rounded-xl text-xs sm:text-sm font-medium text-slate-300 hover:text-white"
        >
          Log in
        </Link>
        <Link
          href="/signup"
          className="min-h-[44px] px-3.5 sm:px-4 flex items-center rounded-xl bg-brand-500 hover:bg-brand-600 text-xs sm:text-sm font-semibold text-white transition-colors"
        >
          Start Free
        </Link>
      </nav>
    </header>
  );
}
