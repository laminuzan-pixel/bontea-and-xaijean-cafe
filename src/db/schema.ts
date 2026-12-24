import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

// Money columns are integer centavos. Timestamps are timestamptz.
const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const at = () => timestamp({ withTimezone: true, mode: "date" });
const money = () => integer().notNull().default(0);

// ── Shop ──────────────────────────────────────────────────────────────

export const branch = pgTable("branch", {
  id: id(),
  name: text().notNull(),
  address: text().notNull().default(""),
  vatRegistered: boolean().notNull().default(false),
});

export const deliveryZone = pgTable("delivery_zone", {
  id: id(),
  name: text().notNull(),
  fee: money(),
  minimum: integer(), // centavos; null = no minimum
  active: boolean().notNull().default(true),
});

export const paymentQr = pgTable("payment_qr", {
  id: id(),
  label: text().notNull(),
  imageKey: text().notNull(),
  sort: integer().notNull().default(0),
});

export const openingHours = pgTable("opening_hours", {
  weekday: smallint().primaryKey(), // 0 = Sunday … 6 = Saturday, Manila time
  opens: time().notNull(),
  closes: time().notNull(),
});

export const shopState = pgTable("shop_state", {
  branchId: integer().primaryKey().references(() => branch.id),
  kioskPaused: boolean().notNull().default(false),
  pausedByStaffId: integer().references(() => staff.id),
  pausedAt: at(),
});

// ── Menu ──────────────────────────────────────────────────────────────

/** The top level of the menu: every category sits under Drinks or Food. */
export const categorySection = pgEnum("category_section", ["drinks", "food"]);

export const category = pgTable("category", {
  id: id(),
  name: text().notNull(),
  section: categorySection().notNull().default("drinks"),
  sort: integer().notNull().default(0),
  /** Category defaults: the Size names a new Menu item here starts with (prices left blank). */
  defaultSizes: text().array().notNull().default(sql`'{}'::text[]`),
});

export const drink = pgTable("drink", {
  id: id(),
  categoryId: integer().notNull().references(() => category.id),
  name: text().notNull(),
  description: text().notNull().default(""),
  photoKey: text(),
  featured: boolean().notNull().default(false),
  soldOut: boolean().notNull().default(false),
  archived: boolean().notNull().default(false),
});

export const optionGroupKind = pgEnum("option_group_kind", ["size", "single", "multi"]);

export const optionGroup = pgTable("option_group", {
  id: id(),
  name: text().notNull(),
  kind: optionGroupKind().notNull(),
  required: boolean().notNull().default(false),
  /** Off = hidden from the Kiosk and POS for every Drink, keeping each Drink's switch and each Option's Sold out. */
  active: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
});

export const option = pgTable("option", {
  id: id(),
  groupId: integer().notNull().references(() => optionGroup.id),
  name: text().notNull(),
  extraPrice: money(),
  soldOut: boolean().notNull().default(false),
  sort: integer().notNull().default(0),
});

/** Price of a Drink in one Size; `sizeOptionId` is an Option in the size-kind group. */
export const drinkSizePrice = pgTable(
  "drink_size_price",
  {
    drinkId: integer().notNull().references(() => drink.id),
    sizeOptionId: integer().notNull().references(() => option.id),
    price: money(),
  },
  (t) => [primaryKey({ columns: [t.drinkId, t.sizeOptionId] })],
);

/** An Option group switched on for a Drink (row present = on). */
export const drinkOptionGroup = pgTable(
  "drink_option_group",
  {
    drinkId: integer().notNull().references(() => drink.id),
    groupId: integer().notNull().references(() => optionGroup.id),
  },
  (t) => [primaryKey({ columns: [t.drinkId, t.groupId] })],
);

/** Category defaults: an Option group a new Menu item in the Category starts with switched on (never a size group). */
export const categoryOptionGroup = pgTable(
  "category_option_group",
  {
    categoryId: integer().notNull().references(() => category.id),
    groupId: integer().notNull().references(() => optionGroup.id),
  },
  (t) => [primaryKey({ columns: [t.categoryId, t.groupId] })],
);

// ── Access ────────────────────────────────────────────────────────────

export const owner = pgTable("owner", {
  id: id(),
  email: text().notNull().unique(),
  passwordHash: text().notNull(),
});

export const staff = pgTable("staff", {
  id: id(),
  name: text().notNull(),
  pinHash: text().notNull(),
  active: boolean().notNull().default(true),
});

export const shopDevice = pgTable("shop_device", {
  id: id(),
  label: text().notNull(),
  tokenHash: text().notNull().unique(),
  activatedAt: at().notNull(),
  active: boolean().notNull().default(true),
  /** The Kiosk tablet: Customers order on it in the shop, so it never takes a PIN. */
  kiosk: boolean().notNull().default(false),
  failedPinCount: integer().notNull().default(0),
  lockedUntil: at(),
});

export const activationCode = pgTable("activation_code", {
  id: id(),
  codeHash: text().notNull().unique(),
  label: text().notNull(), // becomes the Shop device's label
  expiresAt: at().notNull(),
  usedAt: at(),
});

export const shift = pgTable("shift", {
  id: id(),
  staffId: integer().notNull().references(() => staff.id),
  deviceId: integer().notNull().references(() => shopDevice.id),
  startedAt: at().notNull(),
  endedAt: at(),
  countedCash: integer(),
  expectedCash: integer(),
});

// ── Orders ────────────────────────────────────────────────────────────

export const channel = pgEnum("channel", ["kiosk", "kiosk_tablet", "counter"]);
export const fulfillment = pgEnum("fulfillment", ["pickup", "delivery"]);
export const orderStatus = pgEnum("order_status", [
  "new",
  "brewing",
  "ready",
  "out_for_delivery",
  "completed",
  "cancelled",
]);
export const paymentStatus = pgEnum("payment_status", ["unpaid", "paid"]);
export const paymentMethod = pgEnum("payment_method", ["cash", "qr_transfer"]);
export const refundStatus = pgEnum("refund_status", ["due", "sent"]);
export const proofReview = pgEnum("proof_review", ["submitted", "approved", "rejected"]);
export const actorKind = pgEnum("actor_kind", ["staff", "customer", "system"]);

/** Order number per Branch per Manila day; bumped in the same transaction as the Order insert. */
export const dailyCounter = pgTable(
  "daily_counter",
  {
    branchId: integer().notNull().references(() => branch.id),
    date: date().notNull(),
    lastNumber: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.branchId, t.date] })],
);

// Postgres does not index foreign keys, so the child tables below index the Order (or line) they hang off.
// Every name/price below is a snapshot taken at placement, never joined back to the menu.
export const order = pgTable(
  "order",
  {
    id: id(),
    branchId: integer().notNull().references(() => branch.id),
    orderNumber: integer().notNull(),
    orderDate: date().notNull(), // Manila date the Order number belongs to
    publicToken: text().notNull().unique(),
    channel: channel().notNull(),
    fulfillment: fulfillment().notNull(),
    status: orderStatus().notNull(),
    paymentStatus: paymentStatus().notNull(),
    paymentMethod: paymentMethod().notNull(),
    customerName: text().notNull(),
    phone: text(),
    address: text(),
    landmark: text(),
    deliveryZoneId: integer().references(() => deliveryZone.id),
    deliveryZoneName: text(),
    deliveryFee: money(),
    riderName: text(),
    subtotal: money(),
    discount: money(),
    total: money(),
    seniorPwdName: text(),
    seniorPwdId: text(),
    dineIn: boolean().notNull().default(false),
    placedAt: at().notNull(),
    placedByStaffId: integer().references(() => staff.id),
    cancelReason: text(),
    cancelledByStaffId: integer().references(() => staff.id),
    refundStatus: refundStatus(),
    // Which Shift took the money and which handed it back: End-of-shift expected cash is counted from these.
    paidShiftId: integer().references(() => shift.id),
    cancelledShiftId: integer().references(() => shift.id),
  },
  (t) => [
    unique().on(t.branchId, t.orderDate, t.orderNumber),
    index("order_date_idx").on(t.orderDate), // reports filter by date
    index("order_status_idx").on(t.status), // Order board and auto-cancel: open Orders are a small slice
    index("order_placed_at_idx").on(t.placedAt), // Bestsellers window
    index("order_paid_shift_idx").on(t.paidShiftId), // End of shift: cash taken in this Shift
    index("order_cancelled_shift_idx").on(t.cancelledShiftId), // End of shift: cash handed back in this Shift
    index("order_refund_due_idx").on(t.placedAt).where(sql`${t.refundStatus} = 'due'`), // Sales "Needs you": a few rows
  ],
);

export const orderLine = pgTable(
  "order_line",
  {
    id: id(),
    orderId: integer().notNull().references(() => order.id),
    drinkId: integer().references(() => drink.id), // for Bestsellers/reports grouping only
    drinkName: text().notNull(),
    sizeName: text().notNull(),
    unitPrice: money(),
    quantity: integer().notNull(),
    lineTotal: money(),
    seniorPwd: boolean().notNull().default(false), // the Senior/PWD holder's own Drink: the discount applies to these lines only
  },
  (t) => [index("order_line_order_idx").on(t.orderId)],
);

export const orderLineOption = pgTable(
  "order_line_option",
  {
    id: id(),
    orderLineId: integer().notNull().references(() => orderLine.id),
    groupName: text().notNull(),
    optionName: text().notNull(),
    price: money(),
  },
  (t) => [index("order_line_option_line_idx").on(t.orderLineId)],
);

export const paymentProof = pgTable(
  "payment_proof",
  {
    id: id(),
    orderId: integer().notNull().references(() => order.id),
    objectKey: text(), // nulled by the retention purge
    review: proofReview().notNull().default("submitted"),
    rejectReason: text(),
    reviewedByStaffId: integer().references(() => staff.id),
    reviewedAt: at(),
    uploadedAt: at().notNull(),
    purgedAt: at(),
  },
  (t) => [index("payment_proof_order_idx").on(t.orderId)],
);

/** Audit trail: one row per Order transition, with who did it. */
export const orderEvent = pgTable(
  "order_event",
  {
    id: id(),
    orderId: integer().notNull().references(() => order.id),
    from: text(),
    to: text().notNull(),
    actor: actorKind().notNull(),
    staffId: integer().references(() => staff.id),
    at: at().notNull(),
  },
  (t) => [index("order_event_order_idx").on(t.orderId)],
);

// ── Limits ────────────────────────────────────────────────────────────

/** How many times a key (say, Owner sign-in from one address) was tried in its current window. */
export const attemptLimit = pgTable("attempt_limit", {
  key: text().primaryKey(),
  count: integer().notNull(),
  resetAt: at().notNull(),
});
