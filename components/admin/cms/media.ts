import { getSupabase } from '@/lib/supabase';

export const MEDIA_BUCKET = 'cms-media';
export const MEDIA_MAX_BYTES = 10 * 1024 * 1024;
/** Must match the cms_media table check and the bucket's allowed types. SVG is deliberately not allowed (it can carry scripts). */
export const MEDIA_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'application/pdf': 'pdf',
};

export type MediaItem = {
  id: string; path: string; filename: string; mime_type: string; size_bytes: number;
  width: number | null; height: number | null; alt_text: string | null; description: string | null; created_at: string;
};

export const mediaUrl = (path: string) => getSupabase().storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
export const isImage = (m: Pick<MediaItem, 'mime_type'>) => m.mime_type.startsWith('image/');
export const fmtBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
