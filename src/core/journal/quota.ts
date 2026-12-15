export const JOURNAL_MAX_CLIPS = 20;
export const JOURNAL_MAX_BYTES = 10 * 1024 * 1024; // 10 MB per user free-tier cap
export const JOURNAL_MAX_DURATION_SEC = 30;

export type JournalMediaType = "AUDIO" | "VIDEO";
export type JournalMilestoneTag =
  | "DAY_1"
  | "DAY_7"
  | "DAY_30"
  | "DAY_90"
  | "CUSTOM";

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/ogg",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/mpeg",
]);

const ALLOWED_VIDEO_MIMES = new Set(["video/webm", "video/mp4"]);

export function getBaseMimeType(mimeType: string): string {
  return mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function isAllowedJournalMimeType(
  mimeType: string,
  mediaType?: JournalMediaType
): boolean {
  const base = getBaseMimeType(mimeType);
  if (!base) return false;
  if (mediaType === "AUDIO") return ALLOWED_AUDIO_MIMES.has(base);
  if (mediaType === "VIDEO") return ALLOWED_VIDEO_MIMES.has(base);
  return ALLOWED_AUDIO_MIMES.has(base) || ALLOWED_VIDEO_MIMES.has(base);
}

export function sanitizeJournalPlaybackMime(
  mimeType: string,
  mediaType?: string
): string {
  const base = getBaseMimeType(mimeType);
  if (ALLOWED_AUDIO_MIMES.has(base) || ALLOWED_VIDEO_MIMES.has(base)) {
    return base;
  }
  return mediaType === "VIDEO" ? "video/webm" : "audio/webm";
}

export function isValidJournalStoragePath(
  userId: string,
  storagePath: string
): boolean {
  if (!userId || storagePath.includes("..")) return false;
  const escapedId = userId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `^journal/${escapedId}/\\d{10,16}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(webm|m4a|mp4|wav)$`
  );
  return pattern.test(storagePath);
}

export interface JournalQuotaResult {
  allowed: boolean;
  reason?: string;
  remainingClips: number;
  remainingBytes: number;
}

export function checkJournalQuota(
  existingCount: number,
  existingBytes: number,
  incomingBytes: number
): JournalQuotaResult {
  const safeCount = Math.max(0, existingCount);
  const safeExistingBytes = Math.max(0, existingBytes);
  const safeIncomingBytes = Math.max(0, incomingBytes);

  if (safeCount >= JOURNAL_MAX_CLIPS) {
    return {
      allowed: false,
      reason: `Free Practice Journal limit reached (max ${JOURNAL_MAX_CLIPS} clips). Delete an older clip to record a new take.`,
      remainingClips: 0,
      remainingBytes: Math.max(0, JOURNAL_MAX_BYTES - safeExistingBytes),
    };
  }

  if (safeExistingBytes + safeIncomingBytes > JOURNAL_MAX_BYTES) {
    return {
      allowed: false,
      reason: `Recording exceeds your 10 MB free-tier journal storage cap (${Math.round(
        safeExistingBytes / 1024
      )} KB used).`,
      remainingClips: Math.max(0, JOURNAL_MAX_CLIPS - safeCount),
      remainingBytes: Math.max(0, JOURNAL_MAX_BYTES - safeExistingBytes),
    };
  }

  return {
    allowed: true,
    remainingClips: JOURNAL_MAX_CLIPS - safeCount - 1,
    remainingBytes: JOURNAL_MAX_BYTES - safeExistingBytes - safeIncomingBytes,
  };
}

export function selectJournalRecorderMimeType(
  isTypeSupported: (mime: string) => boolean,
  mediaType: JournalMediaType
): string {
  const candidates =
    mediaType === "AUDIO"
      ? [
          "audio/webm;codecs=opus",
          "audio/webm",
          "audio/mp4;codecs=mp4a.40.2",
          "audio/mp4",
        ]
      : [
          "video/webm;codecs=vp9,opus",
          "video/webm",
          "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
          "video/mp4",
        ];

  for (const mime of candidates) {
    if (isTypeSupported(mime)) {
      return mime;
    }
  }
  return mediaType === "AUDIO" ? "audio/webm" : "video/webm";
}

export function getNextMilestoneSuggestion(
  accountCreatedAt: Date,
  existingTags: string[],
  now = new Date()
): JournalMilestoneTag {
  const days = Math.max(
    1,
    Math.floor((now.getTime() - accountCreatedAt.getTime()) / 86_400_000) + 1
  );
  const tagSet = new Set(existingTags);
  if (!tagSet.has("DAY_1")) return "DAY_1";
  if (days >= 7 && !tagSet.has("DAY_7")) return "DAY_7";
  if (days >= 30 && !tagSet.has("DAY_30")) return "DAY_30";
  if (days >= 90 && !tagSet.has("DAY_90")) return "DAY_90";
  return "CUSTOM";
}
