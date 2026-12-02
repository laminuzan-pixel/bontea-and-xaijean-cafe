CREATE TYPE "public"."actor_kind" AS ENUM('staff', 'customer', 'system');--> statement-breakpoint
CREATE TYPE "public"."channel" AS ENUM('kiosk', 'counter');--> statement-breakpoint
CREATE TYPE "public"."fulfillment" AS ENUM('pickup', 'delivery');--> statement-breakpoint
CREATE TYPE "public"."option_group_kind" AS ENUM('size', 'single', 'multi');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('new', 'brewing', 'ready', 'out_for_delivery', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'qr_transfer');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('unpaid', 'paid');--> statement-breakpoint
CREATE TYPE "public"."proof_review" AS ENUM('submitted', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."refund_status" AS ENUM('due', 'sent');--> statement-breakpoint
CREATE TABLE "activation_code" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "activation_code_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"codeHash" text NOT NULL,
	"label" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"usedAt" timestamp with time zone,
	CONSTRAINT "activation_code_codeHash_unique" UNIQUE("codeHash")
);
--> statement-breakpoint
CREATE TABLE "branch" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "branch_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"vatRegistered" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "category" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "category_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_counter" (
	"branchId" integer NOT NULL,
	"date" date NOT NULL,
	"lastNumber" integer NOT NULL,
	CONSTRAINT "daily_counter_branchId_date_pk" PRIMARY KEY("branchId","date")
);
--> statement-breakpoint
CREATE TABLE "delivery_zone" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "delivery_zone_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"fee" integer DEFAULT 0 NOT NULL,
	"minimum" integer,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drink" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "drink_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"categoryId" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"photoKey" text,
	"featured" boolean DEFAULT false NOT NULL,
	"soldOut" boolean DEFAULT false NOT NULL,
	"archived" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drink_option_group" (
	"drinkId" integer NOT NULL,
	"groupId" integer NOT NULL,
	CONSTRAINT "drink_option_group_drinkId_groupId_pk" PRIMARY KEY("drinkId","groupId")
);
--> statement-breakpoint
CREATE TABLE "drink_size_price" (
	"drinkId" integer NOT NULL,
	"sizeOptionId" integer NOT NULL,
	"price" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "drink_size_price_drinkId_sizeOptionId_pk" PRIMARY KEY("drinkId","sizeOptionId")
);
--> statement-breakpoint
CREATE TABLE "opening_hours" (
	"weekday" smallint PRIMARY KEY NOT NULL,
	"opens" time NOT NULL,
	"closes" time NOT NULL
);
--> statement-breakpoint
CREATE TABLE "option" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "option_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"groupId" integer NOT NULL,
	"name" text NOT NULL,
	"extraPrice" integer DEFAULT 0 NOT NULL,
	"soldOut" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "option_group" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "option_group_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"kind" "option_group_kind" NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"branchId" integer NOT NULL,
	"orderNumber" integer NOT NULL,
	"orderDate" date NOT NULL,
	"publicToken" text NOT NULL,
	"channel" "channel" NOT NULL,
	"fulfillment" "fulfillment" NOT NULL,
	"status" "order_status" NOT NULL,
	"paymentStatus" "payment_status" NOT NULL,
	"paymentMethod" "payment_method" NOT NULL,
	"customerName" text NOT NULL,
	"phone" text,
	"address" text,
	"landmark" text,
	"deliveryZoneId" integer,
	"deliveryZoneName" text,
	"deliveryFee" integer DEFAULT 0 NOT NULL,
	"riderName" text,
	"subtotal" integer DEFAULT 0 NOT NULL,
	"discount" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"seniorPwdName" text,
	"seniorPwdId" text,
	"dineIn" boolean DEFAULT false NOT NULL,
	"placedAt" timestamp with time zone NOT NULL,
	"placedByStaffId" integer,
	"cancelReason" text,
	"cancelledByStaffId" integer,
	"refundStatus" "refund_status",
	CONSTRAINT "order_publicToken_unique" UNIQUE("publicToken"),
	CONSTRAINT "order_branchId_orderDate_orderNumber_unique" UNIQUE("branchId","orderDate","orderNumber")
);
--> statement-breakpoint
CREATE TABLE "order_event" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"orderId" integer NOT NULL,
	"from" text,
	"to" text NOT NULL,
	"actor" "actor_kind" NOT NULL,
	"staffId" integer,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_line" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_line_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"orderId" integer NOT NULL,
	"drinkId" integer,
	"drinkName" text NOT NULL,
	"sizeName" text NOT NULL,
	"unitPrice" integer DEFAULT 0 NOT NULL,
	"quantity" integer NOT NULL,
	"lineTotal" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_line_option" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_line_option_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"orderLineId" integer NOT NULL,
	"groupName" text NOT NULL,
	"optionName" text NOT NULL,
	"price" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owner" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "owner_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"email" text NOT NULL,
	"passwordHash" text NOT NULL,
	CONSTRAINT "owner_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "payment_proof" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "payment_proof_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"orderId" integer NOT NULL,
	"objectKey" text,
	"review" "proof_review" DEFAULT 'submitted' NOT NULL,
	"rejectReason" text,
	"reviewedByStaffId" integer,
	"reviewedAt" timestamp with time zone,
	"uploadedAt" timestamp with time zone NOT NULL,
	"purgedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "payment_qr" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "payment_qr_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"label" text NOT NULL,
	"imageKey" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shift" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shift_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"staffId" integer NOT NULL,
	"deviceId" integer NOT NULL,
	"startedAt" timestamp with time zone NOT NULL,
	"endedAt" timestamp with time zone,
	"countedCash" integer,
	"expectedCash" integer
);
--> statement-breakpoint
CREATE TABLE "shop_device" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shop_device_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"label" text NOT NULL,
	"tokenHash" text NOT NULL,
	"activatedAt" timestamp with time zone NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"failedPinCount" integer DEFAULT 0 NOT NULL,
	"lockedUntil" timestamp with time zone,
	CONSTRAINT "shop_device_tokenHash_unique" UNIQUE("tokenHash")
);
--> statement-breakpoint
CREATE TABLE "shop_state" (
	"branchId" integer PRIMARY KEY NOT NULL,
	"kioskPaused" boolean DEFAULT false NOT NULL,
	"pausedByStaffId" integer,
	"pausedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "staff" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "staff_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"pinHash" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "daily_counter" ADD CONSTRAINT "daily_counter_branchId_branch_id_fk" FOREIGN KEY ("branchId") REFERENCES "public"."branch"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drink" ADD CONSTRAINT "drink_categoryId_category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drink_option_group" ADD CONSTRAINT "drink_option_group_drinkId_drink_id_fk" FOREIGN KEY ("drinkId") REFERENCES "public"."drink"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drink_option_group" ADD CONSTRAINT "drink_option_group_groupId_option_group_id_fk" FOREIGN KEY ("groupId") REFERENCES "public"."option_group"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drink_size_price" ADD CONSTRAINT "drink_size_price_drinkId_drink_id_fk" FOREIGN KEY ("drinkId") REFERENCES "public"."drink"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drink_size_price" ADD CONSTRAINT "drink_size_price_sizeOptionId_option_id_fk" FOREIGN KEY ("sizeOptionId") REFERENCES "public"."option"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "option" ADD CONSTRAINT "option_groupId_option_group_id_fk" FOREIGN KEY ("groupId") REFERENCES "public"."option_group"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_branchId_branch_id_fk" FOREIGN KEY ("branchId") REFERENCES "public"."branch"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_deliveryZoneId_delivery_zone_id_fk" FOREIGN KEY ("deliveryZoneId") REFERENCES "public"."delivery_zone"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_placedByStaffId_staff_id_fk" FOREIGN KEY ("placedByStaffId") REFERENCES "public"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_cancelledByStaffId_staff_id_fk" FOREIGN KEY ("cancelledByStaffId") REFERENCES "public"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_orderId_order_id_fk" FOREIGN KEY ("orderId") REFERENCES "public"."order"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_staffId_staff_id_fk" FOREIGN KEY ("staffId") REFERENCES "public"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_orderId_order_id_fk" FOREIGN KEY ("orderId") REFERENCES "public"."order"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_drinkId_drink_id_fk" FOREIGN KEY ("drinkId") REFERENCES "public"."drink"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_line_option" ADD CONSTRAINT "order_line_option_orderLineId_order_line_id_fk" FOREIGN KEY ("orderLineId") REFERENCES "public"."order_line"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_proof" ADD CONSTRAINT "payment_proof_orderId_order_id_fk" FOREIGN KEY ("orderId") REFERENCES "public"."order"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_proof" ADD CONSTRAINT "payment_proof_reviewedByStaffId_staff_id_fk" FOREIGN KEY ("reviewedByStaffId") REFERENCES "public"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_staffId_staff_id_fk" FOREIGN KEY ("staffId") REFERENCES "public"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_deviceId_shop_device_id_fk" FOREIGN KEY ("deviceId") REFERENCES "public"."shop_device"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_state" ADD CONSTRAINT "shop_state_branchId_branch_id_fk" FOREIGN KEY ("branchId") REFERENCES "public"."branch"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_state" ADD CONSTRAINT "shop_state_pausedByStaffId_staff_id_fk" FOREIGN KEY ("pausedByStaffId") REFERENCES "public"."staff"("id") ON DELETE no action ON UPDATE no action;