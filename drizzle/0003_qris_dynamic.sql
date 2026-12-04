ALTER TABLE `invoice` ADD COLUMN `qris_payload` text;
--> statement-breakpoint
ALTER TABLE `invoice` ADD COLUMN `qris_amount` integer;
--> statement-breakpoint
ALTER TABLE `invoice` ADD COLUMN `qris_generated_at` integer;
