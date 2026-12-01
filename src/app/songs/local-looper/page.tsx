import { redirect } from "next/navigation";
import { getCurrentSessionUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { LocalLooperClient } from "@/components/LocalLooperClient";

export default async function LocalLooperPage() {
  const user = await getCurrentSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      initialSettings={{
        activeInstrument: user.settings.activeInstrument,
        handedness: user.settings.handedness,
        theme: user.settings.theme === "light" ? "light" : "dark",
        noMicMode: user.settings.noMicMode,
        audioLatencyOffsetMs: user.settings.audioLatencyOffsetMs,
        zenMode: user.settings.zenMode,
      }}
    >
      <LocalLooperClient />
    </AppShell>
  );
}
