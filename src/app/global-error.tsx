"use client";

import React, { useEffect } from "react";

function isChunkLoadError(error: Error): boolean {
  const text = `${error.name} ${error.message}`.toLowerCase();
  return (
    text.includes("chunkloaderror") ||
    text.includes("loading chunk") ||
    text.includes("failed to fetch dynamically imported module")
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isChunkLoadError(error)) {
      const storageKey = `firstfret-global-chunk-reload:${window.location.pathname}`;
      const alreadyReloaded = window.sessionStorage.getItem(storageKey);
      if (!alreadyReloaded) {
        window.sessionStorage.setItem(storageKey, String(Date.now()));
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090b10] text-slate-100 flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#11151f] p-6 sm:p-8 space-y-5 text-center">
          <h1 className="text-xl font-bold text-white">
            FirstFret encountered an unexpected error
          </h1>
          <p className="text-sm text-slate-400">
            Reloading or trying again will restore the latest app session without losing your progress.
          </p>
          {error.message && (
            <p className="text-xs font-mono text-slate-500 break-words">
              {error.message}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-[44px] px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold"
            >
              Try Again
            </button>
            <a
              href="/dashboard"
              className="min-h-[44px] px-5 rounded-xl border border-slate-700 text-slate-200 text-sm font-semibold flex items-center justify-center"
            >
              Return to Dashboard
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
