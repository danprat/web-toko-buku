// Enum domain bersama — dipakai skema DB (server) maupun UI (client).
// Nilai mengikuti docs/06-erd-skema-data.md.

export type UserRole = "pembaca" | "penulis" | "admin";

export type ProjectStatus =
  | "draft"
  | "menunggu_verifikasi"
  | "kurasi"
  | "ditolak_refund"
  | "editing"
  | "layout_cover"
  | "proof_cetak"
  | "isbn"
  | "siap_terbit"
  | "terbit"
  | "dibatalkan";

export type StageWorkStatus =
  | "belum_mulai"
  | "proses"
  | "menunggu_approval"
  | "revisi"
  | "disetujui"
  | "selesai";

export type StageName =
  | "kurasi"
  | "editing"
  | "layout_cover"
  | "proof_cetak"
  | "isbn"
  | "siap_terbit";

export type IsbnStatus = "belum_diajukan" | "diajukan" | "terbit";

export type BookStatus = "draft" | "pra_terbit" | "terbit" | "arsip";

export type BookFormatName = "Cetak" | "PDF" | "EPUB";

export type OrderStatus =
  | "menunggu_pembayaran"
  | "menunggu_verifikasi"
  | "dibayar"
  | "diproses_cetak"
  | "dikemas"
  | "dikirim"
  | "selesai"
  | "dibatalkan"
  | "direfund_sebagian"
  | "direfund";

export type OrderJenis = "toko" | "eksemplar_penulis";

export type OrderItemJenis = "fisik" | "digital";

export type InvoiceStatus =
  | "menunggu_pembayaran"
  | "menunggu_verifikasi"
  | "lunas"
  | "kadaluarsa"
  | "void";

export type InvoiceTipe = "jasa_penerbitan" | "jasa_scope" | "order";

export type PembayaranStatus = "menunggu_verifikasi" | "terverifikasi" | "ditolak";

export type RefundStatus = "diproses" | "selesai";

export type LedgerType =
  | "penjualan_cetak"
  | "penjualan_digital"
  | "storno"
  | "penyesuaian"
  | "payout";

export type PayoutStatus = "diproses" | "dibayar" | "rolled_over";

export type RevisionSender = "penulis" | "admin";

export type ComplaintResolution = "kirim_ulang" | "refund";

export type ComplaintStatus = "terbuka" | "ditangani";

export type NotificationAudience = "pembaca" | "penulis" | "admin";

// View notifikasi in-app (dipakai storefront/penulis/admin shell).
export type AppNotification = {
  id: string;
  audience: NotificationAudience;
  recipientName?: string;
  title: string;
  detail: string;
  to: string;
  unread: boolean;
  createdAt: string;
};
