# Deploying

One Next.js app on Vercel serves the Kiosk (`/`), the Staff app (`/staff`) and the Admin (`/admin`), with Neon
Postgres and two Neon Object Storage buckets. Do these once, in order. Replace `order.example.com` with your domain.

## 1. Neon (database)

1. Create a Neon project in the Singapore region (closest to Manila).
2. In Vercel (step 3), add the **Neon integration** to the project. It sets `DATABASE_URL` (pooled) and
   `DATABASE_URL_UNPOOLED`, and gives every preview deployment its own database branch, so previews never touch
   production data.
3. Migrations run automatically before every production build (`vercel-build` → `scripts/migrate.mts`, using the
   unpooled URL). Preview builds migrate only when the Preview environment has `MIGRATE_PREVIEW=1`. Set it once the
   Neon integration gives previews their own branches, never while previews share the production database.
   To run them by hand: `npm run db:migrate` with the URL in `.env`.

## 2. Neon Object Storage (images)

Storage lives on a Neon branch, next to the database. Create everything on the **production** branch.

1. Neon Console › Storage (or `neon buckets create`): create two buckets. The access level can't be changed later.
   - `milktea-menu-images`: **public_read**: Drink photos and payment QR codes, served from
     `<endpoint>/milktea-menu-images/<key>` (Neon has no custom domains for storage).
   - `milktea-payment-proofs`: **private**: Payment proofs are only ever opened through 5-minute signed links.
2. Connect › Storage shows the branch's **S3 endpoint** and **region**: `STORAGE_ENDPOINT` and `STORAGE_REGION`.
3. Settings › Credentials: create a key with storage **read** and **write**. The secret is shown once. These are
   `STORAGE_ACCESS_KEY_ID` and `STORAGE_SECRET_ACCESS_KEY`.
4. CORS: browsers upload straight to the buckets with signed PUT links, and Neon sets CORS through the S3 API only.
   With the values above, both bucket names and `SITE_URL` in your local `.env`, run once:

   ```bash
   npm run storage:cors
   ```

   Add preview domains as extra arguments (`npm run storage:cors -- https://my-preview.vercel.app`). Run it again
   whenever the list changes; it replaces the rule.
5. No lifecycle rule: Neon doesn't run them, so the nightly purge also deletes Payment proofs older than 35 days that
   no Order ever used.

## 3. Vercel

1. Import the GitHub repository. Framework: Next.js. Node 22. The build command comes from `vercel-build`.
2. Plan: Hobby works. Both crons run daily (`vercel.json`); Hobby allows daily crons only. Auto-cancel mainly runs from
   the Order board poll (every 5 seconds while open); the daily cron is a backstop. On Pro you can set it to `*/5 * * * *`.
3. Environment variables (Production; Preview gets its own `DATABASE_URL` from the integration). Set `STORAGE_*` for
   **Production only**: a preview using them would upload into production storage. To test uploads on previews, create
   a `dev` branch in Neon and give Preview that branch's endpoint and a key made on it (a key works only on its branch
   and the branches below it).

   | Name | Value |
   |---|---|
   | `SESSION_SECRET` | `openssl rand -base64 32`; different per environment |
   | `CRON_SECRET` | `openssl rand -base64 32`; Vercel sends it to the cron routes |
   | `STORAGE_ENDPOINT`, `STORAGE_REGION` | from Connect › Storage |
   | `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | the storage key |
   | `STORAGE_PUBLIC_BUCKET`, `STORAGE_PRIVATE_BUCKET` | the two bucket names |
   | `SITE_URL` | `https://order.example.com` (share previews) |
   | `ALERT_WEBHOOK_URL`, `HEARTBEAT_URL_AUTO_CANCEL`, `HEARTBEAT_URL_PURGE` | see `docs/ops/monitoring.md` |

   Never set `OWNER_SEED_*` on Vercel. At start-up the app alerts if a required setting is missing, the session
   secret is short, or seed credentials are left in.
4. Add the domain `order.example.com` and deploy.

## 4. First Owner (once)

From your computer, with the production **unpooled** URL and a strong password that you keep in a password manager:

```bash
DATABASE_URL="postgresql://…" OWNER_SEED_EMAIL="you@example.com" OWNER_SEED_PASSWORD="…" npm run db:seed
```

It creates the Branch, your Owner account and a sample menu (edit or archive it in Admin). It does nothing if the
database already has a Branch. Don't save the password in `.env` or Vercel.

## 5. After every production deploy

- [ ] `/admin` signs in; the dashboard loads
- [ ] Upload a Drink photo (checks public-bucket CORS) and see it on the Kiosk
- [ ] Place a QR-transfer Kiosk Order with a Payment proof on a phone (checks private-bucket CORS)
- [ ] Once: try uploading a proof larger than 5 MB with a signed link for a smaller size, and see it refused (Neon
      doesn't document whether it enforces the signed size; if it doesn't, proofs are capped by the phone check only)
- [ ] Open that proof from the Order board (checks the signed download link)
- [ ] Vercel › Cron Jobs: both jobs listed; run each once by hand and see `200` and a heartbeat
- [ ] The alert channel received nothing unexpected (or post a test message to the webhook URL)
- [ ] Paste the Kiosk link into Facebook's Sharing Debugger: title, description and share image show
- [ ] Kiosk tablet: tap Connect printer again. A new deploy makes its page reload within a minute, and Chrome then
      forgets the Bluetooth printer
- [ ] Admin › Orders: download a 3-month CSV
