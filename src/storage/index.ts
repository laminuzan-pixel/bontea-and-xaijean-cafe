/**
 * Two areas: `public` holds menu images (Drink photos, payment QR codes) served from a public URL;
 * `private` holds Payment proofs, reachable only through short-lived signed URLs.
 */
export type Area = "public" | "private";

/** Image types accepted for uploads, with the file extension used in their keys. */
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export interface Storage {
  /** Short-lived URL the browser PUTs the file to; with `size`, only a body of exactly that many bytes is accepted. */
  presignUpload(area: Area, key: string, contentType: string, size?: number): Promise<string>;
  /** Short-lived URL to view a private object (Staff/Owner only — caller checks). */
  presignDownload(key: string): Promise<string>;
  delete(area: Area, key: string): Promise<void>;
  /** Deletes objects under `prefix` last written before `before`; returns how many. */
  deleteOlderThan(area: Area, prefix: string, before: Date): Promise<number>;
  publicUrl(key: string): string;
}
