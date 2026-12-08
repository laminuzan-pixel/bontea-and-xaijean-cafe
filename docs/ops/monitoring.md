# Monitoring

## Alerts (set up before launch)

1. Create an incoming webhook in the chat you watch (Slack, Discord or Google Chat) and put its URL in the Vercel
   project's `ALERT_WEBHOOK_URL`.
2. Every unhandled server error is posted there by `src/instrumentation.ts`: page renders, server actions, route
   handlers and the cron jobs. Alerts carry the route, the error's first line and digest, and the underlying error code.
   Query parameters, query strings and private order links are stripped, so no Customer data leaves the server.
3. The same alert is sent at most once per 10 minutes per server instance (a failing 3-second poll won't flood the chat).
4. The daily retention purge also alerts when Payment proof images couldn't be deleted (it retries the next night).
5. Find the full error in Vercel's logs by the digest in the alert.

## Missed cron runs

An error alert can't fire if a job never runs. Each job pings a URL after a successful run; point them at any cron
monitor (for example a free "healthchecks"-style service) that alerts when a ping is late:

| Env var | Job | Expect a ping every | Grace |
|---|---|---|---|
| `HEARTBEAT_URL_AUTO_CANCEL` | `/api/cron/auto-cancel` | 24 hours | 2 hours |
| `HEARTBEAT_URL_PURGE` | `/api/cron/purge` | 24 hours | 2 hours |

## Neon compute after the first week (ADR 0001)

Polling keeps the database awake while the shop is open: each Order board polls every 5 seconds, each open Customer
order page every 5 seconds. One board tablet alone is about 12 requests a minute, roughly 8,000 over an 11-hour day,
so Neon's compute won't scale to zero during opening hours. Outside them the board waits until
opening (or a tap), so the compute can sleep overnight.

After the first full week of trading:

1. Neon console › the project › Monitoring / Usage: note compute hours used in the week and the average compute size.
2. Multiply the week by ~4.3 and compare with the plan's monthly compute allowance.
3. If it's over or close: lower the autoscaling maximum, close Order board tabs on tablets that aren't in use (polling
   stops when a tab is hidden), or move to the next plan. Raising the board's poll interval in
   `src/app/staff/(app)/StaffShell.tsx` (`POLL_MS`) trades freshness for compute.
4. Record the numbers in the TASKLIST progress log.
