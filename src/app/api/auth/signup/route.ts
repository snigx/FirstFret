import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  hashPassword,
  isValidEmail,
  normalizeEmail,
  validatePasswordStrength,
} from "@/lib/auth";

const signupSchema = z.object({
  name: z.string().trim().max(60).optional(),
  email: z.string().min(1).max(254),
  password: z.string().min(1).max(1000),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide a valid email and password." },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(parsed.data.password);
    if (!strength.valid) {
      return NextResponse.json({ error: strength.error }, { status: 400 });
    }

    const passwordHash = await hashPassword(parsed.data.password);

    let user;
    try {
      user = await prisma.user.create({
        data: {
          email,
          name: parsed.data.name || null,
          passwordHash,
          settings: {
            create: {
              activeInstrument: "GUITAR",
              handedness: "RIGHT",
              theme: "dark",
              dailyGoalMinutes: 15,
              onboardingCompleted: false,
            },
          },
          instrumentProfiles: {
            create: [
              {
                instrument: "GUITAR",
                level: "BEGINNER",
                activeTuningId: "guitar-standard",
                guitarStyle: "acoustic",
              },
              {
                instrument: "UKULELE",
                level: "BEGINNER",
                activeTuningId: "uke-standard",
                ukuleleType: "HIGH_G",
              },
            ],
          },
        },
        select: {
          id: true,
          email: true,
          name: true,
          settings: true,
          instrumentProfiles: true,
        },
      });
    } catch (createErr: unknown) {
      if (
        typeof createErr === "object" &&
        createErr !== null &&
        "code" in createErr &&
        (createErr as { code?: string }).code === "P2002"
      ) {
        const target = (
          createErr as { meta?: { target?: string | string[] } }
        ).meta?.target;
        const isEmailTarget =
          target === undefined ||
          (Array.isArray(target)
            ? target.includes("email")
            : String(target).includes("email"));
        if (isEmailTarget) {
          return NextResponse.json(
            { error: "An account with this email already exists. Try logging in instead." },
            { status: 409 }
          );
        }
      }
      throw createErr;
    }

    await createSession(user.id);

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Unable to create account right now. Please try again." },
      { status: 500 }
    );
  }
}
