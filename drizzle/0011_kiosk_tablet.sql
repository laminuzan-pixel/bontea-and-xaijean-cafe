ALTER TYPE "public"."channel" ADD VALUE 'kiosk_tablet' BEFORE 'counter';--> statement-breakpoint
ALTER TABLE "shop_device" ADD COLUMN "kiosk" boolean DEFAULT false NOT NULL;