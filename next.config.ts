import type { NextConfig } from "next";

const endpoint = process.env.STORAGE_ENDPOINT?.replace(/\/$/, "");
const bucket = process.env.STORAGE_PUBLIC_BUCKET;

export default {
  images: {
    // Drink photos live in the public storage bucket; <Image> resizes them and caches them on Vercel's CDN.
    remotePatterns: endpoint && bucket ? [new URL(`${endpoint}/${bucket}/**`)] : [],
    minimumCacheTTL: 31536000, // every upload gets a new key, so a cached photo never goes stale
  },
} satisfies NextConfig;
