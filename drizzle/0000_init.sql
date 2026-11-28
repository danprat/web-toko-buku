CREATE TABLE `addon` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`nama` text NOT NULL,
	`deskripsi` text DEFAULT '' NOT NULL,
	`harga` integer NOT NULL,
	`aktif` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `addon_kode_unique` ON `addon` (`kode`);--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`aksi` text NOT NULL,
	`entitas` text NOT NULL,
	`entitas_id` text,
	`payload` text,
	`ip` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `author_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`nama_lengkap_ktp` text NOT NULL,
	`nik` text,
	`alamat` text,
	`alamat_pengiriman` text,
	`bank_nama` text,
	`bank_no` text,
	`bank_atas_nama` text,
	`bank_verified` integer DEFAULT false NOT NULL,
	`pending_review_note` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `buku_toko` (
	`id` text PRIMARY KEY NOT NULL,
	`proyek_id` text,
	`judul` text NOT NULL,
	`penulis` text NOT NULL,
	`penerbit` text DEFAULT 'Ruang Naskah' NOT NULL,
	`slug` text NOT NULL,
	`kategori` text NOT NULL,
	`sinopsis` text DEFAULT '' NOT NULL,
	`deskripsi` text DEFAULT '' NOT NULL,
	`cover_path` text NOT NULL,
	`highlight` text,
	`isbn_cetak` text,
	`isbn_digital` text,
	`halaman` integer,
	`dimensi` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`royalti_cetak` integer DEFAULT 10 NOT NULL,
	`royalti_digital` integer DEFAULT 40 NOT NULL,
	`terbit_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `buku_toko_slug_unique` ON `buku_toko` (`slug`);--> statement-breakpoint
CREATE TABLE `counters` (
	`key` text PRIMARY KEY NOT NULL,
	`value` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `format_buku` (
	`id` text PRIMARY KEY NOT NULL,
	`buku_toko_id` text NOT NULL,
	`format` text NOT NULL,
	`harga` integer NOT NULL,
	`harga_diskon` integer,
	`diskon_mulai_at` integer,
	`diskon_selesai_at` integer,
	`berat_gram` integer,
	`isbn` text,
	`file_master_path` text,
	`aktif` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`buku_toko_id`) REFERENCES `buku_toko`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_format_buku` ON `format_buku` (`buku_toko_id`,`format`);--> statement-breakpoint
CREATE TABLE `invoice` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`tipe` text NOT NULL,
	`proyek_id` text,
	`pesanan_id` text,
	`user_id` text NOT NULL,
	`jumlah` integer NOT NULL,
	`status` text DEFAULT 'menunggu_pembayaran' NOT NULL,
	`kadaluarsa_at` integer NOT NULL,
	`extended_count` integer DEFAULT 0 NOT NULL,
	`target_stage` text,
	`deskripsi` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pesanan_id`) REFERENCES `pesanan`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoice_kode_unique` ON `invoice` (`kode`);--> statement-breakpoint
CREATE INDEX `idx_invoice_tipe_status` ON `invoice` (`tipe`,`status`);--> statement-breakpoint
CREATE TABLE `isbn_pengajuan` (
	`id` text PRIMARY KEY NOT NULL,
	`proyek_id` text NOT NULL,
	`status` text DEFAULT 'belum_diajukan' NOT NULL,
	`isbn_cetak` text,
	`isbn_digital` text,
	`product_slug` text,
	`checklist_legal` text DEFAULT '{}' NOT NULL,
	`diajukan_at` integer,
	`terbit_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `isbn_pengajuan_proyek_id_unique` ON `isbn_pengajuan` (`proyek_id`);--> statement-breakpoint
CREATE TABLE `komplain` (
	`id` text PRIMARY KEY NOT NULL,
	`pesanan_id` text NOT NULL,
	`user_id` text NOT NULL,
	`alasan` text NOT NULL,
	`item_ids` text DEFAULT '[]' NOT NULL,
	`resolusi` text,
	`status` text DEFAULT 'terbuka' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`pesanan_id`) REFERENCES `pesanan`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `lisensi_digital` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`pesanan_item_id` text NOT NULL,
	`user_id` text NOT NULL,
	`format_buku_id` text NOT NULL,
	`token` text NOT NULL,
	`watermark` text NOT NULL,
	`download_count` integer DEFAULT 0 NOT NULL,
	`max_download` integer DEFAULT 3 NOT NULL,
	`aktif` integer DEFAULT true NOT NULL,
	`reset_requested` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`pesanan_item_id`) REFERENCES `pesanan_item`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`format_buku_id`) REFERENCES `format_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lisensi_digital_kode_unique` ON `lisensi_digital` (`kode`);--> statement-breakpoint
CREATE UNIQUE INDEX `lisensi_digital_pesanan_item_id_unique` ON `lisensi_digital` (`pesanan_item_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `lisensi_digital_token_unique` ON `lisensi_digital` (`token`);--> statement-breakpoint
CREATE INDEX `idx_lisensi_user` ON `lisensi_digital` (`user_id`);--> statement-breakpoint
CREATE TABLE `notifikasi` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`tipe` text DEFAULT 'info' NOT NULL,
	`judul` text NOT NULL,
	`isi` text DEFAULT '' NOT NULL,
	`link` text DEFAULT '/' NOT NULL,
	`dibaca_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_notif_user` ON `notifikasi` (`user_id`,`dibaca_at`);--> statement-breakpoint
CREATE TABLE `paket` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`nama` text NOT NULL,
	`deskripsi` text DEFAULT '' NOT NULL,
	`harga` integer NOT NULL,
	`fitur` text DEFAULT '[]' NOT NULL,
	`eksemplar_cetak` integer DEFAULT 5 NOT NULL,
	`royalti_cetak` integer NOT NULL,
	`royalti_digital` integer NOT NULL,
	`included_addons` text DEFAULT '[]' NOT NULL,
	`populer` integer DEFAULT false NOT NULL,
	`aktif` integer DEFAULT true NOT NULL,
	`urutan` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `paket_kode_unique` ON `paket` (`kode`);--> statement-breakpoint
CREATE TABLE `payout_royalti` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`user_id` text NOT NULL,
	`periode` text NOT NULL,
	`total_bruto` integer NOT NULL,
	`potongan_pajak` integer DEFAULT 0 NOT NULL,
	`netto` integer NOT NULL,
	`rekening_snapshot` text,
	`status` text DEFAULT 'diproses' NOT NULL,
	`bukti_transfer_path` text,
	`dibayar_at` integer,
	`rollover_reason` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payout_royalti_kode_unique` ON `payout_royalti` (`kode`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_payout_user_periode` ON `payout_royalti` (`user_id`,`periode`);--> statement-breakpoint
CREATE TABLE `pembayaran` (
	`id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`rekening_bank_id` text NOT NULL,
	`nama_pengirim` text NOT NULL,
	`bank_asal` text NOT NULL,
	`nominal` integer NOT NULL,
	`transfer_at` integer NOT NULL,
	`catatan_pengirim` text,
	`bukti_path` text NOT NULL,
	`status` text DEFAULT 'menunggu_verifikasi' NOT NULL,
	`catatan_admin` text,
	`verified_by` text,
	`verified_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoice`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`rekening_bank_id`) REFERENCES `rekening_bank`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_pembayaran_invoice` ON `pembayaran` (`invoice_id`);--> statement-breakpoint
CREATE TABLE `pengaturan` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pengiriman_ulang` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`pesanan_id` text NOT NULL,
	`alasan` text NOT NULL,
	`kurir` text,
	`resi` text,
	`tracking_url` text,
	`status` text DEFAULT 'diproses_cetak' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`pesanan_id`) REFERENCES `pesanan`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pengiriman_ulang_kode_unique` ON `pengiriman_ulang` (`kode`);--> statement-breakpoint
CREATE TABLE `pesanan` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`user_id` text NOT NULL,
	`jenis` text DEFAULT 'toko' NOT NULL,
	`proyek_id` text,
	`status` text DEFAULT 'menunggu_pembayaran' NOT NULL,
	`subtotal` integer NOT NULL,
	`ongkir` integer DEFAULT 0 NOT NULL,
	`total` integer NOT NULL,
	`kurir` text,
	`layanan_kurir` text,
	`resi` text,
	`tracking_url` text,
	`alamat_snapshot` text,
	`berat_total_gram` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pesanan_kode_unique` ON `pesanan` (`kode`);--> statement-breakpoint
CREATE INDEX `idx_pesanan_user` ON `pesanan` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_pesanan_status` ON `pesanan` (`status`);--> statement-breakpoint
CREATE TABLE `pesanan_item` (
	`id` text PRIMARY KEY NOT NULL,
	`pesanan_id` text NOT NULL,
	`format_buku_id` text NOT NULL,
	`jenis` text NOT NULL,
	`slug_snapshot` text NOT NULL,
	`judul_snapshot` text NOT NULL,
	`format_snapshot` text NOT NULL,
	`harga_snapshot` integer NOT NULL,
	`qty` integer DEFAULT 1 NOT NULL,
	`status_cetak` text DEFAULT '-' NOT NULL,
	`refunded` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`pesanan_id`) REFERENCES `pesanan`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`format_buku_id`) REFERENCES `format_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `proyek_addon` (
	`id` text PRIMARY KEY NOT NULL,
	`proyek_id` text NOT NULL,
	`addon_id` text NOT NULL,
	`harga_snapshot` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`addon_id`) REFERENCES `addon`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_proyek_addon` ON `proyek_addon` (`proyek_id`,`addon_id`);--> statement-breakpoint
CREATE TABLE `proyek_buku` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`user_id` text NOT NULL,
	`paket_id` text,
	`judul` text NOT NULL,
	`penulis_tampil` text,
	`kategori` text DEFAULT 'Fiksi' NOT NULL,
	`sinopsis` text DEFAULT '' NOT NULL,
	`target_pembaca` text,
	`estimasi_halaman` integer,
	`jumlah_kata` integer,
	`file_draft_path` text,
	`file_draft_name` text,
	`file_draft_size` integer,
	`status` text DEFAULT 'draft' NOT NULL,
	`estimasi` text,
	`alasan_tolak` text,
	`royalti_cetak` integer,
	`royalti_digital` integer,
	`kurasi_checklist` text DEFAULT '[]' NOT NULL,
	`chosen_cover_id` text,
	`print_ready_path` text,
	`print_ready_name` text,
	`print_ready_size` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`paket_id`) REFERENCES `paket`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `proyek_buku_kode_unique` ON `proyek_buku` (`kode`);--> statement-breakpoint
CREATE INDEX `idx_proyek_status` ON `proyek_buku` (`status`);--> statement-breakpoint
CREATE INDEX `idx_proyek_user` ON `proyek_buku` (`user_id`);--> statement-breakpoint
CREATE TABLE `proyek_riwayat` (
	`id` text PRIMARY KEY NOT NULL,
	`proyek_id` text NOT NULL,
	`tahap` text NOT NULL,
	`round_no` integer DEFAULT 1 NOT NULL,
	`ringkasan` text NOT NULL,
	`file_name` text,
	`file_size` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `refund` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`invoice_id` text,
	`pesanan_id` text,
	`proyek_id` text,
	`user_id` text NOT NULL,
	`nominal` integer NOT NULL,
	`alasan` text NOT NULL,
	`bukti_transfer_path` text,
	`rekening_tujuan` text,
	`status` text DEFAULT 'diproses' NOT NULL,
	`processed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoice`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pesanan_id`) REFERENCES `pesanan`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `refund_kode_unique` ON `refund` (`kode`);--> statement-breakpoint
CREATE TABLE `refund_item` (
	`id` text PRIMARY KEY NOT NULL,
	`refund_id` text NOT NULL,
	`pesanan_item_id` text NOT NULL,
	`qty` integer DEFAULT 1 NOT NULL,
	`nominal` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`refund_id`) REFERENCES `refund`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pesanan_item_id`) REFERENCES `pesanan_item`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `rekening_bank` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`bank_nama` text NOT NULL,
	`no_rekening` text NOT NULL,
	`atas_nama` text NOT NULL,
	`aktif` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rekening_bank_kode_unique` ON `rekening_bank` (`kode`);--> statement-breakpoint
CREATE TABLE `revisi` (
	`id` text PRIMARY KEY NOT NULL,
	`tahap_id` text NOT NULL,
	`pengirim` text NOT NULL,
	`pesan` text NOT NULL,
	`file_path` text,
	`file_name` text,
	`file_size` integer,
	`round_no` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`tahap_id`) REFERENCES `tahap_produksi`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `royalti_ledger` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`proyek_id` text,
	`pesanan_item_id` text,
	`tipe` text NOT NULL,
	`jumlah` integer NOT NULL,
	`keterangan` text DEFAULT '' NOT NULL,
	`order_kode` text,
	`payout_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pesanan_item_id`) REFERENCES `pesanan_item`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_ledger_user` ON `royalti_ledger` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_hash_unique` ON `sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_sessions_user` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `tahap_produksi` (
	`id` text PRIMARY KEY NOT NULL,
	`proyek_id` text NOT NULL,
	`tahap` text NOT NULL,
	`status` text DEFAULT 'belum_mulai' NOT NULL,
	`round_no` integer DEFAULT 1 NOT NULL,
	`file_output_path` text,
	`file_output_name` text,
	`file_output_size` integer,
	`cover_options` text DEFAULT '[]' NOT NULL,
	`catatan_admin` text DEFAULT '' NOT NULL,
	`mulai_at` integer,
	`selesai_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`proyek_id`) REFERENCES `proyek_buku`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_tahap_proyek` ON `tahap_produksi` (`proyek_id`,`tahap`);--> statement-breakpoint
CREATE INDEX `idx_tahap_status` ON `tahap_produksi` (`status`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`nama` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'pembaca' NOT NULL,
	`is_author` integer DEFAULT false NOT NULL,
	`is_admin` integer DEFAULT false NOT NULL,
	`email_verified_at` integer,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);