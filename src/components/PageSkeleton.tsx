import React from "react";

export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div
      data-testid="route-loading-skeleton"
      className="min-h-screen bg-slate-50 dark:bg-surface-950 text-slate-900 dark:text-slate-100 xl:pl-64"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-pulse">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="h-8 w-56 rounded-xl bg-slate-200 dark:bg-surface-800" />
            <div className="h-4 w-80 max-w-full rounded-lg bg-slate-200/80 dark:bg-surface-900" />
          </div>
          <div className="h-11 w-32 rounded-xl bg-slate-200 dark:bg-surface-800" />
        </div>

        <div className="h-32 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900/70" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: cards }, (_, idx) => (
            <div
              key={idx}
              className="h-36 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900/70"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
