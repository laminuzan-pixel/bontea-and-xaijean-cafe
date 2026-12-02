CREATE TYPE "public"."category_section" AS ENUM('drinks', 'food');--> statement-breakpoint
ALTER TABLE "category" ADD COLUMN "section" "category_section" DEFAULT 'drinks' NOT NULL;