import { cache } from "react";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "ff_session";
const SESSION_DURATION_DAYS = 30;
const BCRYPT_ROUNDS = 10;
// Pre-computed dummy hash for constant-time login failure when user does not exist
export const DUMMY_PASSWORD_HASH =
  "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

// Pure helpers (unit-testable without Next.js runtime)
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export const MAX_PASSWORD_LENGTH = 128;

export function validatePasswordStrength(password: string): {
  valid: boolean;
  error?: string;
} {
  if (password.length < 8) {
    return { valid: false, error: "Password must be at least 8 characters long." };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters long.`,
    };
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      error: "Password must include at least one letter and one number.",
    };
  }
  return { valid: true };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Lightweight in-memory login rate limiter (10 failed attempts per 15 mins per key)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_RATE_LIMIT_ENTRIES = 2000;

export function pruneExpiredLoginAttempts(now = Date.now()): number {
  let pruned = 0;
  for (const [k, entry] of loginAttempts) {
    if (now > entry.resetAt) {
      loginAttempts.delete(k);
      pruned++;
    }
  }
  return pruned;
}

export function getLoginAttemptEntryCount(): number {
  return loginAttempts.size;
}

export function clearAllLoginAttemptsForTest(): void {
  loginAttempts.clear();
}

export function checkLoginRateLimit(key: string, now = Date.now()): boolean {
  const entry = loginAttempts.get(key);
  if (entry && now > entry.resetAt) {
    loginAttempts.delete(key);
  }
  if (loginAttempts.size > MAX_RATE_LIMIT_ENTRIES) {
    pruneExpiredLoginAttempts(now);
  }
  const current = loginAttempts.get(key);
  if (!current) {
    return true;
  }
  return current.count < MAX_LOGIN_ATTEMPTS;
}

export function recordFailedLogin(key: string, now = Date.now()): void {
  if (loginAttempts.size >= MAX_RATE_LIMIT_ENTRIES) {
    pruneExpiredLoginAttempts(now);
  }
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearFailedLogins(key: string): void {
  loginAttempts.delete(key);
}

export function isHttpsRequest(
  forwardedProto: string | null | undefined,
  appUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL
): boolean {
  const primaryProto = forwardedProto
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  return (
    primaryProto === "https" ||
    (appUrl?.startsWith("https://") ?? false)
  );
}

// Session lifecycle helpers
export async function createSession(userId: string): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
  );

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
  });

  const headerStore = await headers();
  const forwardedProto = headerStore.get("x-forwarded-proto");
  const isHttps = isHttpsRequest(forwardedProto);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && isHttps,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return rawToken;
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export const getSessionAccount = cache(async () => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
          settings: true,
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  return session.user;
});

/**
 * Lean session loader including settings + instrumentProfiles WITHOUT knownChords/skillMasteries
 * so routes like Tuner, Learn, Fretboard, and Ear Training avoid heavy 4-table joins.
 */
export const getSessionWithProfiles = cache(async () => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
          settings: true,
          instrumentProfiles: true,
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  return session.user;
});

export const getCurrentSessionUser = cache(async () => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
          settings: true,
          instrumentProfiles: {
            include: {
              knownChords: true,
              skillMasteries: true,
            },
          },
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  return session.user;
});
