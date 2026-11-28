import type { AdminOrder, OrderStatus } from "@/lib/admin-data";
import type { AuthorProject, ProjectStatus, RoyaltyLedgerEntry, Tahap } from "@/lib/author-data";
import type { Book, BookFormat, PublishingPackage, ShippingRate } from "@/lib/publishing-data";

export const PROJECT_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["menunggu_verifikasi", "dibatalkan"],
  menunggu_verifikasi: ["kurasi", "draft", "dibatalkan"],
  kurasi: ["editing", "ditolak_refund"],
  ditolak_refund: [],
  editing: ["layout_cover"],
  layout_cover: ["proof_cetak"],
  proof_cetak: ["isbn"],
  isbn: ["siap_terbit"],
  siap_terbit: ["terbit"],
  terbit: [],
  dibatalkan: [],
};

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  menunggu_pembayaran: ["menunggu_verifikasi", "dibatalkan"],
  menunggu_verifikasi: ["dibayar", "selesai", "menunggu_pembayaran", "dibatalkan"],
  dibayar: ["diproses_cetak", "selesai", "direfund", "direfund_sebagian"],
  diproses_cetak: ["dikemas", "direfund", "direfund_sebagian"],
  dikemas: ["dikirim", "direfund", "direfund_sebagian"],
  dikirim: ["selesai", "direfund", "direfund_sebagian"],
  selesai: ["direfund", "direfund_sebagian"],
  direfund_sebagian: ["direfund", "direfund_sebagian"],
  dibatalkan: [],
  direfund: [],
};

export function canTransitionProject(from: ProjectStatus, to: ProjectStatus): boolean {
  return PROJECT_TRANSITIONS[from].includes(to);
}

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function getActiveFormats(book: Book): BookFormat[] {
  return book.formats.filter((format) => format.active);
}

export function getEffectiveFormatPrice(format: BookFormat): number {
  return format.discountPrice && format.discountPrice > 0 && format.discountPrice < format.price
    ? format.discountPrice
    : format.price;
}

export function getLowestActivePrice(book: Book): number {
  const active = getActiveFormats(book);
  if (active.length === 0) {
    const priced = book.formats.filter((f) => f.price > 0);
    if (priced.length > 0) return Math.min(...priced.map(getEffectiveFormatPrice));
    return book.price;
  }
  return Math.min(...active.map(getEffectiveFormatPrice));
}

export function isBookPubliclyViewable(book: Book): boolean {
  return book.status === "terbit" || book.status === "pra_terbit";
}

export function isBookPurchasable(book: Book): boolean {
  return book.status === "terbit" && getActiveFormats(book).length > 0;
}

export function checkPerpusnasReadiness(
  book: Book | undefined,
  fallbackPublisher = "Ruang Naskah",
): { ok: boolean; missing: string[] } {
  if (!book) return { ok: false, missing: ["Halaman produk pra-terbit belum dibuat"] };
  const missing: string[] = [];
  if (!book.title.trim()) missing.push("Judul buku");
  if (!book.author.trim()) missing.push("Nama penulis");
  if (!(book.publisher?.trim() || fallbackPublisher.trim())) missing.push("Nama penerbit");
  if (!book.cover.trim()) missing.push("Sampul buku");
  if (!book.synopsis.trim()) missing.push("Sinopsis");
  if (!book.pages || book.pages <= 0) missing.push("Jumlah halaman");
  if (!book.dimensions?.trim()) missing.push("Dimensi cetak");
  const hasFormats = (book.plannedFormats?.length ?? 0) > 0 || book.formats.length > 0;
  if (!hasFormats) missing.push("Rencana format terbit");
  if (!isBookPubliclyViewable(book)) missing.push("Status buku belum Pra-Terbit / Terbit");
  return { ok: missing.length === 0, missing };
}

export function buildPublicBookUrl(slug: string, origin?: string): string {
  const cleanOrigin = origin?.replace(/\/$/, "") ?? "";
  return `${cleanOrigin}/buku/${slug}`;
}

export function canActivateFormat(format: {
  name: "Cetak" | "PDF" | "EPUB";
  price: number;
  weightGram?: number | undefined;
  isbn?: string | undefined;
  masterFile?: string | undefined;
}): { ok: boolean; reason?: string } {
  if (!format.price || format.price <= 0) {
    return { ok: false, reason: `Harga format ${format.name} harus lebih dari Rp0.` };
  }
  if (!format.isbn?.trim()) {
    return {
      ok: false,
      reason: `Format ${format.name} wajib memiliki ISBN ${format.name === "Cetak" ? "cetak" : "digital"}.`,
    };
  }
  if (!format.masterFile?.trim()) {
    return {
      ok: false,
      reason: `Format ${format.name} wajib memiliki ${format.name === "Cetak" ? "file siap-cetak" : "file master digital"}.`,
    };
  }
  if (format.name === "Cetak" && (!format.weightGram || format.weightGram <= 0)) {
    return { ok: false, reason: "Format Cetak wajib mengisi berat (gram) untuk ongkir." };
  }
  return { ok: true };
}

export const SHIPPING_LOCATIONS: Record<string, { zoneMultiplier: number; kecamatans: string[] }> =
  {
    "Jakarta Pusat": {
      zoneMultiplier: 1.0,
      kecamatans: ["Cempaka Putih", "Gelora", "Menteng", "Tanah Abang"],
    },
    "Kab. Bogor": {
      zoneMultiplier: 1.0,
      kecamatans: ["Cibinong", "Gunung Putri", "Cileungsi", "Bojong Gede"],
    },
    "Kota Depok": {
      zoneMultiplier: 1.0,
      kecamatans: ["Cimanggis", "Beji", "Pancoran Mas", "Sukmajaya"],
    },
    "Kota Bandung": {
      zoneMultiplier: 1.15,
      kecamatans: ["Bandung Wetan", "Sumur Bandung", "Coblong", "Cicendo"],
    },
    "Kota Semarang": {
      zoneMultiplier: 1.3,
      kecamatans: ["Semarang Tengah", "Tembalang", "Banyumanik", "Candisari"],
    },
    "Kota Yogyakarta": {
      zoneMultiplier: 1.35,
      kecamatans: ["Depok", "Gondokusuman", "Umbulharjo", "Jetis"],
    },
    "Kota Malang": {
      zoneMultiplier: 1.45,
      kecamatans: ["Lowokwaru", "Klojen", "Blimbing", "Sukun"],
    },
    "Kota Surabaya": {
      zoneMultiplier: 1.45,
      kecamatans: ["Gubeng", "Tegalsari", "Wonokromo", "Rungkut"],
    },
  };

const BASE_COURIER_RATES: ShippingRate[] = [
  { courier: "JNE", service: "Reguler", eta: "2–3 hari", price: 18000 },
  { courier: "SiCepat", service: "REG", eta: "2–4 hari", price: 15000 },
  { courier: "J&T", service: "Express", eta: "1–2 hari", price: 22000 },
  { courier: "AnterAja", service: "Same Day", eta: "Hari ini", price: 35000 },
];

export function calculateWeightGram(
  items: Array<{
    slug: string;
    format: string;
    qty: number;
    jenis?: "fisik" | "digital";
    physical?: boolean;
  }>,
  bookList: Book[],
): number {
  return items.reduce((sum, item) => {
    const isPhysical = item.jenis ? item.jenis === "fisik" : Boolean(item.physical);
    if (!isPhysical) return sum;
    const book = bookList.find((b) => b.slug === item.slug);
    const weight = book?.formats.find((f) => f.name === item.format)?.weightGram ?? 300;
    return sum + weight * item.qty;
  }, 0);
}

export function calculateShippingRates(
  kota: string,
  weightGram: number,
  enabledCouriers: Record<string, boolean>,
): ShippingRate[] {
  const location = SHIPPING_LOCATIONS[kota];
  const zoneMultiplier = location?.zoneMultiplier ?? 1.2;
  const billedKg = Math.max(1, Math.ceil(weightGram / 1000));

  return BASE_COURIER_RATES.filter((rate) => {
    if (enabledCouriers[rate.courier] === false) return false;
    // Same Day hanya tersedia untuk Jabodetabek (multiplier === 1.0)
    if (rate.service === "Same Day" && zoneMultiplier > 1.0) return false;
    return true;
  }).map((rate) => ({
    ...rate,
    price: Math.round((rate.price * zoneMultiplier * billedKg) / 1000) * 1000,
  }));
}

export function getPackageIncludedAddOns(
  packageName: string,
  packages: PublishingPackage[],
): string[] {
  return packages.find((plan) => plan.name === packageName)?.includedAddOns ?? [];
}

export function calculateRoyaltyAmount(
  priceAfterDiscount: number,
  qty: number,
  ratePercent: number,
): number {
  const safePrice = Math.max(0, Number.isFinite(priceAfterDiscount) ? priceAfterDiscount : 0);
  const safeQty = Math.max(0, Number.isFinite(qty) ? qty : 0);
  const safeRate = Math.min(100, Math.max(0, Number.isFinite(ratePercent) ? ratePercent : 0));
  return Math.round((safePrice * safeQty * safeRate) / 100);
}

export function calculatePayoutNet(grossBalance: number, taxPercent: number) {
  const gross = Math.max(0, Math.round(Number.isFinite(grossBalance) ? grossBalance : 0));
  const safeTaxPercent = Math.min(100, Math.max(0, Number.isFinite(taxPercent) ? taxPercent : 0));
  const tax = Math.round((gross * safeTaxPercent) / 100);
  return { gross, tax, net: Math.max(0, gross - tax) };
}

export function toWibIsoDate(ms: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(ms);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function isEntryWithinPeriodCutoff(entryDate: string, periodYYYYMM: string): boolean {
  const [yearStr, monthStr] = periodYYYYMM.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!yearStr || !monthStr || !year || !month) return true;
  const lastDay = new Date(year, month, 0).getDate();
  const cutoffIso = `${yearStr}-${monthStr.padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return entryDate <= cutoffIso;
}

export type SchedulablePayoutLedgerEntry = {
  jumlah: number;
  createdAt: number;
  tipe: string;
  payoutId?: string | null;
};

export type ExistingPayoutSummary = {
  kode: string;
  periode: string;
  totalBruto: number;
  status: "diproses" | "dibayar" | "rolled_over";
};

export function computeSchedulablePayoutBalance(
  entries: SchedulablePayoutLedgerEntry[],
  existingPayouts: ExistingPayoutSummary[],
  periodYYYYMM: string,
): { skip: boolean; balance: number; reason?: "already_exists" | "superseded_by_later_period" } {
  if (existingPayouts.some((p) => p.periode === periodYYYYMM)) {
    return { skip: true, balance: 0, reason: "already_exists" };
  }
  if (existingPayouts.some((p) => p.status !== "rolled_over" && p.periode > periodYYYYMM)) {
    return { skip: true, balance: 0, reason: "superseded_by_later_period" };
  }

  const payoutPeriodByKode = new Map(existingPayouts.map((p) => [p.kode, p.periode]));
  const filteredEntries = entries.filter((e) => {
    if (e.tipe === "payout" && e.payoutId) {
      const targetPeriod = payoutPeriodByKode.get(e.payoutId);
      if (targetPeriod) return targetPeriod <= periodYYYYMM;
    }
    return isEntryWithinPeriodCutoff(toWibIsoDate(e.createdAt), periodYYYYMM);
  });

  const cutoffSum = filteredEntries.reduce((s, e) => s + e.jumlah, 0);
  const reservedDiproses = existingPayouts
    .filter((p) => p.status === "diproses")
    .reduce((s, p) => s + p.totalBruto, 0);

  return { skip: false, balance: cutoffSum - reservedDiproses };
}

export function computeLedgerWithRunningBalance(entries: RoyaltyLedgerEntry[]) {
  const sortedAsc = [...entries].sort((a, b) => {
    if (
      a.createdAtMs !== undefined &&
      b.createdAtMs !== undefined &&
      a.createdAtMs !== b.createdAtMs
    ) {
      return a.createdAtMs - b.createdAtMs;
    }
    const byDate = a.date.localeCompare(b.date);
    return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
  });
  let running = 0;
  const withBalance = sortedAsc.map((entry) => {
    running += entry.amount;
    return { ...entry, balance: running };
  });
  return withBalance.reverse();
}

export function hasDigitalLicenseActive(status: OrderStatus): boolean {
  return [
    "dibayar",
    "diproses_cetak",
    "dikemas",
    "dikirim",
    "selesai",
    "direfund_sebagian",
  ].includes(status);
}

export function buildOrderTimeline(order: AdminOrder): Tahap[] {
  const hasPhysical = order.items.some((item) => item.jenis === "fisik");

  if (order.status === "dibatalkan") {
    return [
      { label: "Checkout", state: "selesai" },
      {
        label: "Dibatalkan",
        state: "aktif",
        meta: order.lastRejectReason ?? "Tagihan batal / kadaluarsa",
      },
    ];
  }

  if (order.status === "direfund") {
    return [
      { label: "Dibayar", state: "selesai" },
      {
        label: "Direfund",
        state: "aktif",
        meta: order.refund ? `${order.refund.status} — ${order.refund.reason}` : "Refund diproses",
      },
    ];
  }

  if (!hasPhysical) {
    const paid = hasDigitalLicenseActive(order.status);
    return [
      {
        label: "Pembayaran",
        state: paid ? "selesai" : "aktif",
        meta:
          order.status === "menunggu_verifikasi"
            ? "Menunggu verifikasi admin"
            : order.status === "menunggu_pembayaran"
              ? "Menunggu transfer"
              : "Lunas terverifikasi",
      },
      {
        label: "Lisensi Digital Aktif",
        state: paid ? "selesai" : "menunggu",
        meta: paid ? "Siap diunduh di Library Digital" : "Aktif otomatis setelah verifikasi",
      },
    ];
  }

  const labels = ["Dibayar", "Dicetak", "Dikemas", "Dikirim", "Selesai"];
  const reached: Record<string, number> = {
    menunggu_pembayaran: -1,
    menunggu_verifikasi: -1,
    dibayar: 0,
    diproses_cetak: 1,
    dikemas: 2,
    dikirim: 3,
    selesai: 4,
    direfund_sebagian: 4,
  };
  const index = reached[order.status] ?? -1;
  return labels.map((label, i) => {
    const meta =
      i === 4 && order.status === "selesai"
        ? "Pesanan selesai"
        : i === 4 && order.status === "direfund_sebagian"
          ? "Selesai (sebagian item direfund)"
          : i === 3 && order.resi
            ? `Resi ${order.resi}`
            : i === 4
              ? "Sampai tujuan / konfirmasi pembaca"
              : undefined;
    return {
      label,
      state:
        order.status === "selesai" || order.status === "direfund_sebagian"
          ? "selesai"
          : i < index
            ? "selesai"
            : i === index
              ? "aktif"
              : "menunggu",
      ...(meta ? { meta } : {}),
    } satisfies Tahap;
  });
}

const PROJECT_STAGE_LABELS = [
  "Pembayaran",
  "Kurasi",
  "Editing",
  "Layout & Cover",
  "Proof Cetak",
  "ISBN",
  "Terbit",
] as const;

export function buildProjectStages(project: AuthorProject): Tahap[] {
  const indexByStatus: Record<ProjectStatus, number> = {
    draft: 0,
    menunggu_verifikasi: 0,
    dibatalkan: 0,
    kurasi: 1,
    ditolak_refund: 1,
    editing: 2,
    layout_cover: 3,
    proof_cetak: 4,
    isbn: 5,
    siap_terbit: 6,
    terbit: 7,
  };

  const currentIdx = indexByStatus[project.status];

  return PROJECT_STAGE_LABELS.map((label, idx) => {
    const existingMeta = project.stages[idx]?.meta;
    if (project.status === "terbit") {
      return { label, state: "selesai", ...(existingMeta ? { meta: existingMeta } : {}) };
    }
    if (idx < currentIdx) {
      return { label, state: "selesai", ...(existingMeta ? { meta: existingMeta } : {}) };
    }
    if (idx === currentIdx) {
      let meta = existingMeta;
      if (project.status === "draft") {
        meta = project.invoice.lastRejectReason
          ? `Bukti ditolak (${project.invoice.rejectCount}/2) — upload ulang`
          : `Invoice aktif — batas transfer ${project.invoice.dueAt}`;
      } else if (project.status === "menunggu_verifikasi") {
        meta = `Bukti diupload ${project.proofUploadedAt ?? "baru saja"} — menunggu verifikasi`;
      } else if (project.status === "dibatalkan") {
        meta = "Pengajuan dibatalkan / void";
      } else if (project.status === "kurasi") {
        meta = "Ditinjau admin";
      } else if (project.status === "ditolak_refund") {
        meta = `Ditolak — refund ${project.rejection?.refundStatus ?? "diproses"}`;
      } else if (["editing", "layout_cover", "proof_cetak"].includes(project.status)) {
        const round = project.activeRound ?? 1;
        meta =
          project.stageStatus === "menunggu_approval"
            ? `Round ${round} — menunggu persetujuan penulis`
            : project.stageStatus === "revisi"
              ? `Round ${round} — revisi dikerjakan admin`
              : `Round ${round} — dikerjakan admin`;
      } else if (project.status === "isbn") {
        meta = project.isbnCetak
          ? `ISBN cetak ${project.isbnCetak}`
          : "Pengajuan e-ISBN ke Perpusnas";
      } else if (project.status === "siap_terbit") {
        meta = "Menunggu admin membuat listing & terbit";
      }
      return { label, state: "aktif", ...(meta ? { meta } : {}) };
    }
    return { label, state: "menunggu" };
  });
}

export function generateTrackingUrl(courierLabel: string, resi: string): string {
  const lower = courierLabel.toLowerCase();
  if (lower.includes("jne"))
    return `https://www.jne.co.id/tracking?resi=${encodeURIComponent(resi)}`;
  if (lower.includes("j&t"))
    return `https://www.jtexpress.id/tracking?resi=${encodeURIComponent(resi)}`;
  if (lower.includes("sicepat"))
    return `https://www.sicepat.com/checkAwb/${encodeURIComponent(resi)}`;
  return `https://anteraja.id/tracking?resi=${encodeURIComponent(resi)}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function sanitizeRedirectPath(raw: string | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return "/";
  }
  try {
    const parsed = new URL(trimmed, "https://ruangnaskah.invalid");
    if (parsed.origin !== "https://ruangnaskah.invalid") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

export function resolveServerShippingCost(
  kota: string | undefined,
  courier: string | undefined,
  weightGram: number,
  enabledCouriers: Record<string, boolean>,
): { ok: true; price: number } | { ok: false; message: string } {
  if (!kota?.trim() || !courier?.trim()) {
    return { ok: false, message: "Lengkapi alamat pengiriman dan pilihan kurir." };
  }
  const rates = calculateShippingRates(kota.trim(), weightGram, enabledCouriers);
  const matched = rates.find((r) => `${r.courier} ${r.service}` === courier.trim());
  if (!matched) {
    return { ok: false, message: "Layanan kurir tidak tersedia untuk kota tujuan ini." };
  }
  return { ok: true, price: matched.price };
}
