import "server-only";
import { schema, type Db } from ".";
import { seed } from "./seed";
import { setOpeningHours } from "@/modules/shop";

/**
 * DATABASE_URL=pglite:memory — a throwaway in-memory Postgres (PGlite), migrated and seeded at start. For local
 * previews and the Playwright smoke tests; refused on Vercel. Everything is lost when the server stops.
 * The imports are hidden from the bundler so production builds never ship PGlite.
 */
export async function localDb(): Promise<Db> {
  if (process.env.VERCEL) throw new Error("DATABASE_URL=pglite:memory is for local use only.");
  const { OWNER_SEED_EMAIL, OWNER_SEED_PASSWORD, SEED_OPEN_ALL_DAY } = process.env;
  if (!OWNER_SEED_EMAIL || !OWNER_SEED_PASSWORD) throw new Error("pglite:memory needs OWNER_SEED_EMAIL and OWNER_SEED_PASSWORD.");

  const { PGlite } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "@electric-sql/pglite");
  const { drizzle } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "drizzle-orm/pglite");
  const { migrate } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "drizzle-orm/pglite/migrator");
  const pg = drizzle({ client: new PGlite(), schema });
  await migrate(pg, { migrationsFolder: "drizzle" });
  const db = pg as unknown as Db;
  await seed(db, { email: OWNER_SEED_EMAIL, password: OWNER_SEED_PASSWORD });
  // Tests and previews shouldn't depend on the time of day.
  if (SEED_OPEN_ALL_DAY === "1") await setOpeningHours(db, Array(7).fill({ opens: "00:00", closes: "23:59" }));
  return db;
}
