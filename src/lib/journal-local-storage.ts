import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { MediaBucket } from "./storage";

let cachedAdminClient: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient | null {
  if (cachedAdminClient) return cachedAdminClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  cachedAdminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedAdminClient;
}

export function hasSupabaseAdminStorage(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

function getLocalSigningSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.DIRECT_URL ||
    process.env.DATABASE_URL ||
    "firstfret-local-journal-dev-secret"
  );
}

export function createLocalUploadToken(
  userId: string,
  storagePath: string,
  expiresAtMs = Date.now() + 10 * 60 * 1000
): string {
  const payload = `${userId}:${storagePath}:${expiresAtMs}`;
  const sig = crypto
    .createHmac("sha256", getLocalSigningSecret())
    .update(payload)
    .digest("hex");
  return `${expiresAtMs}.${sig}`;
}

export function verifyLocalUploadToken(
  userId: string,
  storagePath: string,
  token: string,
  nowMs = Date.now()
): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expiresAtMs = Number(parts[0]);
  if (!Number.isFinite(expiresAtMs) || nowMs > expiresAtMs) return false;
  const expected = createLocalUploadToken(userId, storagePath, expiresAtMs);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function resolveLocalJournalFilePath(storagePath: string): string | null {
  const cleaned = storagePath.replace(/^\/+/, "");
  if (!cleaned.startsWith("journal/") || cleaned.includes("..")) {
    return null;
  }
  const baseDir = path.resolve(process.cwd(), ".data");
  const fullPath = path.resolve(baseDir, cleaned);
  if (!fullPath.startsWith(baseDir + path.sep)) {
    return null;
  }
  return fullPath;
}

export async function writeLocalJournalFile(
  storagePath: string,
  buffer: Buffer
): Promise<boolean> {
  const fullPath = resolveLocalJournalFilePath(storagePath);
  if (!fullPath) return false;
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return true;
}

export async function readLocalJournalFile(
  storagePath: string
): Promise<Buffer | null> {
  const fullPath = resolveLocalJournalFilePath(storagePath);
  if (!fullPath) return null;
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function getStoredJournalFileByteSize(
  storagePath: string
): Promise<number | null> {
  const fullPath = resolveLocalJournalFilePath(storagePath);
  if (!fullPath) return null;
  try {
    const stats = await fs.stat(fullPath);
    return stats.isFile() ? stats.size : null;
  } catch {
    return null;
  }
}

export async function createSignedJournalUpload(params: {
  userId: string;
  storagePath: string;
}): Promise<{
  mode: "supabase-signed" | "local-signed";
  bucket: MediaBucket;
  path: string;
  signedUrl: string;
  token: string;
}> {
  const cleanPath = params.storagePath.replace(/^\/+/, "");
  const client = getSupabaseAdmin();
  if (client) {
    const { data, error } = await client.storage
      .from("journal")
      .createSignedUploadUrl(cleanPath);
    if (!error && data?.signedUrl && data?.token) {
      return {
        mode: "supabase-signed",
        bucket: "journal",
        path: cleanPath,
        signedUrl: data.signedUrl,
        token: data.token,
      };
    }
  }

  const token = createLocalUploadToken(params.userId, cleanPath);
  return {
    mode: "local-signed",
    bucket: "journal",
    path: cleanPath,
    signedUrl: `/api/journal/local-upload?path=${encodeURIComponent(cleanPath)}`,
    token,
  };
}

export async function getVerifiedJournalObjectByteSize(
  storagePath: string
): Promise<number | null> {
  const cleanPath = storagePath.replace(/^\/+/, "");
  const client = getSupabaseAdmin();
  if (client) {
    const slashIdx = cleanPath.lastIndexOf("/");
    const folder = slashIdx > 0 ? cleanPath.slice(0, slashIdx) : "";
    const fileName = slashIdx >= 0 ? cleanPath.slice(slashIdx + 1) : cleanPath;
    if (fileName) {
      const { data, error } = await client.storage
        .from("journal")
        .list(folder, { limit: 10, search: fileName });
      if (!error && Array.isArray(data)) {
        const match = data.find((item) => item.name === fileName);
        const size = (match?.metadata as { size?: unknown } | null)?.size;
        if (typeof size === "number" && Number.isFinite(size)) {
          return size;
        }
      }
    }
  }
  return getStoredJournalFileByteSize(cleanPath);
}

export async function getJournalSignedPlaybackUrls(
  entries: Array<{ id: string; storagePath: string }>
): Promise<Map<string, string>> {
  const urlMap = new Map<string, string>();
  if (entries.length === 0) return urlMap;

  const client = getSupabaseAdmin();
  if (client) {
    const cleanPaths = entries.map((e) => e.storagePath.replace(/^\/+/, ""));
    const { data, error } = await client.storage
      .from("journal")
      .createSignedUrls(cleanPaths, 3600);
    if (!error && Array.isArray(data)) {
      entries.forEach((entry, idx) => {
        const signed = data[idx]?.signedUrl;
        urlMap.set(entry.id, signed || `/api/journal/file/${entry.id}`);
      });
      return urlMap;
    }
  }

  for (const entry of entries) {
    urlMap.set(entry.id, `/api/journal/file/${entry.id}`);
  }
  return urlMap;
}

export async function getJournalSignedPlaybackUrl(
  storagePath: string,
  entryId: string
): Promise<string> {
  const cleanPath = storagePath.replace(/^\/+/, "");
  const client = getSupabaseAdmin();
  if (client) {
    const { data } = await client.storage
      .from("journal")
      .createSignedUrl(cleanPath, 3600);
    if (data?.signedUrl) {
      return data.signedUrl;
    }
  }
  return `/api/journal/file/${entryId}`;
}

export async function deleteJournalStoredObject(storagePath: string): Promise<void> {
  const cleanPath = storagePath.replace(/^\/+/, "");
  const client = getSupabaseAdmin();
  if (client) {
    await client.storage.from("journal").remove([cleanPath]).catch(() => {});
  }
  const localPath = resolveLocalJournalFilePath(cleanPath);
  if (localPath) {
    await fs.unlink(localPath).catch(() => {});
  }
}
