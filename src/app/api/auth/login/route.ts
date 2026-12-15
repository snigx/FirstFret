import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  createSession,
  DUMMY_PASSWORD_HASH,
  MAX_PASSWORD_LENGTH,
  normalizeEmail,
  recordFailedLogin,
  verifyPassword,
} from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().min(1).max(254),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    const rateKey = `${ip}:${email}`;

    if (!checkLoginRateLimit(rateKey)) {
      return NextResponse.json(
        { error: "Too many failed login attempts. Please wait 15 minutes and try again." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        settings: {
          select: {
            onboardingCompleted: true,
            activeInstrument: true,
            theme: true,
          },
        },
      },
    });

    if (!user) {
      await verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH);
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const passwordMatches = await verifyPassword(
      parsed.data.password,
      user.passwordHash
    );
    if (!passwordMatches) {
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    clearFailedLogins(rateKey);
    await createSession(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        settings: user.settings,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Unable to log in right now. Please try again." },
      { status: 500 }
    );
  }
}
