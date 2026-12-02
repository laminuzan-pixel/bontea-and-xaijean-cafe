// Lets browsers on our site upload straight to both buckets with presigned PUT links (Admin photos and QR codes to the
// public bucket, Customer Payment proofs to the private one). Neon sets CORS through the S3 API only, so run once after
// creating the buckets, and again when the domain changes:  npm run storage:cors -- https://extra-origin.example.com
import { PutBucketCorsCommand, S3Client } from "@aws-sdk/client-s3";

const env = process.env;
const origins = [env.SITE_URL, ...process.argv.slice(2)].filter(Boolean).map((u) => new URL(u!).origin);
const buckets = [env.STORAGE_PUBLIC_BUCKET, env.STORAGE_PRIVATE_BUCKET];
if (!origins.length || buckets.some((b) => !b) || !env.STORAGE_ENDPOINT) {
  console.error("storage:cors needs SITE_URL (or origins as arguments), STORAGE_ENDPOINT and both STORAGE_*_BUCKET names.");
  process.exit(1);
}

const client = new S3Client({
  region: env.STORAGE_REGION,
  endpoint: env.STORAGE_ENDPOINT,
  forcePathStyle: true,
  credentials: { accessKeyId: env.STORAGE_ACCESS_KEY_ID ?? "", secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY ?? "" },
});

for (const bucket of buckets) {
  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: {
        CORSRules: [{ AllowedOrigins: origins, AllowedMethods: ["PUT"], AllowedHeaders: ["content-type"], MaxAgeSeconds: 3600 }],
      },
    }),
  );
  console.log(`CORS set on ${bucket} for ${origins.join(", ")}`);
}
