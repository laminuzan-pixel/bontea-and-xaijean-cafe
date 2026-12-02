import "server-only";
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Area, Storage } from ".";

const SIGNED_URL_SECONDS = 5 * 60;
// Neon Object Storage (S3-compatible). Our own names: Vercel reserves AWS_REGION / AWS_ACCESS_KEY_ID.
const endpoint = process.env.STORAGE_ENDPOINT?.replace(/\/$/, "");

const client = new S3Client({
  region: process.env.STORAGE_REGION,
  endpoint,
  forcePathStyle: true, // Neon has no bucket-subdomain URLs
  requestChecksumCalculation: "WHEN_REQUIRED", // otherwise the SDK adds a checksum to presigned PUTs that real uploads fail
  credentials: {
    accessKeyId: process.env.STORAGE_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY ?? "",
  },
});

const bucket = (area: Area) =>
  area === "public" ? process.env.STORAGE_PUBLIC_BUCKET! : process.env.STORAGE_PRIVATE_BUCKET!;

export const objectStorage: Storage = {
  presignUpload: (area, key, contentType, size) =>
    getSignedUrl(
      client,
      new PutObjectCommand({ Bucket: bucket(area), Key: key, ContentType: contentType, ContentLength: size }),
      // Signing content-length makes storage refuse a body of any other size.
      { expiresIn: SIGNED_URL_SECONDS, signableHeaders: size === undefined ? undefined : new Set(["content-length"]) },
    ),
  presignDownload: (key) =>
    getSignedUrl(client, new GetObjectCommand({ Bucket: bucket("private"), Key: key }), {
      expiresIn: SIGNED_URL_SECONDS,
    }),
  delete: async (area, key) => {
    await client.send(new DeleteObjectCommand({ Bucket: bucket(area), Key: key }));
  },
  deleteOlderThan: async (area, prefix, before) => {
    let deleted = 0;
    let token: string | undefined;
    do {
      const page = await client.send(new ListObjectsV2Command({ Bucket: bucket(area), Prefix: prefix, ContinuationToken: token }));
      for (const o of page.Contents ?? []) {
        if (o.Key && o.LastModified && o.LastModified < before) {
          await client.send(new DeleteObjectCommand({ Bucket: bucket(area), Key: o.Key }));
          deleted++;
        }
      }
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return deleted;
  },
  // A public_read bucket serves objects at <endpoint>/<bucket>/<key>.
  publicUrl: (key) => `${endpoint}/${bucket("public")}/${encodeURI(key)}`,
};
