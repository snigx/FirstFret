import { redirect } from "next/navigation";
import { getSessionAccount } from "@/lib/auth";
import { OnboardingClient } from "@/components/OnboardingClient";

export default async function OnboardingPage() {
  const user = await getSessionAccount();
  if (!user) {
    redirect("/login");
  }
  if (user.settings?.onboardingCompleted) {
    redirect("/dashboard");
  }

  return <OnboardingClient />;
}
