// Clears Orders, Shifts, Staff, Shop devices and activation codes. Keeps the Owner, the menu with its photos, and
// shop settings. Cannot be undone:  npm run db:reset
import { createInterface } from "node:readline/promises";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { schema } from "../src/db";
import { resetData } from "../src/db/reset";

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error("Set DATABASE_URL (see .env.example).");

const host = new URL(DATABASE_URL).host;
const rl = createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question(
  `This deletes ALL Orders, Shifts, Staff and Shop devices on ${host}.\n` +
    `The Owner account, menu, photos and shop settings are kept. Type RESET to continue: `,
);
rl.close();
if (answer.trim() !== "RESET") {
  console.log("Cancelled; nothing changed.");
  process.exit(0);
}

const pool = new Pool({ connectionString: DATABASE_URL });
await resetData(drizzle({ client: pool, schema }));
await pool.end();
console.log("Reset done. Re-activate the shop tablets and add Staff again from Admin.");
