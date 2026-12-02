// Applies pending migrations (drizzle/) to DATABASE_URL over Neon's WebSocket driver (the one the app uses).
// Vercel runs it before every build (`vercel-build`), so each deploy's database matches its code. Migrations here are
// additive, so the previous deploy keeps working while the new one builds.
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

// The direct (unpooled) connection is safest for schema changes; the Vercel–Neon integration sets both.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url || url === "pglite:memory") {
  console.log("migrate: no Neon DATABASE_URL, skipping.");
} else if (process.env.VERCEL_ENV === "preview" && process.env.MIGRATE_PREVIEW !== "1") {
  // A preview build must never change the production database with a migration that isn't merged yet. Set
  // MIGRATE_PREVIEW=1 on the Preview environment once each preview has its own Neon branch (Neon integration).
  console.log("migrate: preview build without MIGRATE_PREVIEW=1, skipping.");
} else {
  const pool = new Pool({ connectionString: url });
  await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  await pool.end();
  console.log("migrate: database is up to date.");
}
