import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";

/**
 * Cached curriculum lesson catalog (revalidated hourly across remote Supabase RTTs).
 */
export const getCachedAllLessons = unstable_cache(
  async () =>
    prisma.lesson.findMany({
      orderBy: [{ level: "asc" }, { moduleNumber: "asc" }, { lessonOrder: "asc" }],
    }),
  ["firstfret-all-lessons-v1"],
  { revalidate: 3600, tags: ["lessons"] }
);

export async function getCachedLessonById(lessonId: string) {
  const all = await getCachedAllLessons();
  const hit = all.find((l) => l.id === lessonId);
  if (hit) return hit;
  return prisma.lesson.findUnique({ where: { id: lessonId } });
}

/**
 * Cached public songs catalog. Private custom songs are merged per-user at request time.
 */
export const getCachedPublicSongs = unstable_cache(
  async () =>
    prisma.song.findMany({
      where: { isPublic: true },
      orderBy: [{ level: "asc" }, { title: "asc" }],
    }),
  ["firstfret-public-songs-v1"],
  { revalidate: 3600, tags: ["songs"] }
);

export const getCachedPublicSongSummaries = unstable_cache(
  async () =>
    prisma.song.findMany({
      where: { isPublic: true },
      orderBy: [{ level: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        artist: true,
        instrument: true,
        ukuleleType: true,
        level: true,
        bpm: true,
        timeSignature: true,
        tuningId: true,
        capo: true,
        strummingPattern: true,
        requiredChords: true,
        isPublic: true,
      },
    }),
  ["firstfret-public-song-summaries-v1"],
  { revalidate: 3600, tags: ["songs"] }
);

export async function getCachedPublicSongById(songId: string) {
  const publicSongs = await getCachedPublicSongs();
  return publicSongs.find((s) => s.id === songId) ?? null;
}
