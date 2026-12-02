// One-time: load the real menu (src/db/menuImport.ts) and upload each Drink's photo from assets/products.
// Safe to re-run: Drinks already there are kept, and only Drinks without a photo get one.
import { readFile } from "node:fs/promises";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Pool } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import sharp from "sharp";
import { schema, type Db } from "../src/db";
import { importMenu } from "../src/db/menuImport";
import { randomToken } from "../src/lib/hash";

const env = process.env;
for (const k of ["DATABASE_URL", "STORAGE_ENDPOINT", "STORAGE_REGION", "STORAGE_ACCESS_KEY_ID", "STORAGE_SECRET_ACCESS_KEY", "STORAGE_PUBLIC_BUCKET"]) {
  if (!env[k]) throw new Error(`Set ${k} (see .env.example).`);
}

// Same settings as src/storage/s3.ts, which can't be imported outside the server.
const s3 = new S3Client({
  region: env.STORAGE_REGION,
  endpoint: env.STORAGE_ENDPOINT!.replace(/\/$/, ""),
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  credentials: { accessKeyId: env.STORAGE_ACCESS_KEY_ID!, secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY! },
});

const pool = new Pool({ connectionString: env.DATABASE_URL });
const db = drizzle({ client: pool, schema }) as unknown as Db;

const drinks = await importMenu(db);
console.log(`Menu: ${drinks.length} Drinks in place.`);

const todo = drinks.filter((d) => !d.photoKey);
let done = 0;
async function upload(d: (typeof todo)[number]) {
  // 1024×1536 transparent PNGs (~2 MB) → 512×768 WebP keeping transparency (~40 KB); key format as in modules/menu.ts.
  const png = await readFile(`assets/products/${d.folder}/${d.file}.png`);
  const webp = await sharp(png).resize({ width: 512 }).webp({ quality: 82, alphaQuality: 90 }).toBuffer();
  const key = `drinks/${d.id}/${randomToken(9)}.webp`;
  await s3.send(new PutObjectCommand({ Bucket: env.STORAGE_PUBLIC_BUCKET, Key: key, Body: webp, ContentType: "image/webp" }));
  await db.update(schema.drink).set({ photoKey: key }).where(eq(schema.drink.id, d.id));
  console.log(`  ${++done}/${todo.length} ${d.name} (${Math.round(webp.length / 1024)} KB)`);
}
for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(upload));

console.log(todo.length ? `Photos: uploaded ${todo.length}.` : "Photos: all Drinks already have one.");
await pool.end();
