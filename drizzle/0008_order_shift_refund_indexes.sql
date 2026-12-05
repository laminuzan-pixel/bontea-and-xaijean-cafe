CREATE INDEX "order_paid_shift_idx" ON "order" USING btree ("paidShiftId");--> statement-breakpoint
CREATE INDEX "order_cancelled_shift_idx" ON "order" USING btree ("cancelledShiftId");--> statement-breakpoint
CREATE INDEX "order_refund_due_idx" ON "order" USING btree ("placedAt") WHERE "order"."refundStatus" = 'due';