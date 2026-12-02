import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export { schema };

/** Any Drizzle Postgres database over our schema: Neon in the app, PGlite in tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
/** A Db or an open transaction on it. */
export type Tx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];
