// Layer komposisi: baris D1 (drizzle) → bentuk view persis seperti tipe lama di
// publishing-data / author-data / admin-data, sehingga 30 file UI tidak perlu
// berubah bentuk data. Timestamp epoch-ms diformat di server (Asia/Jakarta)
// mengikuti label yang sebelumnya dihasilkan nowTimeLabel()/todayIso.

import { buildProjectStages } from "@/lib/domain/state-machine";
import type { AppNotification } from "@/lib/domain/enums";
import type { DigitalLicense, Book, BookFormat } from "@/lib/publishing-data";
import type {
  AuthorProfile,
  AuthorProject,
  RoyaltyLedgerEntry,
  RoyaltyLedgerType,
  ScopeChangeInvoice,
  StageResult,
  ThreadMessage,
} from "@/lib/author-data";
import type {
  AdminOrder,
  IsbnRecord,
  OrderItem,
  PayoutRecord,
  RefundRecord,
  VerificationItem,
} from "@/lib/admin-data";
import type {
  addon as addonTable,
  authorProfiles as authorProfilesTable,
  bukuToko as bukuTokoTable,
  formatBuku as formatBukuTable,
  invoice as invoiceTable,
  isbnPengajuan as isbnTable,
  komplain as komplainTable,
  lisensiDigital as lisensiTable,
  notifikasi as notifikasiTable,
  paket as paketTable,
  pembayaran as pembayaranTable,
  pesanan as pesananTable,
  pesananItem as pesananItemTable,
  pengirimanUlang as pengirimanUlangTable,
  payoutRoyalti as payoutTable,
  proyekAddon as proyekAddonTable,
  proyekBuku as proyekTable,
  proyekRiwayat as riwayatTable,
  refund as refundTable,
  rekeningBank as rekeningTable,
  revisi as revisiTable,
  royaltiLedger as ledgerTable,
  tahapProduksi as tahapTable,
  users as usersTable,
} from "./schema";

export type BukuRow = typeof bukuTokoTable.$inferSelect;
export type FormatRow = typeof formatBukuTable.$inferSelect;
export type PesananRow = typeof pesananTable.$inferSelect;
export type PesananItemRow = typeof pesananItemTable.$inferSelect;
export type LisensiRow = typeof lisensiTable.$inferSelect;
export type InvoiceRow = typeof invoiceTable.$inferSelect;
export type PembayaranRow = typeof pembayaranTable.$inferSelect;
export type ProyekRow = typeof proyekTable.$inferSelect;
export type TahapRow = typeof tahapTable.$inferSelect;
export type RevisiRow = typeof revisiTable.$inferSelect;
export type RiwayatRow = typeof riwayatTable.$inferSelect;
export type PaketRow = typeof paketTable.$inferSelect;
export type AddonRow = typeof addonTable.$inferSelect;
export type ProyekAddonRow = typeof proyekAddonTable.$inferSelect;
export type ProfileRow = typeof authorProfilesTable.$inferSelect;
export type UserRow = typeof usersTable.$inferSelect;
export type LedgerRow = typeof ledgerTable.$inferSelect;
export type PayoutRow = typeof payoutTable.$inferSelect;
export type RefundRow = typeof refundTable.$inferSelect;
export type RekeningRow = typeof rekeningTable.$inferSelect;
export type IsbnRow = typeof isbnTable.$inferSelect;
export type KomplainRow = typeof komplainTable.$inferSelect;
export type PengirimanUlangRow = typeof pengirimanUlangTable.$inferSelect;
export type NotifikasiRow = typeof notifikasiTable.$inferSelect;

// ---------- formatter (Asia/Jakarta) ----------

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

type WibParts = { year: string; month: string; day: string; hour: string; minute: string };

function wibParts(ms: number): WibParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ms);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") === "24" ? "00" : get("hour"),
    minute: get("minute"),
  };
}

/** "20 Nov 14:30" — gaya nowTimeLabel() lama. */
export function labelWaktu(ms: number): string {
  const p = wibParts(ms);
  return `${p.day} ${BULAN[Number(p.month) - 1] ?? "Jan"} ${p.hour}:${p.minute}`;
}

/** "2026-11-22" — gaya todayIso lama. */
export function tanggalIso(ms: number): string {
  const p = wibParts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

/** "22 Nov 2026" — gaya licensedAt lama. */
export function labelTanggal(ms: number): string {
  const p = wibParts(ms);
  return `${p.day} ${BULAN[Number(p.month) - 1] ?? "Jan"} ${p.year}`;
}

export function formatSize(bytes: number): string {
  if (bytes >= 1_048_576) {
    return `${(bytes / 1_048_576).toFixed(1).replace(".", ",")} MB`;
  }
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function namaFile(path: string | null | undefined): string {
  if (!path) return "";
  return path.split("/").pop() ?? path;
}

export function slugifyId(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------- buku ----------

export function composeBook(
  buku: BukuRow,
  formats: FormatRow[],
  opts?: { proyekKode?: string | null; includeMasterKeys?: boolean },
): Book {
  const formatViews = formats.map((f): BookFormat => ({
    name: f.format,
    price: f.harga,
    ...(f.hargaDiskon ? { discountPrice: f.hargaDiskon } : {}),
    ...(f.beratGram ? { weightGram: f.beratGram } : {}),
    ...(f.isbn ? { isbn: f.isbn } : {}),
    ...(f.fileMasterPath ? { masterFile: namaFile(f.fileMasterPath) } : {}),
    ...(opts?.includeMasterKeys && f.fileMasterPath ? { masterFileKey: f.fileMasterPath } : {}),
    active: f.aktif,
  }));
  const activeFormats = formatViews.filter((f) => f.active);
  const priceCandidates = activeFormats.length
    ? activeFormats
    : formatViews.filter((f) => f.price > 0);
  const effective = priceCandidates.map((f) =>
    f.discountPrice && f.discountPrice > 0 && f.discountPrice < f.price ? f.discountPrice : f.price,
  );
  const lowest = effective.length > 0 ? Math.min(...effective) : 0;
  const resolvedProyekId = opts?.proyekKode ? opts.proyekKode.toLowerCase() : buku.proyekId;

  return {
    slug: buku.slug,
    ...(resolvedProyekId ? { proyekId: resolvedProyekId } : {}),
    title: buku.judul,
    author: buku.penulis,
    publisher: buku.penerbit,
    category: buku.kategori,
    price: lowest,
    format: activeFormats.map((f) => f.name),
    ...(buku.status === "pra_terbit"
      ? { plannedFormats: ["Cetak", "PDF", "EPUB"] as BookFormatNameList }
      : {}),
    cover: buku.coverPath,
    ...(buku.coverGallery.length > 0 ? { coverGallery: buku.coverGallery } : {}),
    ...(buku.highlight ? { highlight: buku.highlight } : {}),
    synopsis: buku.sinopsis,
    description: buku.deskripsi,
    ...(buku.halaman ? { pages: buku.halaman } : {}),
    ...(buku.dimensi ? { dimensions: buku.dimensi } : {}),
    ...(buku.isbnCetak ? { isbnCetak: buku.isbnCetak } : {}),
    ...(buku.isbnDigital ? { isbnDigital: buku.isbnDigital } : {}),
    ...(buku.terbitAt ? { publishedAt: tanggalIso(buku.terbitAt) } : {}),
    status: buku.status,
    royaltyRate: { cetak: buku.royaltiCetak, digital: buku.royaltiDigital },
    formats: formatViews,
  };
}

type BookFormatNameList = import("@/lib/publishing-data").BookFormatName[];

// ---------- pesanan ----------

function orderItemView(item: PesananItemRow, lisensi: LisensiRow | undefined): OrderItem {
  const printed = item.statusCetak === "dicetak";
  let license: OrderItem["license"];
  if (item.jenis === "digital") {
    license = lisensi
      ? {
          id: lisensi.kode,
          status: lisensi.aktif ? "Aktif" : "Nonaktif (direfund)",
          quotaLeft: Math.max(0, lisensi.maxDownload - lisensi.downloadCount),
        }
      : { status: "Menunggu pembayaran", quotaLeft: 0 };
  }
  return {
    id: item.id,
    slug: item.slugSnapshot,
    title: item.judulSnapshot,
    format: item.formatSnapshot as OrderItem["format"],
    jenis: item.jenis,
    qty: item.qty,
    price: item.hargaSnapshot,
    ...(printed ? { printed: true } : {}),
    ...(item.refunded ? { refunded: true } : {}),
    ...(license ? { license } : {}),
  };
}

export function composeOrder(input: {
  pesanan: PesananRow;
  buyer: UserRow;
  items: PesananItemRow[];
  lisensiPerItem: Map<string, LisensiRow>;
  invoice: InvoiceRow | null;
  latestPembayaran: PembayaranRow | null;
  rekeningLabel: string | null;
  rejectCount: number;
  lastRejectReason: string | null;
  refunds: RefundRow[];
  replacements: PengirimanUlangRow[];
  komplains: KomplainRow[];
  proyekKodeById: Map<string, string>;
}): AdminOrder {
  const { pesanan, buyer, invoice, latestPembayaran, refunds } = input;
  const items = input.items.map((i) => orderItemView(i, input.lisensiPerItem.get(i.id)));
  const refundTotal = refunds.reduce((s, r) => s + r.nominal, 0);
  const allRefundsDone = refunds.length > 0 && refunds.every((r) => r.status === "selesai");
  const proyekKode = pesanan.proyekId ? input.proyekKodeById.get(pesanan.proyekId) : undefined;

  return {
    code: pesanan.kode,
    date: tanggalIso(pesanan.createdAt),
    jenis: pesanan.jenis === "eksemplar_penulis" ? "eksemplar_penulis" : "pembaca",
    ...(proyekKode ? { proyekId: proyekKode.toLowerCase() } : {}),
    buyer: { name: buyer.nama, email: buyer.email, phone: buyer.phone ?? "" },
    ...(pesanan.alamatSnapshot
      ? {
          address: {
            full: pesanan.alamatSnapshot.full,
            kecamatan: pesanan.alamatSnapshot.kecamatan,
            kota: pesanan.alamatSnapshot.kota,
            postal: pesanan.alamatSnapshot.postal,
          },
        }
      : {}),
    items,
    subtotal: pesanan.subtotal,
    shipping: pesanan.ongkir,
    total: pesanan.total,
    status: pesanan.status,
    ...(pesanan.kurir ? { courier: pesanan.kurir } : {}),
    ...(pesanan.resi ? { resi: pesanan.resi } : {}),
    ...(pesanan.trackingUrl ? { trackingUrl: pesanan.trackingUrl } : {}),
    ...(invoice ? { deadlineAt: invoice.kadaluarsaAt } : {}),
    ...(invoice && invoice.extendedCount > 0 ? { extendedCount: invoice.extendedCount } : {}),
    ...(input.rejectCount > 0 ? { rejectCount: input.rejectCount } : {}),
    ...(input.lastRejectReason ? { lastRejectReason: input.lastRejectReason } : {}),
    ...(invoice
      ? {
          payment: {
            invoice: invoice.kode,
            reported: latestPembayaran?.nominal ?? 0,
            uploadedAt: latestPembayaran ? labelWaktu(latestPembayaran.createdAt) : "",
            ...(input.rekeningLabel ? { targetAccount: input.rekeningLabel } : {}),
          },
        }
      : {}),
    ...(refunds.length > 0
      ? {
          refund: {
            code: refunds[0]?.kode,
            amount: refundTotal,
            reason: refunds[0]?.alasan ?? "",
            status: allRefundsDone ? ("Selesai" as const) : ("Diproses" as const),
          },
        }
      : {}),
    ...(input.replacements.length > 0
      ? {
          replacements: input.replacements.map((r) => ({
            id: r.kode,
            createdAt: labelWaktu(r.createdAt),
            reason: r.alasan,
            status: r.status as "diproses_cetak" | "dikemas" | "dikirim" | "selesai",
            ...(r.kurir ? { courier: r.kurir } : {}),
            ...(r.resi ? { resi: r.resi } : {}),
            ...(r.trackingUrl ? { trackingUrl: r.trackingUrl } : {}),
          })),
        }
      : {}),
    ...(input.komplains.length > 0
      ? {
          complaints: input.komplains.map((c) => ({
            id: c.id,
            createdAt: labelWaktu(c.createdAt),
            reason: c.alasan,
            itemIds: c.itemIds,
            ...(c.resolusi ? { resolution: c.resolusi } : {}),
            status: c.status,
          })),
        }
      : {}),
  };
}

export function composeLicense(input: {
  lisensi: LisensiRow;
  item: PesananItemRow;
  pesanan: PesananRow;
  owner: UserRow;
  buku: BukuRow | undefined;
}): DigitalLicense {
  const { lisensi, item, pesanan, owner, buku } = input;
  return {
    id: lisensi.kode,
    orderCode: pesanan.kode,
    ownerName: owner.nama,
    ownerEmail: owner.email,
    slug: item.slugSnapshot,
    title: item.judulSnapshot,
    author: buku?.penulis ?? "Penulis Ruang Naskah",
    cover: buku?.coverPath ?? "/covers/kota-hujan.png",
    format: item.formatSnapshot as "PDF" | "EPUB",
    quotaLeft: Math.max(0, lisensi.maxDownload - lisensi.downloadCount),
    maxQuota: lisensi.maxDownload,
    active: lisensi.aktif,
    licensedAt: labelTanggal(lisensi.createdAt),
    ...(lisensi.resetRequested ? { resetRequested: true } : {}),
  };
}

export function composeVerification(input: {
  pembayaran: PembayaranRow;
  invoice: InvoiceRow;
  rejectCount: number;
  pihak: string;
  reference: string;
  rekeningLabel: string;
}): VerificationItem {
  const { pembayaran, invoice } = input;
  return {
    id: pembayaran.id,
    uploadedAt: labelWaktu(pembayaran.createdAt),
    ageHours: Math.max(0, Math.floor((Date.now() - pembayaran.createdAt) / 3_600_000)),
    jenis: invoice.tipe === "order" ? "Order" : invoice.tipe === "jasa_scope" ? "Tambahan" : "Jasa",
    invoiceCode: invoice.kode,
    pihak: input.pihak,
    expected: invoice.jumlah,
    reported: pembayaran.nominal,
    sender: { name: pembayaran.namaPengirim, bank: pembayaran.bankAsal },
    transferDate: tanggalIso(pembayaran.transferAt),
    senderNote: pembayaran.catatanPengirim ?? "",
    targetAccount: input.rekeningLabel,
    rejectCount: input.rejectCount,
    proof: pembayaran.buktiPath,
    reference: input.reference,
  };
}

// ---------- proyek penulis ----------

const STAGE_LABEL_ID: Record<string, string> = {
  kurasi: "Kurasi",
  editing: "Editing",
  layout_cover: "Layout & Cover",
  proof_cetak: "Proof Cetak",
  isbn: "ISBN",
  siap_terbit: "Siap Terbit",
};

export function composeProject(input: {
  proyek: ProyekRow;
  writer: UserRow;
  profile: ProfileRow | null;
  paket: PaketRow | null;
  addOnNames: string[];
  jasaInvoice: InvoiceRow | null;
  scopeInvoices: InvoiceRow[];
  scopeRejectCounts: Map<string, number>;
  tahapRows: TahapRow[];
  revisiRows: RevisiRow[];
  riwayatRows: RiwayatRow[];
  isbnRow: IsbnRow | null;
  bukuRow: BukuRow | null;
  bookSlug: string | null;
  jasaPembayaranRows: PembayaranRow[];
  jasaRekeningLabel: string | null;
  refundKode: string | null;
  refundSelesai: boolean;
}): AuthorProject {
  const { proyek, writer, profile } = input;
  const id = proyek.kode.toLowerCase();

  // Tahap aktif mengikuti status proyek; status pra-produksi memakai tahap kurasi.
  const activeTahapName: "kurasi" | "editing" | "layout_cover" | "proof_cetak" | "isbn" =
    proyek.status === "editing" ||
    proyek.status === "layout_cover" ||
    proyek.status === "proof_cetak" ||
    proyek.status === "isbn"
      ? proyek.status
      : "kurasi";
  const activeTahap = input.tahapRows.find((t) => t.tahap === activeTahapName);

  const thread: ThreadMessage[] = input.revisiRows
    .filter((m) => m.tahapId === (activeTahap?.id ?? ""))
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((m) => ({
      id: m.id,
      role: m.pengirim,
      time: labelWaktu(m.createdAt),
      text: m.pesan,
      ...(m.fileName
        ? {
            file: {
              name: m.fileName,
              size: formatSize(m.fileSize ?? 0),
              ...(m.filePath ? { key: m.filePath } : {}),
            },
          }
        : {}),
    }));

  const activeResultBase =
    activeTahap && activeTahap.status === "menunggu_approval" && activeTahap.fileOutputName
      ? {
          name: `${STAGE_LABEL_ID[activeTahap.tahap] ?? activeTahap.tahap} — round ${activeTahap.roundNo}`,
          fileName: activeTahap.fileOutputName,
          ...(activeTahap.fileOutputPath ? { fileKey: activeTahap.fileOutputPath } : {}),
          size: formatSize(activeTahap.fileOutputSize ?? 0),
          uploadedAt: labelWaktu(activeTahap.updatedAt),
          adminNote: activeTahap.catatanAdmin,
        }
      : null;
  const activeResult: StageResult | undefined =
    activeResultBase === null
      ? undefined
      : activeTahap && activeTahap.coverOptions.length > 0
        ? {
            ...activeResultBase,
            coverOptions: activeTahap.coverOptions.map((c) => {
              const resolvedKey =
                c.fileKey ??
                (c.id === "cover-a" ? (activeTahap.fileOutputPath ?? undefined) : undefined);
              return {
                id: c.id,
                label: c.label,
                fileName: c.fileName,
                ...(resolvedKey ? { fileKey: resolvedKey } : {}),
                size: typeof c.size === "number" ? formatSize(c.size) : String(c.size || "0 B"),
                ...(c.note ? { note: c.note } : {}),
              };
            }),
          }
        : activeResultBase;

  const historyKeyByName = new Map<string, string>();
  if (proyek.printReadyName && proyek.printReadyPath) {
    historyKeyByName.set(proyek.printReadyName, proyek.printReadyPath);
  }
  for (const t of input.tahapRows) {
    if (t.fileOutputName && t.fileOutputPath) {
      historyKeyByName.set(t.fileOutputName, t.fileOutputPath);
    }
    for (const c of t.coverOptions) {
      const cKey = c.fileKey ?? (c.id === "cover-a" ? t.fileOutputPath : undefined);
      if (c.fileName && cKey) {
        historyKeyByName.set(c.fileName, cKey);
      }
    }
  }

  const jasaDitolak = input.jasaPembayaranRows.filter((p) => p.status === "ditolak");
  const latestJasaPembayaran = [...input.jasaPembayaranRows].sort(
    (a, b) => b.createdAt - a.createdAt,
  )[0];
  const lastJasaReject = jasaDitolak.sort((a, b) => b.createdAt - a.createdAt)[0];
  const resolvedSlug = input.bookSlug ?? input.isbnRow?.productSlug ?? undefined;
  const isbnStatusLabel: AuthorProject["isbnStatus"] = input.isbnRow
    ? input.isbnRow.status === "terbit"
      ? "Terbit"
      : input.isbnRow.status === "diajukan"
        ? "Diajukan"
        : "Belum diajukan"
    : undefined;
  const resolvedIsbnCetak = input.bukuRow?.isbnCetak ?? input.isbnRow?.isbnCetak ?? undefined;
  const resolvedIsbnDigital = input.bukuRow?.isbnDigital ?? input.isbnRow?.isbnDigital ?? undefined;

  const stageOutputFiles = input.tahapRows
    .filter((t) => t.fileOutputName)
    .sort((a, b) => a.updatedAt - b.updatedAt)
    .map((t) => ({
      name: t.fileOutputName ?? "",
      version: `${STAGE_LABEL_ID[t.tahap] ?? t.tahap} r${t.roundNo}`,
      size: formatSize(t.fileOutputSize ?? 0),
      ...(t.fileOutputPath ? { key: t.fileOutputPath } : {}),
    }));
  const hasPrintReadyInStageFiles = proyek.printReadyName
    ? stageOutputFiles.some((f) => f.name === proyek.printReadyName)
    : true;

  const project: AuthorProject = {
    id,
    code: proyek.kode,
    title: proyek.judul,
    ...(resolvedSlug ? { slug: resolvedSlug } : {}),
    category: proyek.kategori,
    synopsis: proyek.sinopsis,
    ...(proyek.targetPembaca ? { targetReader: proyek.targetPembaca } : {}),
    ...(proyek.estimasiHalaman ? { estimatedPages: proyek.estimasiHalaman } : {}),
    ...(proyek.jumlahKata ? { estimatedWords: proyek.jumlahKata } : {}),
    writer: {
      userId: writer.id,
      name: profile?.namaLengkapKtp || writer.nama,
      penName: proyek.penulisTampil || writer.nama,
      email: writer.email,
      phone: writer.phone ?? "",
      nik: profile?.nik ?? "",
      address: profile?.alamat ?? "",
    },
    packageName: input.paket?.nama ?? "Paket Mandiri",
    addOns: input.addOnNames,
    status: proyek.status,
    ...(activeTahap &&
    ["proses", "menunggu_approval", "revisi", "disetujui"].includes(activeTahap.status)
      ? {
          stageStatus: activeTahap.status as
            "proses" | "menunggu_approval" | "revisi" | "disetujui",
        }
      : {}),
    ...(activeTahap ? { activeRound: activeTahap.roundNo } : {}),
    ...(activeResult ? { activeResult } : {}),
    ...(proyek.chosenCoverId ? { chosenCoverId: proyek.chosenCoverId } : {}),
    ...(proyek.printReadyName ? { printReadyFile: proyek.printReadyName } : {}),
    ...(proyek.printReadyPath ? { printReadyKey: proyek.printReadyPath } : {}),
    invoice: {
      code: input.jasaInvoice?.kode ?? "",
      amount: input.jasaInvoice?.jumlah ?? 0,
      dueAt: input.jasaInvoice ? tanggalIso(input.jasaInvoice.kadaluarsaAt) : "",
      paid: input.jasaInvoice?.status === "lunas",
      rejectCount: jasaDitolak.length,
      ...(lastJasaReject?.catatanAdmin ? { lastRejectReason: lastJasaReject.catatanAdmin } : {}),
      ...(input.jasaRekeningLabel ? { targetAccount: input.jasaRekeningLabel } : {}),
    },
    ...(input.scopeInvoices.length
      ? {
          scopeInvoices: input.scopeInvoices.map((inv) =>
            composeScopeInvoice(inv, input.scopeRejectCounts),
          ),
        }
      : {}),
    ...(proyek.status === "menunggu_verifikasi" && latestJasaPembayaran
      ? { proofUploadedAt: labelWaktu(latestJasaPembayaran.createdAt) }
      : {}),
    stages: [],
    ...(proyek.estimasi ? { estimation: proyek.estimasi } : {}),
    thread,
    history: [...input.riwayatRows]
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((h) => {
        const resultFileKey = h.fileName ? historyKeyByName.get(h.fileName) : undefined;
        return {
          stage: STAGE_LABEL_ID[h.tahap] ?? h.tahap,
          round: `Round ${h.roundNo}`,
          summary: h.ringkasan,
          ...(h.fileName ? { resultFile: h.fileName } : {}),
          ...(resultFileKey ? { resultFileKey } : {}),
        };
      }),
    ...(proyek.kurasiChecklist.length ? { kurasiChecklist: proyek.kurasiChecklist } : {}),
    ...(proyek.status === "ditolak_refund"
      ? {
          rejection: {
            reason: proyek.alasanTolak ?? "",
            ...(input.refundKode ? { refundCode: input.refundKode } : {}),
            refundStatus: input.refundSelesai ? "Selesai (bukti terkirim)" : "Diproses",
          },
        }
      : {}),
    files: [
      ...(proyek.fileDraftName
        ? [
            {
              name: proyek.fileDraftName,
              version: "Draft penulis",
              size: formatSize(proyek.fileDraftSize ?? 0),
              ...(proyek.fileDraftPath ? { key: proyek.fileDraftPath } : {}),
            },
          ]
        : []),
      ...stageOutputFiles,
      ...(!hasPrintReadyInStageFiles && proyek.printReadyName
        ? [
            {
              name: proyek.printReadyName,
              version: "File siap cetak",
              size: formatSize(proyek.printReadySize ?? 0),
              ...(proyek.printReadyPath ? { key: proyek.printReadyPath } : {}),
            },
          ]
        : []),
    ],
    ...(resolvedSlug ? { storeLink: `/buku/${resolvedSlug}` } : {}),
    ...(isbnStatusLabel ? { isbnStatus: isbnStatusLabel } : {}),
    ...(resolvedIsbnCetak ? { isbnCetak: resolvedIsbnCetak } : {}),
    ...(resolvedIsbnDigital ? { isbnDigital: resolvedIsbnDigital } : {}),
    ...(proyek.royaltiCetak != null && proyek.royaltiDigital != null
      ? { royaltyRate: { cetak: proyek.royaltiCetak, digital: proyek.royaltiDigital } }
      : {}),
  };

  project.stages = buildProjectStages(project);
  return project;
}

export function composeScopeInvoice(
  inv: InvoiceRow,
  rejectCounts: Map<string, number>,
): ScopeChangeInvoice {
  return {
    code: inv.kode,
    targetStage: (inv.targetStage ?? "editing") as "editing" | "layout_cover" | "proof_cetak",
    description: inv.deskripsi ?? "",
    amount: inv.jumlah,
    status:
      inv.status === "lunas"
        ? "lunas"
        : inv.status === "void"
          ? "dibatalkan"
          : inv.status === "menunggu_verifikasi"
            ? "menunggu_verifikasi"
            : "menunggu_pembayaran",
    dueAt: tanggalIso(inv.kadaluarsaAt),
    rejectCount: rejectCounts.get(inv.id) ?? 0,
  };
}

export function composeAuthorProfile(user: UserRow, profile: ProfileRow | null): AuthorProfile {
  return {
    userId: user.id,
    name: profile?.namaLengkapKtp || user.nama,
    email: user.email,
    phone: user.phone ?? "",
    nik: profile?.nik ?? "",
    addressKtp: profile?.alamat ?? "",
    shippingAddress: {
      full: profile?.alamatPengiriman?.full ?? "",
      kecamatan: profile?.alamatPengiriman?.kecamatan ?? "",
      kota: profile?.alamatPengiriman?.kota ?? "",
      postal: profile?.alamatPengiriman?.postal ?? "",
    },
    bankName: profile?.bankNama ?? "",
    bankNumber: profile?.bankNo ?? "",
    bankHolder: profile?.bankAtasNama ?? "",
    bankVerified: profile?.bankVerified ?? false,
    ...(profile?.pendingReviewNote ? { pendingReviewNote: profile.pendingReviewNote } : {}),
  };
}

export function composeLedger(
  row: LedgerRow,
  writerNama: string,
  payoutKodeById: Map<string, string>,
): RoyaltyLedgerEntry {
  return {
    id: row.id,
    userId: row.userId,
    date: tanggalIso(row.createdAt),
    createdAtMs: row.createdAt,
    writer: writerNama,
    desc: row.keterangan,
    type: row.tipe as RoyaltyLedgerType,
    amount: row.jumlah,
    ...(row.orderKode ? { orderCode: row.orderKode } : {}),
    ...(row.payoutId ? { payoutId: payoutKodeById.get(row.payoutId) ?? row.payoutId } : {}),
  };
}

function rekeningLabelFromSnapshot(
  snap: { bankNama: string; bankNo: string; bankAtasNama: string } | null,
): string {
  return snap
    ? `${snap.bankNama} ${snap.bankNo} a.n. ${snap.bankAtasNama}`
    : "Rekening belum lengkap";
}

export function composePayout(row: PayoutRow, writerNama: string): PayoutRecord {
  return {
    id: row.kode,
    userId: row.userId,
    period: row.periode,
    writer: writerNama,
    balance: row.totalBruto,
    tax: row.potonganPajak,
    net: row.netto,
    bank: rekeningLabelFromSnapshot(row.rekeningSnapshot),
    status:
      row.status === "dibayar"
        ? "Dibayar"
        : row.status === "rolled_over"
          ? "Rolled over"
          : "Menunggu transfer",
    ...(row.dibayarAt ? { paidAt: tanggalIso(row.dibayarAt) } : {}),
    ...(row.buktiTransferPath
      ? { proofFile: namaFile(row.buktiTransferPath), proofKey: row.buktiTransferPath }
      : {}),
    ...(row.rolloverReason ? { rolloverReason: row.rolloverReason } : {}),
  };
}

export function composeRefund(
  row: RefundRow,
  entityLabel: string,
  refs: { orderCode?: string; projectId?: string },
): RefundRecord {
  return {
    code: row.kode,
    entityType: refs.orderCode ? "order" : "jasa",
    entity: entityLabel,
    ...(refs.orderCode ? { orderCode: refs.orderCode } : {}),
    ...(refs.projectId ? { projectId: refs.projectId } : {}),
    ...(row.rekeningTujuan ? { recipientBank: row.rekeningTujuan } : {}),
    amount: row.nominal,
    reason: row.alasan,
    status: row.status === "selesai" ? "Selesai" : "Diproses",
    ...(row.buktiTransferPath ? { proofFile: namaFile(row.buktiTransferPath) } : {}),
    date: tanggalIso(row.createdAt),
  };
}

export function composeIsbn(
  row: IsbnRow,
  proyek: ProyekRow,
  writerNama: string,
  buku: BukuRow | null,
): IsbnRecord {
  return {
    projectId: proyek.kode.toLowerCase(),
    projectCode: proyek.kode,
    title: proyek.judul,
    writer: writerNama,
    ...(buku?.slug ? { productSlug: buku.slug } : {}),
    submittedAt: row.diajukanAt ? tanggalIso(row.diajukanAt) : "—",
    status:
      row.status === "terbit"
        ? "Terbit"
        : row.status === "diajukan"
          ? "Diajukan"
          : "Belum diajukan",
    isbnCetak: row.isbnCetak ?? "",
    isbnDigital: row.isbnDigital ?? "",
    legal: {
      depositEksemplar: row.checklistLegal["depositEksemplar"] === true,
      haki: row.checklistLegal["haki"] === true,
    },
  };
}

export function composeNotification(
  row: NotifikasiRow,
  audience: AppNotification["audience"],
  recipientNama: string,
): AppNotification {
  return {
    id: row.id,
    audience,
    ...(recipientNama ? { recipientName: recipientNama } : {}),
    title: row.judul,
    detail: row.isi,
    to: row.link,
    unread: row.dibacaAt === null,
    createdAt: labelWaktu(row.createdAt),
  };
}
