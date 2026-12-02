import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { schema } from "../src/db";
import { seed } from "../src/db/seed";

const { DATABASE_URL, OWNER_SEED_EMAIL, OWNER_SEED_PASSWORD } = process.env;
if (!DATABASE_URL || !OWNER_SEED_EMAIL || !OWNER_SEED_PASSWORD) {
  throw new Error("Set DATABASE_URL, OWNER_SEED_EMAIL and OWNER_SEED_PASSWORD (see .env.example).");
}

const pool = new Pool({ connectionString: DATABASE_URL });
const seeded = await seed(drizzle({ client: pool, schema }), { email: OWNER_SEED_EMAIL, password: OWNER_SEED_PASSWORD });
console.log(seeded ? "Seeded." : "Database already has a Branch; nothing to do.");
await pool.end();
