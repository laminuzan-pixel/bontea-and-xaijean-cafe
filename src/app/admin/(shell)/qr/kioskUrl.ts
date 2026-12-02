/** The Kiosk's public address for the printed QR code: SITE_URL when set and valid, else the address the Admin is on. */
export function kioskUrl(siteUrl: string | undefined, host: string | null, proto: string | null): string | null {
  if (siteUrl && URL.canParse(siteUrl)) return new URL("/", siteUrl).toString();
  return host ? `${proto ?? "https"}://${host}/` : null;
}

/** Phones can't reach these, so a code pointing at one is useless on a table. */
export const isLocal = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.)/.test(url);
