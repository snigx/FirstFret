"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Eye, EyeOff, Lock, Volume2 } from "lucide-react";
import { getAudioContext } from "@/audio/context";
import { getMetronomeEngine } from "@/audio/metronome-engine";
import { useAppStore } from "@/store/useAppStore";

interface SettingsClientProps {
  initialHandedness: "RIGHT" | "LEFT";
  initialTheme: "dark" | "light";
  initialNoMicMode: boolean;
  initialDailyGoal: number;
  initialLatencyOffset: number;
  initialZenMode?: boolean;
}

export function SettingsClient({
  initialHandedness,
  initialTheme,
  initialNoMicMode,
  initialDailyGoal,
  initialLatencyOffset,
  initialZenMode = false,
}: SettingsClientProps) {
  const {
    setHandedness,
    setTheme,
    setNoMicMode,
    setAudioLatencyOffsetMs,
    setZenMode,
  } = useAppStore();
  const [handedness, setLocalHandedness] = useState(initialHandedness);
  const [theme, setLocalTheme] = useState(initialTheme);
  const [noMicMode, setLocalNoMic] = useState(initialNoMicMode);
  const [zenMode, setLocalZenMode] = useState(initialZenMode);
  const [dailyGoal, setDailyGoal] = useState(initialDailyGoal);
  const [latencyOffset, setLatencyOffset] = useState(initialLatencyOffset);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const [changePwOpen, setChangePwOpen] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [measuredLatencyMs, setMeasuredLatencyMs] = useState<number | null>(null);
  const [calibratingPingMs, setCalibratingPingMs] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
    try {
      const AudioCtx = window.AudioContext;
      if (!AudioCtx) return;
      const probe = new AudioCtx();
      const totalLatSec = (probe.baseLatency ?? 0) + (probe.outputLatency ?? 0);
      setMeasuredLatencyMs(Math.round(totalLatSec * 1000));
      void probe.close().catch(() => { });
    } catch {
      // Ignore if AudioContext blocked pre-gesture
    }
  }, []);

  async function runCalibrationBeep() {
    const ctx = await getAudioContext();
    const outLat = Math.round(((ctx.baseLatency ?? 0) + (ctx.outputLatency ?? 0)) * 1000);
    setMeasuredLatencyMs(outLat);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.09);
    setCalibratingPingMs(performance.now());
  }

  function handleCalibrationTap() {
    if (calibratingPingMs === null) return;
    const diff = Math.round(performance.now() - calibratingPingMs);
    const clamped = Math.max(-200, Math.min(200, diff - 150));
    setLatencyOffset(Math.round(clamped / 10) * 10);
    setCalibratingPingMs(null);
  }

  async function savePreferences(e: React.FormEvent) {
    e.preventDefault();
    if (savingPrefs) return;
    setSavingPrefs(true);
    setStatus(null);
    try {
      const res = await fetch("/api/me/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handedness,
          theme,
          noMicMode,
          dailyGoalMinutes: dailyGoal,
          audioLatencyOffsetMs: latencyOffset,
          zenMode,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setStatus({
          ok: false,
          text: err?.error ?? "Failed to save preferences.",
        });
        return;
      }
      setHandedness(handedness);
      setTheme(theme);
      setNoMicMode(noMicMode);
      setAudioLatencyOffsetMs(latencyOffset);
      setZenMode(zenMode);
      try {
        localStorage.setItem("ff_theme", theme);
      } catch {
        // Ignore storage errors
      }
      getMetronomeEngine().setConfig({ visualOffsetMs: latencyOffset });
      setStatus({ ok: true, text: "Preferences saved." });
    } catch {
      setStatus({ ok: false, text: "Network error while saving preferences." });
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (savingPw) return;
    setSavingPw(true);
    setPwMessage(null);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (res.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setShowCurrentPassword(false);
        setShowNewPassword(false);
        setChangePwOpen(false);
        setPwMessage({
          ok: true,
          text: "Password updated. Other sessions have been signed out.",
        });
      } else {
        setPwMessage({
          ok: false,
          text: data?.error || "Unable to update password.",
        });
      }
    } catch {
      setPwMessage({
        ok: false,
        text: "Network error while updating password.",
      });
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div
      data-testid="settings-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="max-w-2xl space-y-6"
    >
      <h1 className="text-2xl font-bold">Settings</h1>

      <form
        onSubmit={savePreferences}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-6 space-y-5"
      >
        <h2 className="text-lg font-semibold">Practice &amp; Display Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <fieldset className="space-y-1.5">
            <legend className="block text-sm font-medium mb-1.5">Playing Hand</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["RIGHT", "LEFT"] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={handedness === h}
                  onClick={() => setLocalHandedness(h)}
                  className={`min-h-[44px] rounded-xl border text-sm font-medium ${handedness === h
                    ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                    : "border-slate-300 dark:border-slate-700"
                    }`}
                >
                  {h === "RIGHT" ? "Right-Handed" : "Left-Handed"}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="block text-sm font-medium mb-1.5">Theme</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["dark", "light"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={theme === t}
                  onClick={() => setLocalTheme(t)}
                  className={`min-h-[44px] rounded-xl border text-sm font-medium capitalize ${theme === t
                    ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                    : "border-slate-300 dark:border-slate-700"
                    }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <label htmlFor="settings-no-mic-mode" className="flex items-center justify-between gap-4 min-h-[44px] cursor-pointer">
          <div>
            <div className="text-sm font-medium">No-Mic / Play-Along Mode</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Disable microphone scoring during songs &amp; drills (Tuner stays enabled).
            </div>
          </div>
          <input
            id="settings-no-mic-mode"
            name="noMicMode"
            type="checkbox"
            checked={noMicMode}
            onChange={(e) => setLocalNoMic(e.target.checked)}
            className="h-5 w-5 accent-brand-500"
          />
        </label>

        <label htmlFor="settings-zen-mode" className="flex items-center justify-between gap-4 min-h-[44px] cursor-pointer">
          <div>
            <div className="text-sm font-medium">Zen Mode (Calm Focus)</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Hide streak counters, Rest Shields, and badge celebration banners for distraction-free practice.
            </div>
          </div>
          <input
            id="settings-zen-mode"
            name="zenMode"
            type="checkbox"
            data-testid="settings-zen-mode-toggle"
            checked={zenMode}
            onChange={(e) => setLocalZenMode(e.target.checked)}
            className="h-5 w-5 accent-brand-500"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="dailyGoal" className="block text-sm font-medium">
              Daily Practice Goal ({dailyGoal} min)
            </label>
            <input
              id="dailyGoal"
              name="dailyGoalMinutes"
              type="range"
              min={10}
              max={60}
              step={5}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full min-h-[44px] accent-brand-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="latencyOffset" className="block text-sm font-medium">
              Audio Calibration Offset ({latencyOffset} ms)
            </label>
            <input
              id="latencyOffset"
              name="audioLatencyOffsetMs"
              type="range"
              min={-200}
              max={200}
              step={10}
              value={latencyOffset}
              onChange={(e) => setLatencyOffset(Number(e.target.value))}
              className="w-full min-h-[44px] accent-brand-500"
            />
          </div>
        </div>

        {/* Bluetooth & Output Latency Helper */}
        <div
          data-testid="bluetooth-calibration-box"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold">
                Bluetooth &amp; Audio Latency Calibration
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Detected output latency:{" "}
                {measuredLatencyMs !== null ? `${measuredLatencyMs} ms` : "Run test to detect"}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runCalibrationBeep()}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
              >
                <Volume2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                <span>Play Sync Beep</span>
              </button>
              <button
                type="button"
                disabled={calibratingPingMs === null}
                onClick={handleCalibrationTap}
                className="min-h-[44px] px-3.5 rounded-xl bg-brand-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Tap When Heard
              </button>
            </div>
          </div>

          {measuredLatencyMs !== null && measuredLatencyMs >= 80 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                High audio output latency detected (common on Bluetooth headphones). Wired headphones or USB audio interfaces provide the tightest rhythm &amp; mic timing.
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={savingPrefs}
            className="min-h-[44px] px-6 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-sm font-semibold text-white"
          >
            {savingPrefs ? "Saving..." : "Save Preferences"}
          </button>
          {status && (
            <span
              role={status.ok ? "status" : "alert"}
              className={`text-sm font-medium ${
                status.ok
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-red-700 dark:text-red-400"
              }`}
            >
              {status.text}
            </span>
          )}
        </div>
      </form>

      {!changePwOpen ? (
        <div
          data-testid="password-security-card"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Lock className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <span>Password &amp; Security</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update your account password anytime (minimum 8 characters with a letter and number).
            </p>
            {pwMessage && (
              <p
                role={pwMessage.ok ? "status" : "alert"}
                className={`text-sm font-medium pt-1 ${
                  pwMessage.ok
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {pwMessage.text}
              </p>
            )}
          </div>
          <button
            type="button"
            data-testid="open-change-password-btn"
            onClick={() => {
              setPwMessage(null);
              setChangePwOpen(true);
            }}
            className="min-h-[44px] min-w-[44px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 text-sm font-semibold shrink-0"
          >
            Change Password
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleChangePassword}
          data-testid="change-password-form"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Change Password</h2>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="currentPassword" className="block text-sm font-medium">
              Current Password
            </label>
            <div className="relative">
              <input
                id="currentPassword"
                name="currentPassword"
                type={showCurrentPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent pl-3.5 pr-12 text-sm"
              />
              <button
                type="button"
                aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                onClick={() => setShowCurrentPassword((v) => !v)}
                className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              >
                {showCurrentPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="newPassword" className="block text-sm font-medium">
              New Password
            </label>
            <div className="relative">
              <input
                id="newPassword"
                name="newPassword"
                type={showNewPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent pl-3.5 pr-12 text-sm"
              />
              <button
                type="button"
                aria-label={showNewPassword ? "Hide password" : "Show password"}
                onClick={() => setShowNewPassword((v) => !v)}
                className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingPw}
              className="min-h-[44px] px-6 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-sm font-semibold text-white"
            >
              {savingPw ? "Updating..." : "Update Password"}
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrentPassword("");
                setNewPassword("");
                setShowCurrentPassword(false);
                setShowNewPassword(false);
                setPwMessage(null);
                setChangePwOpen(false);
              }}
              className="min-h-[44px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 text-sm font-semibold"
            >
              Cancel
            </button>
            {pwMessage && (
              <span
                role={pwMessage.ok ? "status" : "alert"}
                className={`text-sm font-medium ${
                  pwMessage.ok
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {pwMessage.text}
              </span>
            )}
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Session</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sign out of FirstFret on this device.
          </p>
          {sessionError && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-400 pt-1">
              {sessionError}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={async () => {
            setSessionError(null);
            try {
              const res = await fetch("/api/auth/logout", { method: "POST" });
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              window.location.assign("/login");
            } catch {
              setSessionError("Unable to log out right now. Please try again.");
            }
          }}
          className="min-h-[44px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 text-sm font-semibold shrink-0"
        >
          Log out
        </button>
      </div>
    </div>
  );
}
