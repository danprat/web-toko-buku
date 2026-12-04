// Skema D1 (SQLite) — transkripsi 1:1 dari docs/06-erd-skema-data.md.
// Konvensi: snake_case, PK uuid, uang integer rupiah, timestamp epoch-ms (number),
// kolom jsonb → text { mode: "json" }. Semua tabel punya created_at/updated_at.
// Tabel di luar ERD: sessions (auth), komplain, proyek_riwayat, counters (kode unik atomik).

import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type {
  BookFormatName,
  BookStatus,
  ComplaintResolution,
  ComplaintStatus,
  InvoiceStatus,
  InvoiceTipe,
  IsbnStatus,
  LedgerType,
  NotificationAudience,
  OrderItemJenis,
  OrderJenis,
  OrderStatus,
  PembayaranStatus,
  PayoutStatus,
  ProjectStatus,
  RefundStatus,
  RevisionSender,
  StageName,
  StageWorkStatus,
  UserRole,
} from "@/lib/domain/enums";

const uuid = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at")
    .notNull()
    .$defaultFn(() => Date.now());
const updatedAt = () =>
  integer("updated_at")
    .notNull()
    .$defaultFn(() => Date.now())
    .$onUpdate(() => Date.now());

// ---------- users ----------

export const users = sqliteTable("users", {
  id: uuid(),
  nama: text("nama").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<UserRole>().notNull().default("pembaca"),
  isAuthor: integer("is_author", { mode: "boolean" }).notNull().default(false),
  isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
  emailVerifiedAt: integer("email_verified_at"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: uuid(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: integer("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_sessions_user").on(t.userId)],
);

export const authorProfiles = sqliteTable("author_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id),
  namaLengkapKtp: text("nama_lengkap_ktp").notNull(),
  nik: text("nik"),
  alamat: text("alamat"),
  alamatPengiriman: text("alamat_pengiriman", { mode: "json" }).$type<{
    full: string;
    kecamatan: string;
    kota: string;
    postal: string;
  } | null>(),
  bankNama: text("bank_nama"),
  bankNo: text("bank_no"),
  bankAtasNama: text("bank_atas_nama"),
  bankVerified: integer("bank_verified", { mode: "boolean" }).notNull().default(false),
  pendingReviewNote: text("pending_review_note"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------- jasa penerbitan ----------

export const paket = sqliteTable("paket", {
  id: uuid(),
  kode: text("kode").notNull().unique(),
  nama: text("nama").notNull(),
  deskripsi: text("deskripsi").notNull().default(""),
  harga: integer("harga").notNull(),
  fitur: text("fitur", { mode: "json" }).$type<string[]>().notNull().default([]),
  eksemplarCetak: integer("eksemplar_cetak").notNull().default(5),
  royaltiCetak: integer("royalti_cetak").notNull(),
  royaltiDigital: integer("royalti_digital").notNull(),
  includedAddons: text("included_addons", { mode: "json" }).$type<string[]>().notNull().default([]),
  populer: integer("populer", { mode: "boolean" }).notNull().default(false),
  aktif: integer("aktif", { mode: "boolean" }).notNull().default(true),
  urutan: integer("urutan").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const addon = sqliteTable("addon", {
  id: uuid(),
  kode: text("kode").notNull().unique(),
  nama: text("nama").notNull(),
  deskripsi: text("deskripsi").notNull().default(""),
  harga: integer("harga").notNull(),
  aktif: integer("aktif", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const proyekBuku = sqliteTable(
  "proyek_buku",
  {
    id: uuid(),
    kode: text("kode").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    paketId: text("paket_id").references(() => paket.id),
    judul: text("judul").notNull(),
    penulisTampil: text("penulis_tampil"),
    kategori: text("kategori").notNull().default("Fiksi"),
    sinopsis: text("sinopsis").notNull().default(""),
    targetPembaca: text("target_pembaca"),
    estimasiHalaman: integer("estimasi_halaman"),
    jumlahKata: integer("jumlah_kata"),
    fileDraftPath: text("file_draft_path"),
    fileDraftName: text("file_draft_name"),
    fileDraftSize: integer("file_draft_size"),
    status: text("status").$type<ProjectStatus>().notNull().default("draft"),
    estimasi: text("estimasi"),
    alasanTolak: text("alasan_tolak"),
    royaltiCetak: integer("royalti_cetak"),
    royaltiDigital: integer("royalti_digital"),
    kurasiChecklist: text("kurasi_checklist", { mode: "json" })
      .$type<{ item: string; done: boolean }[]>()
      .notNull()
      .default([]),
    chosenCoverId: text("chosen_cover_id"),
    printReadyPath: text("print_ready_path"),
    printReadyName: text("print_ready_name"),
    printReadySize: integer("print_ready_size"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_proyek_status").on(t.status), index("idx_proyek_user").on(t.userId)],
);

export const proyekAddon = sqliteTable(
  "proyek_addon",
  {
    id: uuid(),
    proyekId: text("proyek_id")
      .notNull()
      .references(() => proyekBuku.id),
    addonId: text("addon_id")
      .notNull()
      .references(() => addon.id),
    hargaSnapshot: integer("harga_snapshot").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("uq_proyek_addon").on(t.proyekId, t.addonId)],
);

export const tahapProduksi = sqliteTable(
  "tahap_produksi",
  {
    id: uuid(),
    proyekId: text("proyek_id")
      .notNull()
      .references(() => proyekBuku.id),
    tahap: text("tahap").$type<StageName>().notNull(),
    status: text("status").$type<StageWorkStatus>().notNull().default("belum_mulai"),
    roundNo: integer("round_no").notNull().default(1),
    fileOutputPath: text("file_output_path"),
    fileOutputName: text("file_output_name"),
    fileOutputSize: integer("file_output_size"),
    coverOptions: text("cover_options", { mode: "json" })
      .$type<
        {
          id: string;
          label: string;
          fileName: string;
          fileKey?: string;
          size: number;
          note?: string;
        }[]
      >()
      .notNull()
      .default([]),
    catatanAdmin: text("catatan_admin").notNull().default(""),
    mulaiAt: integer("mulai_at"),
    selesaiAt: integer("selesai_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("uq_tahap_proyek").on(t.proyekId, t.tahap),
    index("idx_tahap_status").on(t.status),
  ],
);

export const revisi = sqliteTable("revisi", {
  id: uuid(),
  tahapId: text("tahap_id")
    .notNull()
    .references(() => tahapProduksi.id),
  pengirim: text("pengirim").$type<RevisionSender>().notNull(),
  pesan: text("pesan").notNull(),
  filePath: text("file_path"),
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  roundNo: integer("round_no").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const proyekRiwayat = sqliteTable("proyek_riwayat", {
  id: uuid(),
  proyekId: text("proyek_id")
    .notNull()
    .references(() => proyekBuku.id),
  tahap: text("tahap").$type<StageName>().notNull(),
  roundNo: integer("round_no").notNull().default(1),
  ringkasan: text("ringkasan").notNull(),
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const isbnPengajuan = sqliteTable("isbn_pengajuan", {
  id: uuid(),
  proyekId: text("proyek_id")
    .notNull()
    .unique()
    .references(() => proyekBuku.id),
  status: text("status").$type<IsbnStatus>().notNull().default("belum_diajukan"),
  isbnCetak: text("isbn_cetak"),
  isbnDigital: text("isbn_digital"),
  productSlug: text("product_slug"),
  checklistLegal: text("checklist_legal", { mode: "json" })
    .$type<Record<string, boolean>>()
    .notNull()
    .default({}),
  diajukanAt: integer("diajukan_at"),
  terbitAt: integer("terbit_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------- toko ----------

export const bukuToko = sqliteTable("buku_toko", {
  id: uuid(),
  proyekId: text("proyek_id").references(() => proyekBuku.id),
  judul: text("judul").notNull(),
  penulis: text("penulis").notNull(),
  penerbit: text("penerbit").notNull().default("Ruang Naskah"),
  slug: text("slug").notNull().unique(),
  kategori: text("kategori").notNull(),
  sinopsis: text("sinopsis").notNull().default(""),
  deskripsi: text("deskripsi").notNull().default(""),
  coverPath: text("cover_path").notNull(),
  // Galeri sampul tambahan (URL /covers-r2/…), urutan pertama = sampul utama.
  coverGallery: text("cover_gallery", { mode: "json" }).$type<string[]>().notNull().default([]),
  highlight: text("highlight"),
  isbnCetak: text("isbn_cetak"),
  isbnDigital: text("isbn_digital"),
  halaman: integer("halaman"),
  dimensi: text("dimensi"),
  status: text("status").$type<BookStatus>().notNull().default("draft"),
  royaltiCetak: integer("royalti_cetak").notNull().default(10),
  royaltiDigital: integer("royalti_digital").notNull().default(40),
  terbitAt: integer("terbit_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const formatBuku = sqliteTable(
  "format_buku",
  {
    id: uuid(),
    bukuTokoId: text("buku_toko_id")
      .notNull()
      .references(() => bukuToko.id),
    format: text("format").$type<BookFormatName>().notNull(),
    harga: integer("harga").notNull(),
    hargaDiskon: integer("harga_diskon"),
    diskonMulaiAt: integer("diskon_mulai_at"),
    diskonSelesaiAt: integer("diskon_selesai_at"),
    beratGram: integer("berat_gram"),
    isbn: text("isbn"),
    fileMasterPath: text("file_master_path"),
    aktif: integer("aktif", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("uq_format_buku").on(t.bukuTokoId, t.format)],
);

// ---------- pesanan ----------

export const pesanan = sqliteTable(
  "pesanan",
  {
    id: uuid(),
    kode: text("kode").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    jenis: text("jenis").$type<OrderJenis>().notNull().default("toko"),
    proyekId: text("proyek_id").references(() => proyekBuku.id),
    status: text("status").$type<OrderStatus>().notNull().default("menunggu_pembayaran"),
    subtotal: integer("subtotal").notNull(),
    ongkir: integer("ongkir").notNull().default(0),
    total: integer("total").notNull(),
    kurir: text("kurir"),
    layananKurir: text("layanan_kurir"),
    resi: text("resi"),
    trackingUrl: text("tracking_url"),
    alamatSnapshot: text("alamat_snapshot", { mode: "json" }).$type<{
      nama: string;
      phone: string;
      full: string;
      kecamatan: string;
      kota: string;
      postal: string;
    } | null>(),
    beratTotalGram: integer("berat_total_gram").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_pesanan_user").on(t.userId), index("idx_pesanan_status").on(t.status)],
);

export const pesananItem = sqliteTable("pesanan_item", {
  id: uuid(),
  pesananId: text("pesanan_id")
    .notNull()
    .references(() => pesanan.id),
  formatBukuId: text("format_buku_id")
    .notNull()
    .references(() => formatBuku.id),
  jenis: text("jenis").$type<OrderItemJenis>().notNull(),
  slugSnapshot: text("slug_snapshot").notNull(),
  judulSnapshot: text("judul_snapshot").notNull(),
  formatSnapshot: text("format_snapshot").notNull(),
  hargaSnapshot: integer("harga_snapshot").notNull(),
  qty: integer("qty").notNull().default(1),
  statusCetak: text("status_cetak").notNull().default("-"),
  refunded: integer("refunded", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const lisensiDigital = sqliteTable(
  "lisensi_digital",
  {
    id: uuid(),
    kode: text("kode").notNull().unique(),
    pesananItemId: text("pesanan_item_id")
      .notNull()
      .unique()
      .references(() => pesananItem.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    formatBukuId: text("format_buku_id")
      .notNull()
      .references(() => formatBuku.id),
    token: text("token").notNull().unique(),
    watermark: text("watermark").notNull(),
    downloadCount: integer("download_count").notNull().default(0),
    maxDownload: integer("max_download").notNull().default(3),
    aktif: integer("aktif", { mode: "boolean" }).notNull().default(true),
    resetRequested: integer("reset_requested", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_lisensi_user").on(t.userId)],
);

// Riwayat versi file master per format buku (upload ulang tidak menimpa jejak).
export const masterVersi = sqliteTable(
  "master_versi",
  {
    id: uuid(),
    formatBukuId: text("format_buku_id")
      .notNull()
      .references(() => formatBuku.id),
    path: text("path").notNull(),
    versiNo: integer("versi_no").notNull().default(1),
    ukuran: integer("ukuran"),
    uploadedBy: text("uploaded_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_master_versi_format").on(t.formatBukuId)],
);

// Log setiap unduhan lisensi: lisensi mana, versi file berapa, kapan.
export const lisensiUnduhan = sqliteTable(
  "lisensi_unduhan",
  {
    id: uuid(),
    lisensiId: text("lisensi_id")
      .notNull()
      .references(() => lisensiDigital.id),
    versiNo: integer("versi_no").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_lisensi_unduhan").on(t.lisensiId)],
);

export const komplain = sqliteTable("komplain", {
  id: uuid(),
  pesananId: text("pesanan_id")
    .notNull()
    .references(() => pesanan.id),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  alasan: text("alasan").notNull(),
  itemIds: text("item_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
  resolusi: text("resolusi").$type<ComplaintResolution>(),
  status: text("status").$type<ComplaintStatus>().notNull().default("terbuka"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const pengirimanUlang = sqliteTable("pengiriman_ulang", {
  id: uuid(),
  kode: text("kode").notNull().unique(),
  pesananId: text("pesanan_id")
    .notNull()
    .references(() => pesanan.id),
  alasan: text("alasan").notNull(),
  kurir: text("kurir"),
  resi: text("resi"),
  trackingUrl: text("tracking_url"),
  status: text("status").notNull().default("diproses_cetak"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------- keuangan ----------

export const invoice = sqliteTable(
  "invoice",
  {
    id: uuid(),
    kode: text("kode").notNull().unique(),
    tipe: text("tipe").$type<InvoiceTipe>().notNull(),
    proyekId: text("proyek_id").references(() => proyekBuku.id),
    pesananId: text("pesanan_id").references(() => pesanan.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    jumlah: integer("jumlah").notNull(),
    status: text("status").$type<InvoiceStatus>().notNull().default("menunggu_pembayaran"),
    kadaluarsaAt: integer("kadaluarsa_at").notNull(),
    extendedCount: integer("extended_count").notNull().default(0),
    // Invoice scope-change (INV-ADD-…) menumpang di tabel invoice:
    // tahap tujuan & deskripsi perubahan (khusus tipe jasa_scope).
    targetStage: text("target_stage"),
    deskripsi: text("deskripsi"),
    qrisPayload: text("qris_payload"),
    qrisAmount: integer("qris_amount"),
    qrisGeneratedAt: integer("qris_generated_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_invoice_tipe_status").on(t.tipe, t.status)],
);

export const rekeningBank = sqliteTable("rekening_bank", {
  id: uuid(),
  kode: text("kode").notNull().unique(),
  bankNama: text("bank_nama").notNull(),
  noRekening: text("no_rekening").notNull(),
  atasNama: text("atas_nama").notNull(),
  aktif: integer("aktif", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const pembayaran = sqliteTable(
  "pembayaran",
  {
    id: uuid(),
    invoiceId: text("invoice_id")
      .notNull()
      .references(() => invoice.id),
    rekeningBankId: text("rekening_bank_id")
      .notNull()
      .references(() => rekeningBank.id),
    namaPengirim: text("nama_pengirim").notNull(),
    bankAsal: text("bank_asal").notNull(),
    nominal: integer("nominal").notNull(),
    transferAt: integer("transfer_at").notNull(),
    catatanPengirim: text("catatan_pengirim"),
    buktiPath: text("bukti_path").notNull(),
    status: text("status").$type<PembayaranStatus>().notNull().default("menunggu_verifikasi"),
    catatanAdmin: text("catatan_admin"),
    verifiedBy: text("verified_by"),
    verifiedAt: integer("verified_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_pembayaran_invoice").on(t.invoiceId)],
);

export const refund = sqliteTable("refund", {
  id: uuid(),
  kode: text("kode").notNull().unique(),
  invoiceId: text("invoice_id").references(() => invoice.id),
  pesananId: text("pesanan_id").references(() => pesanan.id),
  proyekId: text("proyek_id").references(() => proyekBuku.id),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  nominal: integer("nominal").notNull(),
  alasan: text("alasan").notNull(),
  buktiTransferPath: text("bukti_transfer_path"),
  rekeningTujuan: text("rekening_tujuan"),
  status: text("status").$type<RefundStatus>().notNull().default("diproses"),
  processedAt: integer("processed_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const refundItem = sqliteTable("refund_item", {
  id: uuid(),
  refundId: text("refund_id")
    .notNull()
    .references(() => refund.id),
  pesananItemId: text("pesanan_item_id")
    .notNull()
    .references(() => pesananItem.id),
  qty: integer("qty").notNull().default(1),
  nominal: integer("nominal").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const royaltiLedger = sqliteTable(
  "royalti_ledger",
  {
    id: uuid(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    proyekId: text("proyek_id").references(() => proyekBuku.id),
    pesananItemId: text("pesanan_item_id").references(() => pesananItem.id),
    tipe: text("tipe").$type<LedgerType>().notNull(),
    jumlah: integer("jumlah").notNull(),
    keterangan: text("keterangan").notNull().default(""),
    orderKode: text("order_kode"),
    // Referensi kode payout (PAY-…), bukan FK — ledger append-only.
    payoutId: text("payout_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_ledger_user").on(t.userId, t.createdAt)],
);

export const payoutRoyalti = sqliteTable(
  "payout_royalti",
  {
    id: uuid(),
    kode: text("kode").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    periode: text("periode").notNull(),
    totalBruto: integer("total_bruto").notNull(),
    potonganPajak: integer("potongan_pajak").notNull().default(0),
    netto: integer("netto").notNull(),
    rekeningSnapshot: text("rekening_snapshot", { mode: "json" }).$type<{
      bankNama: string;
      bankNo: string;
      bankAtasNama: string;
    } | null>(),
    status: text("status").$type<PayoutStatus>().notNull().default("diproses"),
    buktiTransferPath: text("bukti_transfer_path"),
    dibayarAt: integer("dibayar_at"),
    rolloverReason: text("rollover_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("uq_payout_user_periode").on(t.userId, t.periode)],
);

// ---------- sistem ----------

export const notifikasi = sqliteTable(
  "notifikasi",
  {
    id: uuid(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    tipe: text("tipe").notNull().default("info"),
    judul: text("judul").notNull(),
    isi: text("isi").notNull().default(""),
    link: text("link").notNull().default("/"),
    dibacaAt: integer("dibaca_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_notif_user").on(t.userId, t.dibacaAt)],
);

export const auditLog = sqliteTable("audit_log", {
  id: uuid(),
  userId: text("user_id"),
  aksi: text("aksi").notNull(),
  entitas: text("entitas").notNull(),
  entitasId: text("entitas_id"),
  payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>(),
  ip: text("ip"),
  createdAt: createdAt(),
});

export const pengaturan = sqliteTable("pengaturan", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>(),
  updatedAt: updatedAt(),
});

export const counters = sqliteTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull().default(0),
});
