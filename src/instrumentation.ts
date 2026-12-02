import type { Instrumentation } from "next";

/** At server start in production: alert if required settings are missing (names only). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL_ENV !== "production") return;
  const { envProblems } = await import("./lib/env");
  const problems = envProblems(process.env);
  if (problems.length) {
    const { alert } = await import("./lib/alert");
    await alert(`Production settings need attention: ${problems.join("; ")}.`);
  }
}

// Every unhandled server error (pages, server actions, route handlers, cron jobs) is alerted from here, scrubbed of
// personal data. Errors users can fix (UserError) are returned as codes, never thrown, so they don't land here.
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { alert, describeError, safePath } = await import("./lib/alert");
  const digest = typeof error === "object" && error && "digest" in error ? ` [${String(error.digest)}]` : "";
  const what = `${request.method} ${safePath(request.path)} (${context.routeType})`;
  // Each occurrence has its own digest, so repeats are grouped by route and error, not by the full text.
  await alert(`Server error on ${what}${digest}: ${describeError(error)}`, { key: `${what}: ${describeError(error)}` });
};
