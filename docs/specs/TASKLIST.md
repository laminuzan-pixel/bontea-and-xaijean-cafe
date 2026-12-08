# Milk Tea Shop — Project Task List

**Purpose:** single source of truth for build progress, grouped by phase, following the build order derived from `0001-milktea-shop-v1.md` (the spec has no explicit build-order section, so phases follow its module dependencies: data → access → menu/settings → ordering core → the three surfaces → jobs → reports).

**Companion docs:**
- `0001-milktea-shop-v1.md` — the v1 spec: user stories, order rules, modules, schema sketch, testing seams, out-of-scope list (GitHub issue adnalow/milktea-shop#1).
- `../../CONTEXT.md` — glossary; use its terms in code, UI copy and tests.
- `../adr/0001-neon-with-polling-not-firestore.md` — why Neon + polling, not Firestore.
- Claude Design canvas "Milk Tea Shop — Design Direction" — Direction page (look + screens), Prototype page (clickable order flow).

**How design fits into this list:** design is a pull-in step at the start of each UI phase (`Design:` checkbox), not a separate phase. Pull the matching board from the canvas, match it, and note any deviation in the phase log. No view-content-plan docs exist; Build items come straight from the spec's user stories (story numbers in brackets).

---

## Phase 1 — Project setup & design tokens

- [x] **Design:** pull the Direction board's tokens (Milk, Foam, Oat, Dark Roast, Leaf Green, Brown Sugar, Black Tea, Ink Black; Bricolage Grotesque + Inter; status badge colours) into one tokens file as CSS variables
- [x] **Build:** Next.js (App Router, TypeScript) app with three route areas: Kiosk (public), Staff app, Admin
- [x] **Build:** Neon connection via the serverless driver + Drizzle ORM with migrations
- [x] **Build:** Cloudflare R2 client (S3-compatible) with two areas: public menu images, private Payment proofs
- [x] **Build:** `.env.example` listing Neon URL, R2 credentials/bucket names, session secret, and the **development-only** Owner seed email/password (real values never committed)
- [x] **Build:** shared helpers: money as integer centavos (format as ₱), Asia/Manila "today", single English strings module
- [x] **Build:** test harness for the agreed seam: real Postgres (local or throwaway Neon branch), injectable **clock**, in-memory **storage** fake

## Phase 2 — Schema & seed data

- [x] **Build:** schema for Branch, Category, Drink, DrinkSizePrice, OptionGroup, Option, DrinkOptionGroup
- [x] **Build:** schema for DeliveryZone, PaymentQr, OpeningHours, ShopState
- [x] **Build:** schema for Owner, Staff, ShopDevice, ActivationCode, Shift
- [x] **Build:** schema for Order, OrderLine, OrderLineOption (all price/name fields **snapshotted**), PaymentProof, OrderEvent
- [x] **Build:** DailyCounter (branch, date, last number) — increment atomically in the same transaction as the Order insert so concurrent Orders never share an Order number
- [x] **Build:** seed script: one Branch, dev Owner, sample menu (categories, Drinks, Size/Sugar/Ice/Add-on Option groups), two Delivery zones, Opening hours

## Phase 3 — Access & Shifts (before Admin, which is Owner-only)

- [x] **Build:** Owner email/password sign-in, slow password hash, HTTP-only session cookie [70]
- [x] **Build:** Owner-only guard on all Admin routes; Staff sessions rejected there
- [x] **Build:** Shop device activation: Owner generates a one-time code; entering it on a device stores a long-lived device token [71]
- [x] **Build:** Staff PIN sign-in accepted only on an active Shop device; PINs stored hashed [37, 41]
- [x] **Build:** lockout: 5 wrong PINs locks that Shop device for 5 minutes [42]
- [x] **Build:** Shift starts on PIN sign-in; stays signed in for the Shift; Switch staff by PIN [38, 39]
- [x] **Build:** every Staff action records the acting Staff member [40]
- [x] **Test:** PIN rejected on a non-activated device; lockout after 5 failures; Admin rejects Staff sessions

## Phase 4 — Admin: menu (before Kiosk/POS, which need real menu data)

- [x] **Design:** pull the Admin board's shell (black side menu, page header, cards) from the canvas
- [x] **Build:** categories: create, rename, reorder [78]
- [x] **Build:** Drinks: create, edit, archive (never hard-delete) with name, description, category [73]
- [x] **Build:** Drink photo upload to R2 public area [74]
- [x] **Build:** price per Size for each Drink [75]
- [x] **Build:** Option groups and Options defined once, extra price per Option, switched on per Drink [76, 77]
- [x] **Build:** Sold out switch on Drinks and Add-ons; Featured switch on Drinks [79, 80]
- [x] **Build:** menu read queries for Kiosk/POS (excluding archived, flagging Sold out) and Bestsellers (top 4 by cups over last 7 days ∪ Featured)

## Phase 5 — Admin: shop settings, Staff and devices

- [x] **Build:** shop name and branch details [88]
- [x] **Build:** Opening hours per weekday [84]
- [x] **Build:** Delivery zones with fee and optional minimum [85]
- [x] **Build:** up to 3 payment QR codes with labels, uploaded to R2 [86]
- [x] **Build:** VAT-registered setting (default non-VAT) [87]
- [x] **Build:** Staff list: add with name + PIN, reset PIN, deactivate [82, 83]
- [x] **Build:** Shop devices list: generate activation code, deactivate a device [71, 72]
- [x] **Build:** `isAcceptingKioskOrders(now)` — inside Opening hours and not paused

## Phase 6 — Pricing & Ordering core (no UI; everything after depends on it)

- [x] **Build:** Pricing: pure function → line prices, subtotal, Delivery fee, Senior/PWD discount (non-VAT: 20% off; VAT-registered: remove 12% VAT, then 20%), total; server always recomputes, never trusts client totals
- [x] **Build:** `placeKioskOrder`: checks Kiosk accepting, availability, Delivery forced to QR transfer, Delivery zone minimum; creates New + Unpaid (+ Payment proof Submitted for QR); assigns Order number; unguessable public token
- [x] **Build:** `ringUpCounterOrder`: Counter Order created Paid + Brewing, Take-out/Dine-in, optional Senior/PWD holder name + ID
- [x] **Build:** `submitPaymentProof` / `approvePaymentProof` (→ Paid, Brewing) / `rejectPaymentProof(reason)` (→ Rejected; re-upload returns to Submitted)
- [x] **Build:** `markPaidCash` for Kiosk Pickup cash Orders (→ Paid, Brewing)
- [x] **Build:** `advanceOrder`: Brewing → Ready → Completed (Pickup); Ready → Out for delivery (+ Rider name) → Completed (Delivery); Brewing never before Paid
- [x] **Build:** `cancelOrder`: Customer only while Unpaid; Staff any open Order with a reason; Staff cancelling a Paid QR-transfer Order sets refund **due**; `markRefundSent`
- [x] **Build:** `autoCancelExpired(now)`: Kiosk Orders still Unpaid 30 minutes after placing → Cancelled ("Unpaid after 30 minutes")
- [x] **Build:** OrderEvent appended on every transition (from/to, actor: Staff, Customer or system)
- [x] **Build:** queries: open Orders for the Order board, one Order by public token, today's done list
- [x] **Test (seam):** cash Kiosk Order paid at counter; QR proof approved; proof rejected then re-uploaded; 30-minute auto-cancel; Customer cancel only while Unpaid; Staff cancel of Paid QR Order → refund due; Delivery forced to QR and blocked below zone minimum; closed/paused Kiosk rejects placement; Sold out rejects placement; concurrent placements get distinct Order numbers; Order number resets at Manila midnight; price edits don't change past Orders; Senior/PWD × VAT table

## Phase 7 — Kiosk (customer phone)

- [x] **Design:** pull Kiosk · Menu, Kiosk · Customize drink, Kiosk · Order placed, plus the Prototype page's checkout screen
- [x] **Build:** shared polling hook (interval per screen, stops when tab hidden or Order Completed/Cancelled) — the only place live updates live (ADR 0001)
- [x] **Build:** menu: categories, photos, starting prices, Bestsellers row, search, Sold out marked and not orderable [1–6]
- [x] **Build:** customize: only the Drink's Option groups, live price, Add to cart [7–9]
- [x] **Build:** cart saved on the device across app switches; multiple Drinks; remove at checkout [10–12]
- [x] **Build:** checkout on one screen: first name, Pickup/Delivery, Delivery zone + fee + minimum warning, address/landmark/phone, Cash (Pickup only) or QR transfer [13–18]
- [x] **Build:** QR transfer: choose among shop QR codes, exact amount, Payment proof upload via presigned R2 URL; Place order explains what's missing [19–22]
- [x] **Build:** privacy notice line at checkout [23]
- [x] **Build:** closed screen with next opening time; paused screen [24, 25]
- [x] **Build:** order page by public token: large Order number, live progress, pay-at-counter / checking-payment / rejected-with-reason states, re-upload, cancel while Unpaid, Out for delivery, 30-minute notice [26–33]
- [x] **Build:** "Your orders" from the device; shareable order link; Order slip view [34–36]

## Phase 8 — Staff app: POS and Shifts

- [x] **Design:** pull POS · Counter intake board and the Prototype page's Take order tab
- [x] **Build:** tile grid: one tap adds a Drink with default options; search [44, 51]
- [x] **Build:** edit a line's Size/Sugar/Ice/Add-ons, quantity, remove [45, 46]
- [x] **Build:** Take-out / Dine-in [47]
- [x] **Build:** Senior/PWD discount with holder name + ID [48]
- [x] **Build:** pay with one tap (Cash or QR transfer) → Brewing [49, 50]
- [x] **Build:** Sold out mode for Drinks and Add-ons [52]
- [x] **Build:** End shift: enter counted cash → End-of-shift summary (expected cash = Cash-paid Orders in the Shift − cash Refunds) [43]

## Phase 9 — Staff app: Order board

- [x] **Design:** pull the Prototype page's Order board tab
- [x] **Build:** columns New / Brewing / Ready / Out for delivery, polling ~5 s [53, 69]
- [x] **Build:** card: every Drink + options in large text; Channel, Fulfillment, name, Payment method, Payment status, age [54, 55]
- [x] **Build:** sound + flash on new Kiosk Order [56]
- [x] **Build:** Payment proof viewer (short-lived signed URL) with Approve / Reject (reason list) [57, 58]
- [x] **Build:** Mark paid (cash) and one-tap advance; Rider name on Out for delivery [59–62]
- [x] **Build:** cancel with reason; refund due → Refund sent [63–65]
- [x] **Build:** Pause / resume Kiosk orders [66]
- [x] **Build:** today's done list; view/print Order slip [67, 68]
- [x] **Build:** run `autoCancelExpired` opportunistically on board poll

## Phase 10 — Jobs

- [x] **Build:** Vercel Cron every 5 minutes → `autoCancelExpired`
- [x] **Build:** daily retention purge: 30 days after Completed/Cancelled, null phone/address/landmark and delete Payment proof objects + keys; Orders and totals kept [101, 103]
- [x] **Test:** retention purge with the fake clock leaves totals intact and removes personal data

## Phase 11 — Admin: reports & orders

- [x] **Design:** pull Admin · Sales dashboard
- [x] **Build:** KPIs: gross sales, Orders, cups, average Order value; ranges today / 7 / 30 days / custom [89, 90]
- [x] **Build:** sales by hour; by Channel; by Payment method [91–93]
- [x] **Build:** top Drinks by cups and revenue [94]
- [x] **Build:** Senior/PWD totals with recorded IDs; Refunds listed separately and excluded from sales [95, 96]
- [x] **Build:** sales per Staff; End-of-shift summaries with cash difference [97, 98]
- [x] **Build:** CSV export of every report [99]
- [x] **Build:** Orders list with filters (date, Channel, Order status, Payment status) [100]
- [x] **Test (seam):** reports exclude Refunds and split Cash/QR correctly; End-of-shift expected cash

## Phase 12 — Polish

- [x] Touch targets ≥ 44 px on Kiosk and Staff app; tablet layouts for the Staff app; phone layout for Kiosk
- [x] Loading, empty and error states on every polled screen (network drop must not lose the cart)
- [x] Copy pass against the strings module using CONTEXT.md terms
- [x] Accessibility pass: labels on inputs, real buttons, colour contrast on badges

## Phase 13 — Testing & QA

- [x] Playwright smoke: 3-step Kiosk flow (pick → customize → check out) and 2-step POS flow — guards the step-count promise
- [ ] All seam suites green in CI against a throwaway Neon branch
- [ ] Manual run of the Prototype page's scenarios on real tablets and a phone

## Phase 14 — SEO & Meta (Kiosk only)

- [x] Kiosk page title, description and share image so the link/QR preview looks right in Messenger
- [x] `noindex` on Staff app and Admin routes

## Phase 15 — Legal & Compliance

- [x] Data Privacy Act: privacy notice at checkout; 30-day purge verified; Payment proofs private
- [x] Senior/PWD discount math checked for the shop's VAT setting
- [x] Order slip clearly states it is **not** an official BIR receipt

## Phase 16 — Analytics & Monitoring

- [x] Error alerting on server actions and cron jobs (failed auto-cancel or purge must notify)
- [ ] Check Neon compute usage against the plan allowance after the first week of polling (ADR 0001)

## Phase 17 — Deployment & Hosting

- [ ] Vercel project with production + preview environments; env vars for Neon (database + `STORAGE_*`), session secret
- [ ] Neon production branch + migrations on deploy
- [ ] Neon Object Storage buckets on the production branch (public_read menu images, private Payment proofs), a storage key, and `npm run storage:cors` for the site origin
- [x] Proofs uploaded for Orders that were never placed are deleted after 35 days — the nightly purge sweeps `proofs/` (Neon runs no lifecycle rules)
- [ ] Confirm once that storage refuses an upload whose size differs from the signed size (Neon doesn't document it)
- [ ] Vercel plan that allows the 5-minute auto-cancel cron (Hobby allows daily only); set `CRON_SECRET` in the project env
- [ ] Vercel Cron configured for both jobs
- [ ] Set `ALERT_WEBHOOK_URL` and the two heartbeat URLs (docs/ops/monitoring.md); send a test alert after deploy
- [ ] Owner reviews the privacy notice (`/privacy`, copy in `strings.privacyNotice`) and adds a contact email or phone for privacy requests; don't go live before the purge cron runs (the notice promises 30-day deletion). Neon soft-deletes storage objects on the branch: check how long deleted Payment proofs stay recoverable (history retention) and that the notice still holds
- [x] Check a year-long Orders CSV export downloads on Vercel (response size limit); stream it or cap the range if not — capped at 92 days

## Phase 18 — Launch checklist

- [ ] Replace the dev Owner seed: production Owner with a strong password
- [ ] Real menu, photos, prices, Delivery zones, Opening hours and payment QR codes entered
- [ ] Shop tablets activated; Staff PINs created
- [ ] Print the Kiosk QR code for the counter and tables (Admin › Kiosk QR code; set `SITE_URL` first)
- [ ] One full day's dry run: Kiosk + POS + Order board + End shift + reports

---

## Open Items (post-v1)

- [ ] Online payment processing (PayMongo/Xendit) — QR transfer + Payment proof instead.
- [ ] Customer accounts, loyalty, order history beyond the device.
- [ ] SMS or push notifications.
- [ ] Official BIR receipts / accredited POS — Order slip only.
- [ ] Promos and vouchers (only the Senior/PWD discount).
- [ ] Ingredient-level inventory, recipes and low-stock alerts (Sold out switch only).
- [ ] Scheduled / order-ahead Orders.
- [ ] Multiple Branches (data carries a Branch, UI assumes one).
- [ ] Rider app, live Rider tracking, cash on delivery, third-party delivery booking.
- [ ] Cup-sticker / kitchen printers.
- [ ] Filipino translation (structure only).
- [ ] Push-based realtime (polling only, per ADR 0001).

---

## Progress Log

| Date | Phase | Note |
|------|-------|------|
| 2026-11-14 | 1–3 | Next.js 16 (App Router, `src/proxy.ts`), Drizzle + Neon WebSocket pool (transactions), R2 adapter, tokens from the Direction board. Tests run on PGlite (in-process Postgres) — serializes transactions, so run seam suites on a Neon branch in CI (Phase 13). Deviations: `drink_option_group` row present = switched on (no `enabled` column); `drink_size_price` keys size by Option id; `activation_code` carries `label` + `used_at`. Sessions are HMAC-signed cookies (no session table): Owner sessions last 7 days and are only revoked by rotating `SESSION_SECRET`; Staff sessions die when their Shift ends. Switch staff resumes the colleague's own open Shift on that device. Phase 5 must: enforce unique PINs among active Staff, and end a Staff member's open Shift on deactivation. |
| 2026-11-14 | 4 | Menu module (`src/modules/menu.ts`) with seam tests; Admin shell matches the Admin board (black side menu, 36px header, 18px cards). Admin nav shows only built areas (no Inventory — out of scope). Kiosk/POS menu leaves out unpriced Drinks as well as archived ones; Drinks are listed by name everywhere. Sold out works on any Option, not only Add-ons. Photo upload: browser PUTs to R2 via presigned URL, 5 MB checked in the browser only; needs R2 CORS for the Admin origin (Phase 17). Edit errors show one generic message (`?error=1`). Verified in a local dev preview against a seeded PGlite (temporary client, not committed); not yet against Neon/R2. "Price edits don't change past Orders" is covered in Phase 6 once Orders exist. |
| 2026-11-14 | 5 | Shop module (`src/modules/shop.ts`): details, VAT, Opening hours, Delivery zones (switched off, never deleted), up to 3 payment QR codes, `setKioskPaused` (UI in Phase 9) and `kioskStatus`/`isAcceptingKioskOrders`; `kioskStatus` also returns the next opening for the Phase 7 closed screen. Access: add Staff / reset PIN / deactivate (PINs unique among active Staff; deactivation ends the open Shift), list/deactivate Shop devices (ends Shifts on it). Admin edits now redirect back with `?error=<code>` mapped to copy in `strings.errors` (shared `UserError`). Limits: hours are same-day only (closing ≤ 23:59, no overnight); Staff deactivation has no confirm and no reactivate (revisit in Phase 12 polish); the 3-QR cap isn't race-proof; resuming the Kiosk overwrites who paused it. |
| 2026-11-14 | 6 | Pricing (`src/modules/pricing.ts`, pure) and Ordering (`src/modules/ordering/index.ts`) with seam tests on PGlite. Every transition is a conditional update on the expected state (racing taps get `badTransition`) and appends an Order event; Payment proof review and Refund steps log as `proof_*` / `refund_*` events. Senior/PWD is POS-only and applies to the whole subtotal (VAT-registered: subtotal × 5/7 paid). One Payment proof row per Order: re-upload replaces it and deletes the rejected image. Customer cancel is `customerCancelOrder` (by public token), Staff cancel is `staffCancelOrder` (reason required). Deviation from spec: auto-cancel skips Orders whose Payment proof is still waiting for review, so a Customer who already sent money isn't cancelled without a Refund. Proof uploads are capped at 5 MB with a signed content-length (not yet tried against R2 — Phase 17). Open: a Customer can still cancel while their proof is being checked (no Refund flagged) — decide in Phase 7/9; proofs uploaded for placements that fail are never purged (Phase 13 purge should sweep unreferenced `proofs/` objects); Phase 7 must pick fields from `orderByToken` rather than pass it whole (it carries Senior/PWD ID and staff ids). |
| 2026-11-16 | 7 | Kiosk at `/` (menu → customize → checkout on one page; views in the query string via `history.pushState`, so the back button works without a server round trip), order page at `/order/<public token>`, "Your orders" at `/orders`. Cart and "Your orders" live in the phone's localStorage. Default choices come from `defaultLine` (first available Size, middle option of each required group: 50% sugar, Less ice) — the POS one-tap reuses it in Phase 8. Live updates only through `usePolling` (order page every 5 s, stops when hidden or done). The order page gets a field-picked `customerView` (no Senior/PWD ID, staff ids, phone or address). Change from the spec: a Customer can't cancel while their Payment proof is being checked (they may already have paid) — Staff decide and flag a Refund. The order page poll is read-only, so the 30-minute auto-cancel shows once the cron or the Order board runs it (Phases 9/13). Verified in a local preview against a seeded in-memory database: menu, customize defaults and live price, cart surviving a reload, cash checkout, order page updating to Brewing on its own, Your orders, paused screen. Not verified: QR transfer and Payment proof upload against real R2 (needs R2 + CORS, Phase 17). Open: proof upload URLs are public and unlimited, and unattached proofs are never purged (Phase 13 purge should sweep `proofs/`, Phase 17 add rate limits); polling stops at Cancelled, so a Refund marked sent later shows only on reload. |
| 2026-11-16 | 8 | POS at `/staff` (replaces the placeholder): one tap adds a Drink with `defaultLine` choices (taps merge into one line), tap a line to change Size/Sugar/Ice/Add-ons with the Kiosk's `LineOptions`, quantity/remove, Take-out/Dine-in, optional Customer name, Senior/PWD with holder name + ID, Cash or QR transfer → Brewing, Sold out mode for Drinks and Add-ons. End shift at `/staff/end-shift`: blind count with a confirm step, then the End-of-shift summary; the Staff session ends with the Shift. Schema: `order.paidShiftId` / `order.cancelledShiftId` (migration `0001_shift_cash`) — expected cash = Cash-paid Orders paid in the Shift − Cash-paid Orders cancelled in it (cash handed back), so a cancel on a later Shift counts against that later drawer. Staff commands now take `{ staffId, shiftId }` (`StaffActor`). Verified in a local preview (seeded in-memory DB, real activation code + PIN sign-in): ticket merge, line edit, Senior/PWD (₱395 → ₱316) blocked until holder details, ring-up #001, Sold out shows on the Kiosk, End shift ₱16 short, session ends. Open: Senior/PWD applies to the whole ticket (law limits it to the holder's own items — needs a product decision); a payment racing End shift on the same Shift can land on the ended Shift (lock the Shift row in money commands if it ever matters); POS reuses kiosk.css for shared controls (move them to globals if the two diverge). |
| 2026-11-16 | 9 | Order board at `/staff/board`; the Staff app now has a shared bar (route group `staff/(app)`: Order board / Take order tabs, Pause/Resume Kiosk, Switch staff, End shift). The board polls `boardAction` every 3 s through `usePolling`, which also runs `autoCancelExpired`. Cards show every Drink + options large, Channel, Fulfillment (Dine-in/Take-out for Counter), name, Payment method + status, age, and Delivery address/landmark/phone for the Rider. One main action per card (`boardStep`): View Payment proof (5-minute signed URL) + Approve / Reject with a reason list, Mark paid · cash, Ready, Completed, Out for delivery with the Rider's name; Cancel with a reason list; Order slip. New Kiosk Orders flash, are announced to screen readers and chime (Web Audio, no file) — the board asks for one tap after loading because browsers block sound until then. Done today strip with Mark Refund sent. Order slip at `/staff/slip/<id>` (prints without the bar). The pause button follows other tablets (board poll refreshes the bar). Verified in a local preview with test Orders: arrival flash/announce, cash and QR payment, Delivery with Rider, Completed, cancel of a Paid QR Order → Refund due → sent, pause/resume reflected on the Kiosk, slip. Not verified: proof images against real R2 (the preview has no bucket), and the chime by ear. |
| 2026-11-16 | 10 | Jobs: `vercel.json` crons call `/api/cron/auto-cancel` every 5 minutes and `/api/cron/purge` daily at 19:00 UTC (03:00 Manila); both refuse anything without `Authorization: Bearer $CRON_SECRET` (fail closed when unset; new `CRON_SECRET` in `.env.example`). `retentionPurge` (`src/modules/jobs.ts`): 30 days after the Order's Completed/Cancelled event, deletes Payment proof images first, then clears phone/address/landmark and the proof key (sets `purgedAt`); Order, lines, totals, Customer first name and Senior/PWD record stay for reports. Works through the backlog in batches of 200 within a 45 s budget; an Order whose image delete fails is skipped and retried next run. Seam tests with the fake clock and fake storage. Checked both routes on a local dev server (401 without/with a wrong token, 200 with it). Open (Phase 17): R2 lifecycle rule for proofs never attached to an Order; the 5-minute cron needs a paid Vercel plan (the Order board poll covers auto-cancel meanwhile). |
| 2026-11-16 | 11 | Reports module (`src/modules/reports.ts`) with seam tests: a sale is a Paid, not Cancelled Order counted on its Manila order date, so Refunds and cash handed back never count; Refunds and Senior/PWD discounts (holder + ID) are listed separately. Gross sales = drink subtotals before discounts; net = totals (incl. Delivery fees); average Order uses net. Sales per Staff member go to whoever took the payment (`paidShiftId`). Dashboard at `/admin` from the Admin · Sales dashboard board: Today / 7 / 30 days / custom (up to a year), KPI cards, sales by hour (single-series bars with hover/focus tooltips and a table view), Orders by Channel (leaf green + caramel `#E0A458`, validated for colour blindness), payment mix, top Drinks, Staff, End-of-shift summaries, Senior/PWD, Refunds — each with a CSV download (`/admin/reports/export`, Manila times, formula-safe cells, UTF-8 BOM). Orders list at `/admin/orders` (date, Channel, Order status, Payment status, 100 per page, CSV) with an Order detail page that reuses the Order slip (now shared with the Staff app). Migration `0002_order_date_index`. Verified in a local preview with sample Orders (figures cross-checked: cash + QR = net sales; expected cash = cash sales). Senior/PWD still applies to the whole ticket (open product question). Open: a year-long Orders CSV may exceed Vercel's response limit (Phase 17 check). |
| 2026-11-16 | 12 | Polish. Touch targets: Kiosk category chips and Admin range controls raised to 44 px; checked in the preview that no control on the Kiosk (375 px) or POS (768 px) is under 44 px and the Kiosk has no sideways scroll. POS fits menu + ticket side by side on a 768 px portrait tablet; the board fits 3–4 columns. States: `usePolling` now reports offline after 2 failed polls, and the Order board and Customer order page show "Connection lost. Retrying…" until a poll succeeds (verified by forcing requests to fail); error screens (`error.tsx` for the Kiosk, Staff app and Admin — reload + back to that app's start) and a not-found page; empty menu message on the Kiosk. The Kiosk cart stays in localStorage through any drop, and failed placements keep it. Copy pass against CONTEXT.md: "Drinks" not "items", no "screenshot" for Payment proofs, "Sold out" not "Out of stock", no "cashier", "Take-out or Dine-in" not "Order type"; remaining hard-coded placeholders moved into strings. Accessibility: every input labelled, no clickable non-buttons, every badge and muted-text pair ≥ 4.5:1 (computed). Carried from Phase 5: Deactivate (Staff and Shop devices) now asks to confirm; deactivated Staff can be reactivated with a new PIN (`reactivateStaff`, PIN uniqueness checked). Dropped: route-level loading screens — in the dev preview a `loading.tsx` stopped pages with server-action forms from ever rendering, and these pages load fast; client actions show their own busy state. Known limit: a Deactivate tapped before the page finishes loading skips the confirm (Reactivate undoes it). |
| 2026-11-16 | 13 | Playwright smoke (`npm run test:e2e`: production build + `next start` on a throwaway in-memory database): the Kiosk on a phone in 3 screens (pick → customize → check out → order page, Pay at the counter) and the POS on a tablet in 2 taps after a real day-one setup (Owner adds Staff, generates an activation code, device activates, PIN sign-in), ending Brewing on the Order board. Both pass, twice in a row. New supported local mode `DATABASE_URL=pglite:memory` (`src/db/local.ts`: migrated + seeded at start, `SEED_OPEN_ALL_DAY=1`, refused on Vercel, PGlite kept out of production bundles and traces) — replaces the temporary preview hack used in earlier phases. Seam tests can run on real Postgres with `TEST_DATABASE_URL` (wiped and migrated per test, files one at a time, refuses the app's own `DATABASE_URL`). `.github/workflows/ci.yml`: typecheck, tests, build + Playwright on every push/PR; seam tests on a throwaway Neon branch when `NEON_PROJECT_ID` (variable) and `NEON_API_KEY` (secret) are set — NOT run yet (needs those, and the Neon action versions are unverified), so item 2 stays open. Manual checklist for item 3 in `docs/qa/manual-scenarios.md`. |
| 2026-11-16 | 14 | Kiosk metadata from the shop's own name: title, description (mentions Delivery only when a zone is active), Open Graph + Twitter card, `locale en_PH`, and a generated 1200×630 share image (`src/app/opengraph-image.tsx`: cup drawing, name, tagline, brand colours; default font, not Bricolage). Cup favicon (`icon.svg`). Absolute share URLs come from `SITE_URL` (new in `.env.example`; ignored if malformed) or Vercel's production domain. `noindex, nofollow` on everything under `/admin` and `/staff` (new pass-through layouts) and `robots.txt` disallowing `/admin`, `/staff`, `/order/`, `/orders`, `/api/`. Checked on a local production build: every tag present with absolute URLs, the image renders (200, PNG), both apps send noindex. Not checked: the real Messenger preview (needs the public domain; use Facebook's Sharing Debugger after deploy). |
| 2026-11-16 | 15 | Compliance. Senior/PWD, decided by the Owner: the discount covers only the holder's own Drinks — POS lines get a "Senior/PWD holder's own Drink" tick (pay stays disabled until at least one is ticked and the holder's name + ID are in); Pricing discounts only ticked lines (VAT-registered: those lines / 1.12 × 0.8; non-VAT: 20% off) and ignores ticks unless Staff ring up (Kiosk ticks are dropped); `order_line.seniorPwd` (migration `0003_senior_pwd_lines`) marks the lines on Order slips; the Senior/PWD report shows the holder's Drinks amount. Seam + Playwright tests cover it (₱120 + ₱110 ticket → ₱24 off). Data Privacy Act: full privacy notice at `/privacy` linked from the checkout line (what is collected, why, who sees it, 30-day deletion, rights, National Privacy Commission), describing only what the app does; 30-day purge covered by the Phase 10 seam tests; Payment proofs stay in the private bucket, are opened only through 5-minute links by Staff (`proofUrlAction` checks the Staff session) and never reach the Customer view. Order slips (Staff, Admin and the Customer's order page) say "This Order slip is not an official receipt." Open: Owner to review the notice and add a privacy contact (Phase 17 item). |
| 2026-11-16 | 16 | Monitoring without a new vendor: `src/instrumentation.ts` (`onRequestError`) alerts every unhandled server error — pages, server actions, route handlers, cron jobs — to `ALERT_WEBHOOK_URL` (Slack/Discord/Google Chat JSON), scrubbed of personal data (first line of the error only, no query parameters, no query strings, private order links masked, plus the cause's code such as ECONNREFUSED or a SQLSTATE) and grouped by route + error so a failing poll alerts at most once per 10 minutes per instance. The retention purge now returns `{ purged, failed }` and its route alerts when images couldn't be deleted. Both cron routes ping optional heartbeat URLs (`HEARTBEAT_URL_AUTO_CANCEL`, `HEARTBEAT_URL_PURGE`) after a successful run, so a job that stops running is caught by an outside monitor. Verified on a local production build with no database: the webhook received one scrubbed alert per failing render. Runbook `docs/ops/monitoring.md` (alert setup, heartbeat schedules, Neon compute check). Item 2 (Neon usage after week one) is a post-launch task. Not covered: browser-side errors aren't alerted. |
| 2026-11-16 | 17 | Prepared in code; the account work is the Owner's. `vercel-build` runs `scripts/migrate.mts` (Neon WebSocket driver, unpooled URL when set) before `next build`; preview builds skip migrations unless `MIGRATE_PREVIEW=1` (never migrate production from an unmerged branch). `db:migrate` / `db:seed` now read `.env` only if present. At production start-up `instrumentation.register()` alerts (names only) on missing required settings, a short `SESSION_SECRET` or leftover `OWNER_SEED_*`. Orders CSV capped at 92 days (the Orders page says so instead of offering the link), so the year-long export can't hit the response limit. Step-by-step `docs/ops/deploy.md` (Neon integration, R2 buckets + custom domain, `docs/ops/r2/cors.json`, 35-day lifecycle rule on `proofs/`, scoped R2 token, Vercel plan and env table, first Owner seed, after-deploy checks). Not done here (needs accounts): the Vercel project, Neon production branch, R2 buckets/CORS/lifecycle, Pro plan + `CRON_SECRET`, monitoring URLs, privacy-notice review — those boxes stay open. |
| 2026-11-17 | 18 (prep) | Admin › Kiosk QR code (`/admin/qr`): a printable card with the shop name, a QR code (`qrcode` package, error correction M) opening the Kiosk, "Scan to order" and the address; prints without the Admin menu. The code points to `SITE_URL`, else the address the Admin is open on, and warns if that's localhost or a private network address. Checked on a local production build (screen + print screenshots). Not checked: scanning the printed code with a phone — do that once on the real domain before printing a batch. |
| 2026-11-17 | 17 (change) | Images move from Cloudflare R2 to Neon Object Storage (Owner's decision: one vendor). Same S3 adapter, now `src/storage/s3.ts` (`objectStorage`): `STORAGE_ENDPOINT`/`STORAGE_REGION`/key/bucket settings (not `AWS_*`, which Vercel reserves), path-style URLs, checksums only when required (presigned PUTs break otherwise). Public images are served from `<endpoint>/<public bucket>/<key>`, so `R2_PUBLIC_URL` is gone. Neon sets CORS through the S3 API only: `npm run storage:cors` (`scripts/storage-cors.mts`) applies the PUT rule for `SITE_URL` plus any extra origins. Neon stores lifecycle rules but doesn't run them, so the purge cron now also deletes `proofs/` objects older than 35 days (`Storage.deleteOlderThan`). Storage is branch-scoped: `STORAGE_*` go on Production only; previews need a dev branch's endpoint and key. Not verified (no Neon project yet): any call against real Neon storage, whether it enforces the signed content-length, and how long soft-deleted proofs stay recoverable. |
