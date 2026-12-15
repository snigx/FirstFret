import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";

const settingsPatchSchema = z.object({
  activeInstrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  handedness: z.enum(["RIGHT", "LEFT"]).optional(),
  theme: z.enum(["dark", "light"]).optional(),
  noMicMode: z.boolean().optional(),
  audioLatencyOffsetMs: z.number().int().min(-200).max(200).optional(),
  dailyGoalMinutes: z.number().int().min(5).max(120).optional(),
  onboardingCompleted: z.boolean().optional(),
  zenMode: z.boolean().optional(),
  week1GuideDismissed: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = settingsPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const settings = user.settings
      ? await prisma.userSettings.update({
          where: { userId: user.id },
          data: parsed.data,
        })
      : await prisma.userSettings.upsert({
          where: { userId: user.id },
          update: parsed.data,
          create: {
            userId: user.id,
            ...parsed.data,
          },
        });

    revalidatePath("/dashboard");

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Settings patch error:", error);
    return NextResponse.json(
      { error: "Unable to save settings right now." },
      { status: 500 }
    );
  }
}
