"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

function isChunkLoadError(error: Error): boolean {
  const text = `${error.name} ${error.message}`.toLowerCase();
  return (
    text.includes("chunkloaderror") ||
    text.includes("loading chunk") ||
    text.includes("failed to fetch dynamically imported module")
  );
}

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isChunkLoadError(error)) {
      const storageKey = `firstfret-chunk-reload:${window.location.pathname}`;
      const alreadyReloaded = window.sessionStorage.getItem(storageKey);
      if (!alreadyReloaded) {
        window.sessionStorage.setItem(storageKey, String(Date.now()));
        window.location.reload();
        return;
      }
    }
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-950 text-slate-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-surface-900 p-6 sm:p-8 space-y-5 text-center">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
          <AlertTriangle className="h-6 w-6 text-amber-400" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-bold">Something hiccupped</h1>
          <p className="text-sm text-slate-400">
            FirstFret hit an unexpected rendering issue on this screen. Your saved progress is safe.
          </p>
          {error.message && (
            <p className="text-xs font-mono text-slate-500 break-words pt-1">
              {error.message}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Try Again</span>
          </button>

          <Link
            href="/dashboard"
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Home className="h-4 w-4" />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
