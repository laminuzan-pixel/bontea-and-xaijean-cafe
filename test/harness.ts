import { PGlite } from "@electric-sql/pglite";
import { Pool } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle as neonDrizzle } from "drizzle-orm/neon-serverless";
import { migrate as neonMigrate } from "drizzle-orm/neon-serverless/migrator";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { schema, type Db } from "@/db";
import type { Area, Storage } from "@/storage";

let neonPool: Pool | undefined;

/**
 * A fresh Postgres with every migration applied.
 * Default: PGlite in-process (fast, but one connection, so "concurrent" transactions run serialized).
 * With TEST_DATABASE_URL (CI: a throwaway Neon branch): the real thing — the database is wiped and migrated for each
 * test, and vitest runs files one at a time (vitest.config.mts). Never point it at a database you want to keep.
 */
export async function testDb(): Promise<Db> {
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    if (url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL is the app's database; tests would wipe it.");
    neonPool ??= new Pool({ connectionString: url });
    const db = neonDrizzle({ client: neonPool, schema });
    await db.execute(sql`drop schema if exists drizzle cascade; drop schema public cascade; create schema public;`);
    await neonMigrate(db, { migrationsFolder: "drizzle" });
    return db as unknown as Db;
  }
  const db = drizzle({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return db as unknown as Db;
}

/** Injectable clock: commands take `now`; tests move it explicitly. */
export function fakeClock(start = "2026-11-14T02:00:00Z") {
  let t = new Date(start).getTime();
  return {
    now: () => new Date(t),
    advance: (ms: number) => void (t += ms),
    set: (iso: string) => void (t = new Date(iso).getTime()),
  };
}

export const minutes = (n: number) => n * 60_000;

/** In-memory Storage: a presigned upload counts as the object being uploaded. */
export function fakeStorage(): Storage & { objects: Set<string> } {
  const objects = new Set<string>();
  return {
    objects,
    presignUpload: async (area: Area, key: string) => {
      objects.add(`${area}/${key}`);
      return `fake://${area}/${key}?upload`;
    },
    presignDownload: async (key: string) => `fake://private/${key}?download`,
    delete: async (area: Area, key: string) => void objects.delete(`${area}/${key}`),
    deleteOlderThan: async () => 0, // the fake keeps no upload times
    publicUrl: (key: string) => `fake://public/${key}`,
  };
}
