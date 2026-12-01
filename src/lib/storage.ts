import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type MediaBucket = "images" | "audio-samples" | "lesson-videos" | "journal";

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

/**
 * Resolves a public CDN URL for images, audio samples, or lesson videos.
 * Supports seamless scale-out to Cloudflare R2 via NEXT_PUBLIC_MEDIA_CDN_URL
 * without modifying any UI components.
 */
export function getPublicMediaUrl(bucket: MediaBucket, mediaPath: string): string {
  const cleanPath = mediaPath.replace(/^\/+/, "");
  const cdnOverride = process.env.NEXT_PUBLIC_MEDIA_CDN_URL?.replace(/\/+$/, "");
  if (cdnOverride) {
    return `${cdnOverride}/${bucket}/${cleanPath}`;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  if (supabaseUrl) {
    return `${supabaseUrl}/storage/v1/object/public/${bucket}/${cleanPath}`;
  }

  // Local fallback during offline/dev before Supabase buckets are configured
  return `/${bucket}/${cleanPath}`;
}

/**
 * Uploads an immutable media asset (image, audio sample, or lesson video)
 * to Supabase Storage with 1-year CDN caching headers.
 */
export async function uploadMediaAsset(params: {
  bucket: MediaBucket;
  path: string;
  body: Buffer | Uint8Array | Blob;
  contentType: string;
}): Promise<{ publicUrl: string } | { error: string }> {
  const client = getSupabaseAdmin();
  if (!client) {
    return {
      error:
        "Supabase Storage is not configured (missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY).",
    };
  }

  const cleanPath = params.path.replace(/^\/+/, "");
  const { error } = await client.storage
    .from(params.bucket)
    .upload(cleanPath, params.body, {
      contentType: params.contentType,
      cacheControl: "31536000",
      upsert: true,
    });

  if (error) {
    return { error: error.message };
  }

  return { publicUrl: getPublicMediaUrl(params.bucket, cleanPath) };
}
