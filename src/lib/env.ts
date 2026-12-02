/** Settings the deployed app can't work without (values never logged — only names). See docs/ops/deploy.md. */
export const REQUIRED_ENV = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "CRON_SECRET",
  "STORAGE_ENDPOINT",
  "STORAGE_REGION",
  "STORAGE_ACCESS_KEY_ID",
  "STORAGE_SECRET_ACCESS_KEY",
  "STORAGE_PUBLIC_BUCKET",
  "STORAGE_PRIVATE_BUCKET",
] as const;

/** Names of required settings that are missing or blank, plus seed credentials that must not stay in production. */
export function envProblems(env: Record<string, string | undefined>): string[] {
  const missing = REQUIRED_ENV.filter((k) => !env[k]?.trim()).map((k) => `${k} is not set`);
  const leftovers = ["OWNER_SEED_EMAIL", "OWNER_SEED_PASSWORD"].filter((k) => env[k]).map((k) => `${k} should be removed after seeding`);
  const weak = env.SESSION_SECRET && env.SESSION_SECRET.length < 32 ? ["SESSION_SECRET is shorter than 32 characters"] : [];
  return [...missing, ...weak, ...leftovers];
}
