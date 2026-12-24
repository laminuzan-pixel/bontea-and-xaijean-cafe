# Spec 0001 — Milk Tea Shop v1 (Kiosk, Staff app, Admin)

**Status:** ready-for-agent
**Glossary:** `CONTEXT.md` — every capitalised term below is defined there.
**Decisions:** `docs/adr/0001-neon-with-polling-not-firestore.md`
**Design:** Claude Design canvas "Milk Tea Shop — Design Direction" (Direction page: look and screens; Prototype page: clickable order flow).

## Problem Statement

A single milk tea shop takes every Order by hand at the counter. Customers who want to order from home or skip the line have no way to do it, walk-in rushes slow the counter down, Staff track which Order is Brewing or Ready from memory and paper, and the Owner has no reliable view of the day's sales, cash vs e-wallet takings, or which Drinks sell. Anything that replaces this must not add steps: every Staff flow has to finish in 1–3 steps, or it will be slower than what they do today. The Kiosk checkout is the one exception: four short guided steps (Your cart, Pickup or Delivery, Your details, Payment), chosen in the 2026-11 redesign so each screen asks one thing.

## Solution

One web app with three surfaces sharing one database:

- **Kiosk** — Customers open a link or QR code on their own phone, pick a Drink, customize it, and check out (Pickup or Delivery; Cash at the counter or QR transfer with a Payment proof). No account. They follow the Order on a live order page.
- **Staff app** — on activated Shop devices, Staff sign in with a PIN. **Take order (POS)** rings up walk-ins in three taps (a Drink, Add to order, payment); the **Order board** shows every open Order by Order status, where Staff check Payment proofs, mark cash payments, move Orders forward, cancel, mark Refunds, pause the Kiosk, and mark Drinks Sold out.
- **Admin** — the Owner manages the menu (with photos), Staff and PINs, Shop devices, Delivery Areas, payment QR codes, Opening hours and the VAT setting, and reads sales reports and End-of-shift summaries.

Screens update by polling every few seconds (ADR 0001). Drink photos and Payment proofs are stored in Neon Object Storage; everything else lives in Neon Postgres.

## User Stories

### Customer — browsing and ordering

1. As a Customer, I want to open the Kiosk from a link or QR code without installing anything, so that I can order straight away.
2. As a Customer, I want to order without creating an account, so that ordering takes no setup.
3. As a Customer, I want to see Drinks grouped by category with photos and starting prices, so that I can choose quickly.
4. As a Customer, I want a Bestsellers row at the top, so that I can pick a popular Drink without browsing.
5. As a Customer, I want to search Drinks by name, so that I can find one I already know.
6. As a Customer, I want Sold out Drinks and Add-ons to be clearly marked and not orderable, so that I don't order something the shop can't make.
7. As a Customer, I want to choose Size, Sugar level, Ice level and Add-ons on one screen, so that customizing is one step.
8. As a Customer, I want only the Option groups that apply to a Drink to appear, so that I'm not offered choices that don't make sense (e.g. sugar level on a coffee).
9. As a Customer, I want the price to update as I choose Size and Add-ons, so that I know what I'll pay before adding to the cart.
10. As a Customer, I want to add several Drinks to one cart, so that I can order for a group in one Order.
11. As a Customer, I want my cart to survive leaving the browser (e.g. switching to my e-wallet app), so that I don't lose it while paying.
12. As a Customer, I want to remove an item from my cart at checkout, so that I can fix mistakes without starting over.
13. As a Customer, I want to give only my first name, so that staff can call my Order without me sharing more.
14. As a Customer, I want to choose Pickup or Delivery at checkout, so that I can get my Order the way that suits me.
15. As a Customer, I want to pick my Delivery Area from a list and immediately see its Delivery fee, so that I know the full cost upfront.
16. As a Customer, I want to be told if my Order is below the minimum for my Delivery Area, so that I can add more instead of being rejected later.
17. As a Customer, I want to enter my address, landmark and phone number for Delivery, so that the Rider can find me.
18. As a Customer choosing Pickup, I want to pay Cash at the counter, so that I can order without an e-wallet.
19. As a Customer, I want to pay by QR transfer, seeing the shop's QR code and the exact amount to send, so that I pay the right amount the first time.
20. As a Customer with several e-wallets, I want to choose which of the shop's QR codes to use, so that I can pay from the app I have.
21. As a Customer, I want to upload my Payment proof in checkout's Payment step, so that ordering and paying happen in one guided flow (four steps: Your cart, Pickup or Delivery, Your details, Payment).
22. As a Customer, I want the Place order button to tell me what's still missing, so that I'm never stuck guessing.
23. As a Customer, I want a short privacy notice at checkout, so that I know how my phone and address are used.
24. As a Customer, I want to see a "closed" screen with the next opening time outside Opening hours, so that I don't place an Order that won't be made.
25. As a Customer, I want to see a friendly "paused" screen when the Kiosk is paused, so that I know to try again shortly.

### Customer — after ordering

26. As a Customer, I want a large Order number after placing an Order, so that I can show it at the counter.
27. As a Customer, I want my order page to update by itself from Received to Brewing to Ready, so that I know when to collect without refreshing.
28. As a Customer paying Cash for Pickup, I want my order page to tell me to pay at the counter first, so that I understand why brewing hasn't started.
29. As a Customer who paid by QR transfer, I want to see that my Payment proof is being checked, so that I know the shop received it.
30. As a Customer whose Payment proof was rejected, I want to see the reason and upload a new proof, so that I can fix it without reordering.
31. As a Customer, I want to know that an unpaid Order cancels after 30 minutes, so that I'm not surprised when it does.
32. As a Customer, I want to cancel my Order myself while it is still Unpaid, so that I don't have to message the shop.
33. As a Customer with a Delivery Order, I want to see when it's Out for delivery, so that I know it's on the way.
34. As a Customer, I want a "Your orders" button on the Kiosk on the same phone, so that I can get back to my Order after closing the page.
35. As a Customer, I want a shareable link to my order page, so that I can open it on another device.
36. As a Customer, I want to see my Order slip (items, options, total, payment), so that I have a record of what I ordered.

### Staff — access and shifts

37. As Staff, I want to sign in with my 4-digit PIN on a Shop device, so that starting a Shift takes seconds.
38. As Staff, I want the Staff app to stay signed in for my whole Shift, so that I'm not re-entering my PIN during a rush.
39. As Staff, I want a Switch staff button that only asks for a PIN, so that a colleague can take over the counter instantly.
40. As Staff, I want every Order and action to record who did it, so that mistakes can be traced fairly.
41. As the shop, I want the Staff app to reject PINs on devices that aren't activated Shop devices, so that someone with the link can't get in.
42. As the shop, I want a Shop device to lock for a few minutes after 5 wrong PINs, so that PINs can't be guessed.
43. As Staff, I want to tap End shift and enter the cash I counted, so that the End-of-shift summary shows expected cash, counted cash and the difference.

### Staff — POS

44. As Staff, I want a Drink to open with the usual options already picked, so that I can set Size, Sugar level, Ice level and Add-ons before adding it, or add it as is with one more tap (common Orders take 3 taps).
45. As Staff, I want to change a line's Size, Sugar level, Ice level and Add-ons when a walk-in asks, so that I can still customize.
46. As Staff, I want to change a line's quantity or remove it, so that I can fix the ticket.
47. As Staff, I want to choose Take-out or Dine-in, so that the bar knows how to serve it.
48. As Staff, I want to apply the Senior/PWD discount and record the holder's name and ID number, so that the shop follows the law and has a record.
49. As Staff, I want to finish a walk-in Order by tapping Cash or QR transfer, so that payment is one tap.
50. As Staff, I want a counter Order to go straight to Brewing once paid, so that the bar sees it immediately.
51. As Staff, I want to search the POS menu, so that I can find a Drink fast.
52. As Staff, I want to mark a Drink or Add-on Sold out (and back) from the Staff app, so that the Kiosk stops selling it without calling the Owner.

### Staff — Order board

53. As Staff, I want every open Order in columns by Order status (New, Brewing, Ready, Out for delivery), so that I can see the whole queue at a glance.
54. As Staff, I want each Order card to show every Drink and its options in large text, so that the bar can make it straight from the card.
55. As Staff, I want each card to show the Channel, Fulfillment, Customer name, Payment method, Payment status and how long ago it was placed, so that I know what to do with it.
56. As Staff, I want a sound and a visual flash when a new Kiosk Order arrives, so that I don't miss it during a rush.
57. As Staff, I want to open a Payment proof and Approve it in one tap, so that the Order becomes Paid and moves to Brewing.
58. As Staff, I want to Reject a Payment proof with a reason from a short list, so that the Customer knows what to fix.
59. As Staff, I want to Mark paid when a Kiosk Customer pays Cash at the counter, so that their Order moves to Brewing.
60. As Staff, I want one button to move an Order to its next Order status, so that updating takes a single tap.
61. As Staff, I want Pickup Orders to go Ready → Completed and Delivery Orders to go Ready → Out for delivery → Completed, so that the board matches what actually happens.
62. As Staff, I want to record the Rider's name when marking Out for delivery, so that we know who has the Order.
63. As Staff, I want to cancel an open Order with a reason, so that mistakes and no-shows leave the board.
64. As Staff, I want cancelling an Order already Paid by QR transfer to flag a Refund as due, so that we don't forget to send the money back.
65. As Staff, I want to mark a Refund as sent, so that reports and cash checks stay correct.
66. As Staff, I want to pause and resume Kiosk orders from the Order board, so that we can catch up during a rush.
67. As Staff, I want a list of today's Completed and Cancelled Orders, so that I can answer "where's my order?" questions.
68. As Staff, I want to view and print an Order slip, so that a Customer who asks for one can have it.
69. As Staff, I want the Order board to be usable on a second tablet at the bar, so that the barista doesn't need the POS.

### Owner — access

70. As the Owner, I want to sign in to the Admin with email and password, so that only I can manage the shop.
71. As the Owner, I want to activate a Shop device by entering a one-time code on it, so that only the shop's tablets run the Staff app.
72. As the Owner, I want to see and deactivate Shop devices, so that a lost tablet can't be used.

### Owner — menu

73. As the Owner, I want to create, edit and archive Drinks with a name, description, category and photo, so that the menu stays current.
74. As the Owner, I want to upload a Drink photo, so that the Kiosk sells with real pictures.
75. As the Owner, I want to set a price per Size for each Drink, so that Large costs more than Regular.
76. As the Owner, I want to define Option groups (Size, Sugar level, Ice level, Add-ons) once and switch them on per Drink, so that I don't re-enter the same choices for every Drink.
77. As the Owner, I want to set an extra price on an Option, so that Add-ons are charged correctly.
78. As the Owner, I want to create and order categories, so that the Kiosk and POS menus are grouped sensibly.
79. As the Owner, I want to mark a Drink Featured, so that a new Drink shows in Bestsellers before it has sales.
80. As the Owner, I want to mark Drinks and Add-ons Sold out, so that they can't be ordered.
81. As the Owner, I want price changes to apply only to new Orders, so that past sales reports don't change.

### Owner — staff and settings

82. As the Owner, I want to add Staff with a name and PIN, so that they can use the Staff app.
83. As the Owner, I want to reset a Staff PIN or deactivate a Staff member, so that people who leave lose access.
84. As the Owner, I want to set Opening hours per day of the week (a closing time before the opening time runs past midnight), so that the Kiosk only takes Orders when we're open.
85. As the Owner, I want to manage Delivery Areas with a fee and optional minimum Order, so that delivery pricing matches distance.
86. As the Owner, I want to upload up to 3 payment QR codes with labels, so that Customers can pay from GCash, Maya or a bank.
87. As the Owner, I want to set whether the shop is VAT-registered, so that Order slips and the Senior/PWD discount are calculated correctly.
88. As the Owner, I want to set the shop name and branch details shown on the Kiosk and Order slips, so that the app carries our identity.

### Owner — reports

89. As the Owner, I want today's gross sales, number of Orders, cups and average Order value, so that I know how the day is going.
90. As the Owner, I want to switch reports between today, 7 days, 30 days and a custom range, so that I can compare periods.
91. As the Owner, I want sales by hour, so that I can plan staffing around peaks.
92. As the Owner, I want sales split by Channel (Kiosk vs Counter), so that I know whether online ordering pays off.
93. As the Owner, I want sales split by Payment method (Cash vs QR transfer), so that I can reconcile the drawer and e-wallets.
94. As the Owner, I want top-selling Drinks by cups and revenue, so that I know what to promote or drop.
95. As the Owner, I want Senior/PWD discount totals with the recorded IDs, so that I have them for compliance.
96. As the Owner, I want Refunds listed separately and excluded from sales, so that totals reflect money actually kept.
97. As the Owner, I want sales per Staff member, so that I can see who handled what.
98. As the Owner, I want End-of-shift summaries with any cash difference, so that I can spot drawer problems.
99. As the Owner, I want to download any report as CSV, so that I can give it to my accountant.
100. As the Owner, I want a list of all Orders with filters (date, Channel, Order status, Payment status), so that I can look up any Order.

### Privacy and housekeeping

101. As a Customer, I want my phone number, address and Payment proof deleted 30 days after my Order is completed, so that my data isn't kept forever.
102. As the Owner, I want Payment proofs visible only to Staff and me, so that Customers' e-wallet details stay private.
103. As the Owner, I want Orders and their totals kept after personal data is removed, so that sales reports stay complete.

## Implementation Decisions

### Platform

- **Next.js (App Router, TypeScript)** — one app serving Kiosk, Staff app and Admin as three route areas; deployed on **Vercel**.
- **Neon Postgres** via its serverless driver; **Drizzle ORM** for schema and migrations (proposed — lightweight, first-class Neon support; swap only if the developer prefers Prisma).
- **Neon Object Storage** (replaced Cloudflare R2 on 2026-11-17) through its S3-compatible API. Two areas: public **menu images** (Drink photos, QR codes) served from a public URL; private **Payment proofs** uploaded with short-lived presigned PUT URLs and viewed through short-lived presigned GET URLs issued only to Staff/Owner sessions.
- **Live updates by polling** (ADR 0001): Order board ~5 s (none while closed by Opening hours, until a tap or a Staff action), Customer order page ~5 s, POS open-order list ~5 s; polling stops when the tab is hidden or the Order is Completed/Cancelled. All polling sits behind one client hook so a push service can replace it later.
- **Timezone** is Asia/Manila for "today", Order number resets, Opening hours and reports.
- **Money** is stored as integer centavos and shown in whole pesos (₱145); centavos show only when an amount has them (a Senior/PWD discount).
- All UI copy lives in one English strings module (Filipino later).

### Modules (deep modules with small interfaces)

- **Menu** — Drinks, categories, Option groups, Options, per-Size prices, Sold out, Featured. Interface: read menu for Kiosk/POS (excluding archived, flagging Sold out), Bestsellers (top 4 by cups over last 7 days ∪ Featured), Owner CRUD.
- **Pricing** — pure function: given menu snapshot, cart lines (Drink, Size, Options, quantity), Fulfillment + Delivery Area, Senior/PWD flag and VAT setting → line prices, subtotal, Delivery fee, discount, total. Used by Kiosk, POS and server; the server always recomputes and never trusts client totals.
- **Ordering** — the core. Interface (commands): `placeKioskOrder`, `ringUpCounterOrder`, `submitPaymentProof`, `approvePaymentProof`, `rejectPaymentProof`, `markPaidAtCounter`, `advanceOrder`, `cancelOrder` (Customer or Staff), `markRefundSent`, `autoCancelExpired(now)`. Queries: open Orders for the Order board, one Order for the order page (by unguessable public token), today's done list. Every command validates the transition, records the acting Staff member, and appends an Order event.
- **Shop** — settings: shop details, Opening hours, Kiosk pause, Delivery Areas, payment QR codes, VAT setting. Exposes `isAcceptingKioskOrders(now)`.
- **Access** — Owner email/password sign-in (password hashed with a slow hash, HTTP-only session cookie); Shop device activation (Owner generates a one-time code in Admin; entering it on a device stores a long-lived device token cookie); Staff PIN sign-in only on an active Shop device; 5 wrong PINs locks that device for 5 minutes; PINs stored hashed. Owner sign-in, device activation, Kiosk placement, Payment proof uploads and browser error reports are capped per caller address (`attempt_limit`).
- **Shifts** — start on PIN sign-in, switch staff, End shift with counted cash → End-of-shift summary (expected cash = Cash-paid Orders in the Shift − cash Refunds).
- **Reports** — aggregate SQL over Orders/lines/payments for the ranges and breakdowns in stories 89–100; CSV export of the same queries.
- **Storage** — thin S3 adapter: presign upload, presign download, delete, sweep old objects.
- **Jobs** — Vercel Cron: every 5 minutes `autoCancelExpired`; daily retention purge (null phone/address, delete Payment proof objects and keys, 30 days after Completed/Cancelled). `autoCancelExpired` also runs opportunistically when the Order board polls, so a missed cron run costs nothing.

### Order rules (from the Prototype page; encodes the transitions)

```
Order status:   New → Brewing → Ready → Completed            (Pickup)
                New → Brewing → Ready → Out for delivery → Completed   (Delivery)
                any open status → Cancelled
Payment status: Unpaid → Paid      (Payment proof review: Submitted → Approved | Rejected → Submitted …)

Kiosk, Cash (Pickup only):  placed New+Unpaid ──markPaidAtCounter (cash, or the counter's QR code)──▶ Brewing+Paid
Kiosk tablet (in the shop): the same, with Take-out or Dine-in instead of Pickup or Delivery
Kiosk, QR transfer:         placed New+Unpaid+proof Submitted
                              ──approve──▶ Brewing+Paid
                              ──reject(reason)──▶ New+Unpaid+proof Rejected ──re-upload──▶ Submitted
Counter (POS):              created Brewing+Paid
Kiosk & still Unpaid 30 min after placing ──autoCancel──▶ Cancelled ("Unpaid after 30 minutes")
Customer may cancel only while Unpaid; Staff may cancel any open Order (reason required)
Staff cancels a Paid QR-transfer Order ──▶ refund = due ──markRefundSent──▶ refund = sent
```

- Delivery Orders must use QR transfer; a Delivery Area minimum blocks placement.
- A Kiosk Order is accepted only when `isAcceptingKioskOrders(now)` (inside Opening hours and not paused) and every Drink/Option is available — the server rechecks at placement.
- Brewing never starts before Paid.

### Schema sketch (entities, not DDL)

- **Branch** (one row) — name, address, VAT-registered flag.
- **Category**, **Drink** (category, name, description, photo key, featured, sold out, archived), **DrinkSizePrice** (drink, size, price).
- **OptionGroup** (name, kind: size/single/multi, required), **Option** (group, name, extra price, sold out), **DrinkOptionGroup** (drink ↔ group, enabled).
- **DeliveryZone** (name, fee, minimum, active). **PaymentQr** (label, image key, sort). **OpeningHours** (weekday, opens, closes). **ShopState** (kiosk paused, paused by, at).
- **Owner** (email, password hash). **Staff** (name, PIN hash, active). **ShopDevice** (label, token hash, activated at, active, failed PIN count, locked until). **ActivationCode** (code hash, expires).
- **Shift** (staff, device, started, ended, counted cash, expected cash).
- **DailyCounter** (branch, date, last number) — incremented atomically in the same transaction that inserts the Order, so concurrent Orders never share an Order number.
- **Order** (branch, Order number + date, public token, Channel, Fulfillment, Order status, Payment status, Payment method, Customer name, phone, address, landmark, Delivery Area + fee snapshot, Rider name, subtotal, discount, total, Senior/PWD holder name + ID, dine-in/take-out, placed at, placed by Staff, cancel reason, cancelled by, refund status) — prices are **snapshotted**, never joined back to the menu.
- **OrderLine** (order, Drink name + size + unit price snapshot, quantity, line total) and **OrderLineOption** (option name + price snapshot).
- **PaymentProof** (order, object key, review status, reject reason, reviewed by/at, uploaded at, purged at).
- **OrderEvent** (order, from/to status, actor Staff/Customer/system, at) — the audit trail behind "who did it".

### API shape

- Kiosk and Staff/Admin mutations are server actions / route handlers calling the module commands above; the browser never writes to Postgres or object storage directly except the presigned upload.
- The Customer order page is addressed by an unguessable public token, not the Order number.

## Testing Decisions

- **Good tests** exercise behaviour through a module's public interface and assert on outcomes a user would notice (Order status, Payment status, totals, report numbers, what the board/Kiosk query returns) — never on internal helpers, SQL text or component structure.
- **Primary seam: the Ordering/Shop/Reports module commands and queries, run against a real Postgres** (a throwaway Neon branch in CI, or local Postgres), with two injected dependencies: a **clock** (for auto-cancel, Opening hours, daily Order number reset, retention) and a **storage** fake (for Payment proofs). Tests follow the Prototype's scenarios: cash Kiosk Order paid at counter; QR proof approved; proof rejected then re-uploaded; 30-minute auto-cancel; customer cancel only while Unpaid; staff cancel of a Paid QR Order creates a due Refund; Delivery forced to QR and blocked below zone minimum; Kiosk closed/paused rejects placement; Sold out rejects placement; concurrent placements get distinct Order numbers; Order number resets at Manila midnight; price edits don't change past Orders; reports exclude Refunds and split Cash/QR correctly; End-of-shift expected cash.
- **Pricing** is pure and is covered through the Ordering tests above (plus a small table of Senior/PWD × VAT cases), not tested separately unless it grows.
- **Access**: PIN rejected on non-activated device; lockout after 5 failures; Owner-only routes reject Staff sessions.
- **One end-to-end smoke test** (Playwright) for the 3-step Kiosk flow and the 2-step POS flow, to guard the step-count promise.
- **Prior art:** none — the repo is empty; these become the reference tests.

## Out of Scope

- Online payment processing (PayMongo/Xendit) — QR transfer + Payment proof instead.
- Customer accounts, loyalty, order history beyond the device.
- SMS or push notifications.
- Official BIR receipts / accredited POS — Order slip only.
- Promos and vouchers (only the Senior/PWD discount).
- Ingredient-level inventory, recipes and low-stock alerts (Sold out switch only).
- Scheduled / order-ahead Orders.
- Multiple Branches (data carries a Branch, UI assumes one).
- Rider app, live Rider tracking, cash on delivery, third-party delivery booking.
- Cup-sticker / kitchen printers.
- Filipino translation (structure only).
- Push-based realtime (polling only, per ADR 0001).

## Further Notes

- **Owner seed account:** the email and password provided during planning are a **development-only** seed in the example environment file, never committed with real values; the production Owner must set a strong password before launch.
- **Senior/PWD simplification:** v1 applies the discount to the whole Order for one holder; Staff split the ticket when a group has one senior. Revisit if the shop needs per-line discounts.
- **Neon compute:** polling keeps compute awake during Opening hours — confirm the Neon plan's compute allowance before launch.
- **Step-count budget:** Kiosk = pick → customize → check out; POS = tap tile(s) → pay. Any new feature that adds a screen to these flows needs an explicit decision.
- **Tracking:** this spec is mirrored as a GitHub issue labelled `ready-for-agent`; this file stays the source of truth.
