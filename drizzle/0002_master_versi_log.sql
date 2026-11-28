CREATE TABLE `lisensi_unduhan` (
	`id` text PRIMARY KEY NOT NULL,
	`lisensi_id` text NOT NULL,
	`versi_no` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`lisensi_id`) REFERENCES `lisensi_digital`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_lisensi_unduhan` ON `lisensi_unduhan` (`lisensi_id`);--> statement-breakpoint
CREATE TABLE `master_versi` (
	`id` text PRIMARY KEY NOT NULL,
	`format_buku_id` text NOT NULL,
	`path` text NOT NULL,
	`versi_no` integer DEFAULT 1 NOT NULL,
	`ukuran` integer,
	`uploaded_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`format_buku_id`) REFERENCES `format_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_master_versi_format` ON `master_versi` (`format_buku_id`);