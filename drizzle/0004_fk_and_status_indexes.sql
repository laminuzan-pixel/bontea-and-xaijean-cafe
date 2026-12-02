CREATE INDEX "order_status_idx" ON "order" USING btree ("status");--> statement-breakpoint
CREATE INDEX "order_placed_at_idx" ON "order" USING btree ("placedAt");--> statement-breakpoint
CREATE INDEX "order_event_order_idx" ON "order_event" USING btree ("orderId");--> statement-breakpoint
CREATE INDEX "order_line_order_idx" ON "order_line" USING btree ("orderId");--> statement-breakpoint
CREATE INDEX "order_line_option_line_idx" ON "order_line_option" USING btree ("orderLineId");--> statement-breakpoint
CREATE INDEX "payment_proof_order_idx" ON "payment_proof" USING btree ("orderId");