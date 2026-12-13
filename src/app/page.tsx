import Link from "next/link";
import { Mic, Music, Sparkles, Sliders, CheckCircle2 } from "lucide-react";
import { GuestHeader } from "@/components/GuestHeader";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-surface-950 text-slate-100">
      <GuestHeader activePath="/" />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 space-y-16">
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-500/15 text-brand-400 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5" />
            100% Free Forever — Guitar &amp; Ukulele
          </span>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
            From your very first chord to playing like a pro.
          </h1>
          <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto">
            Built for beginners who refuse to quit—and structured all the way to
            advanced mastery. Get a precision Guitar &amp; Ukulele tuner, daily
            15-minute guided routines, 3-tier lessons, and interactive practice
            songs on your laptop, iPad, or phone.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/signup"
              className="w-full sm:w-auto min-h-[48px] px-5 flex items-center justify-center rounded-xl bg-brand-500 hover:bg-brand-600 text-sm sm:text-base font-semibold text-white whitespace-nowrap transition-colors"
            >
              Create Free Account
            </Link>
            <Link
              href="/tuner"
              className="w-full sm:w-auto min-h-[48px] px-5 flex items-center justify-center rounded-xl border border-slate-700 hover:bg-surface-800 text-sm sm:text-base font-medium text-slate-200 whitespace-nowrap transition-colors"
            >
              Try Free Tuner
            </Link>
            <Link
              href="/chords"
              className="w-full sm:w-auto min-h-[48px] px-5 flex items-center justify-center rounded-xl border border-slate-700 hover:bg-surface-800 text-sm sm:text-base font-medium text-slate-200 whitespace-nowrap transition-colors"
            >
              Explore Chords
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto min-h-[48px] px-5 flex items-center justify-center rounded-xl border border-slate-700 hover:bg-surface-800 text-sm sm:text-base font-medium text-slate-200 whitespace-nowrap transition-colors"
            >
              I already have an account
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Mic,
              title: "Precision Guitar & Ukulele Tuner",
              desc: "Auto, Manual ear-training, and Chromatic modes with High-G vs. Low-G octave safety warnings and clear peg-direction cues.",
            },
            {
              icon: Sliders,
              title: "Daily Practice Assistant",
              desc: "One-Minute Changes, Chord Perfect buzz-isolator drills, and personalized 15-minute routines that track real skill gains.",
            },
            {
              icon: Music,
              title: "3 Tiers & Play-Along Songs",
              desc: "Beginner, Intermediate, and Advanced paths with 25%–125% tempo control, A-B looping, and a 'Songs I Can Play' chord filter.",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-800 bg-surface-900 p-6 space-y-3"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500/15 text-brand-400">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-slate-800 bg-surface-900 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold">
              Built for real practice on any screen
            </h2>
            <ul className="space-y-1.5 text-sm text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Left-handed diagram mirroring &amp; Dark Mode default for evening practice
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Independent progress tracking for both Guitar and Ukulele
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Responsive across Laptop, iPad Music Stand Mode, and Phone
              </li>
            </ul>
          </div>
          <Link
            href="/signup"
            className="w-full md:w-auto min-h-[48px] px-7 flex items-center justify-center rounded-xl bg-brand-500 hover:bg-brand-600 font-semibold text-white shrink-0"
          >
            Start Learning Free
          </Link>
        </section>
      </main>
    </div>
  );
}
