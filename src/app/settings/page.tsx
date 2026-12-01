import { redirect } from "next/navigation";
import { getSessionAccount } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { SettingsClient } from "@/components/SettingsClient";

export default async function SettingsPage() {
  const user = await getSessionAccount();
  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
        initialSettings={{
          activeInstrument: user.settings?.activeInstrument ?? "GUITAR",
          handedness: user.settings?.handedness ?? "RIGHT",
          theme: user.settings?.theme === "light" ? "light" : "dark",
          noMicMode: user.settings?.noMicMode ?? false,
          audioLatencyOffsetMs: user.settings?.audioLatencyOffsetMs ?? 0,
          zenMode: user.settings?.zenMode ?? false,
        }}
    >
      <SettingsClient
        initialHandedness={user.settings?.handedness ?? "RIGHT"}
        initialTheme={user.settings?.theme === "light" ? "light" : "dark"}
        initialNoMicMode={user.settings?.noMicMode ?? false}
        initialDailyGoal={user.settings?.dailyGoalMinutes ?? 15}
        initialLatencyOffset={user.settings?.audioLatencyOffsetMs ?? 0}
        initialZenMode={user.settings?.zenMode ?? false}
      />
    </AppShell>
  );
}
