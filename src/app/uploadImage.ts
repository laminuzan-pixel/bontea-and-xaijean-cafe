// Client-side: the browser PUTs the file straight to object storage with a presigned URL, so it never passes through our server.
// Size is checked here for a quick message; Payment proof uploads also sign Content-Length on the server.
// shortcut: Owner photo/QR uploads aren't size-signed (Owner-only), sign them too if that ever matters.
const MAX_BYTES = 5 * 1024 * 1024;

/** Uploads an image and returns its storage key. Throws on any failure. */
export async function uploadImage(
  file: File,
  presign: (contentType: string) => Promise<{ url: string; key: string }>,
): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("File too large");
  const { url, key } = await presign(file.type);
  const res = await fetch(url, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
  return key;
}
