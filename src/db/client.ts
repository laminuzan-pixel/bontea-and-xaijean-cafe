import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { schema, type Db } from ".";

// WebSocket pool (not neon-http) because Order placement needs interactive transactions.
// DATABASE_URL=pglite:memory runs a throwaway in-memory database instead (local previews, Playwright): see ./local.
const g = globalThis as unknown as { localDb?: Promise<Db> };
export const db: Db =
  process.env.DATABASE_URL === "pglite:memory"
    ? await (g.localDb ??= import("./local").then((m) => m.localDb())) // one database across dev reloads
    : drizzle({ client: new Pool({ connectionString: process.env.DATABASE_URL }), schema });
