import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  getSessionAccount,
  hashPassword,
  hashSessionToken,
  MAX_PASSWORD_LENGTH,
  SESSION_COOKIE_NAME,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/auth";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  newPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export async function POST(request: NextRequest) {
  const sessionUser = await getSessionAccount();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide both current and new passwords." },
      { status: 400 }
    );
  }

  const strength = validatePasswordStrength(parsed.data.newPassword);
  if (!strength.valid) {
    return NextResponse.json({ error: strength.error }, { status: 400 });
  }

  const fullUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
  });
  if (!fullUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const validCurrent = await verifyPassword(
    parsed.data.currentPassword,
    fullUser.passwordHash
  );
  if (!validCurrent) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  const cookieStore = await cookies();
  const currentRawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const currentTokenHash = currentRawToken ? hashSessionToken(currentRawToken) : null;

  await prisma.$transaction([
    prisma.user.update({
      where: { id: sessionUser.id },
      data: { passwordHash: newHash },
    }),
    prisma.session.deleteMany({
      where: {
        userId: sessionUser.id,
        ...(currentTokenHash ? { NOT: { tokenHash: currentTokenHash } } : {}),
      },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
