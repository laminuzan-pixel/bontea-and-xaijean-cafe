ALTER TABLE "order" ADD COLUMN "paidShiftId" integer;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "cancelledShiftId" integer;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_paidShiftId_shift_id_fk" FOREIGN KEY ("paidShiftId") REFERENCES "public"."shift"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_cancelledShiftId_shift_id_fk" FOREIGN KEY ("cancelledShiftId") REFERENCES "public"."shift"("id") ON DELETE no action ON UPDATE no action;