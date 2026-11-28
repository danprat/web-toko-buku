// Helper komposisi internal (server-side) — dipakai modul RPC di state.ts.
// BUKAN untuk diimpor client: hanya berisi fungsi biasa.

import type {
  AdminOrder,
  IsbnRecord,
  PayoutRecord,
  RefundRecord,
  VerificationItem,
} from "@/lib/admin-data";
import type { AppNotification } from "@/lib/domain/enums";
import type { AuthorProfile, AuthorProject, RoyaltyLedgerEntry } from "@/lib/author-data";
import type { DigitalLicense } from "@/lib/publishing-data";
import type { InvoiceRow } from "../views";
import {
  composeAuthorProfile,
  composeIsbn,
  composeLedger,
  composeLicense,
  composeNotification,
  composeOrder,
  composePayout,
  composeProject,
  composeRefund,
  composeVerification,
} from "../views";
import { formatRekeningLabel } from "./helpers";
import { loadAllFrom, type AllRows } from "./load";

type OrderRow = AllRows["pesananRows"][number];
type UserRowT = AllRows["userRows"][number];

export { loadAll } from "./load";

export function composeOrdersFrom(
  rows: AllRows,
  filter?: (p: { pesanan: OrderRow; buyer: UserRowT }) => boolean,
): AdminOrder[] {
  const userById = new Map(rows.userRows.map((u) => [u.id, u]));
  const proyekKodeById = new Map(rows.proyekRows.map((p) => [p.id, p.kode]));
  const invoiceByPesanan = new Map<string, InvoiceRow>();
  for (const inv of rows.invoiceRows) {
    if (inv.pesananId && inv.tipe === "order") invoiceByPesanan.set(inv.pesananId, inv);
  }
  const itemByPesanan = new Map<string, typeof rows.itemRows>();
  for (const item of rows.itemRows) {
    const list = itemByPesanan.get(item.pesananId) ?? [];
    list.push(item);
    itemByPesanan.set(item.pesananId, list);
  }
  const lisensiByItem = new Map(rows.lisensiRows.map((l) => [l.pesananItemId, l]));
  const refundByPesanan = new Map<string, typeof rows.refundRows>();
  for (const r of rows.refundRows) {
    if (!r.pesananId) continue;
    const list = refundByPesanan.get(r.pesananId) ?? [];
    list.push(r);
    refundByPesanan.set(r.pesananId, list);
  }
  const pengirimanByPesanan = new Map<string, typeof rows.pengirimanRows>();
  for (const r of rows.pengirimanRows) {
    const list = pengirimanByPesanan.get(r.pesananId) ?? [];
    list.push(r);
    pengirimanByPesanan.set(r.pesananId, list);
  }
  const komplainByPesanan = new Map<string, typeof rows.komplainRows>();
  for (const k of rows.komplainRows) {
    const list = komplainByPesanan.get(k.pesananId) ?? [];
    list.push(k);
    komplainByPesanan.set(k.pesananId, list);
  }

  const results: AdminOrder[] = [];
  for (const pesanan of rows.pesananRows) {
    const buyer = userById.get(pesanan.userId);
    if (!buyer) continue;
    if (filter && !filter({ pesanan, buyer })) continue;
    const invoice = invoiceByPesanan.get(pesanan.id) ?? null;
    const bayarRows = invoice
      ? rows.pembayaranRows
          .filter((p) => p.invoiceId === invoice.id)
          .sort((a, b) => b.createdAt - a.createdAt)
      : [];
    const ditolak = bayarRows.filter((p) => p.status === "ditolak");
    const latestRekening = bayarRows[0]
      ? rows.rekeningRows.find((r) => r.id === bayarRows[0]!.rekeningBankId)
      : undefined;
    const rekeningLabel = latestRekening ? formatRekeningLabel(latestRekening) : null;
    results.push(
      composeOrder({
        pesanan,
        buyer,
        items: itemByPesanan.get(pesanan.id) ?? [],
        lisensiPerItem: lisensiByItem,
        invoice,
        latestPembayaran: bayarRows[0] ?? null,
        rekeningLabel,
        rejectCount: ditolak.length,
        lastRejectReason: ditolak[0]?.catatanAdmin ?? null,
        refunds: (refundByPesanan.get(pesanan.id) ?? []).sort((a, b) => a.createdAt - b.createdAt),
        replacements: (pengirimanByPesanan.get(pesanan.id) ?? []).sort(
          (a, b) => a.createdAt - b.createdAt,
        ),
        komplains: (komplainByPesanan.get(pesanan.id) ?? []).sort(
          (a, b) => a.createdAt - b.createdAt,
        ),
        proyekKodeById,
      }),
    );
  }
  return results.sort((a, b) => b.code.localeCompare(a.code));
}

export function composeLicensesFrom(
  rows: AllRows,
  filter?: (l: AllRows["lisensiRows"][number], o: UserRowT) => boolean,
): DigitalLicense[] {
  const bukuBySlug = new Map(rows.bukuRows.map((b) => [b.slug, b]));
  const itemById = new Map(rows.itemRows.map((i) => [i.id, i]));
  const pesananById = new Map(rows.pesananRows.map((p) => [p.id, p]));
  const userById = new Map(rows.userRows.map((u) => [u.id, u]));
  const out: DigitalLicense[] = [];
  for (const lisensi of rows.lisensiRows) {
    const item = itemById.get(lisensi.pesananItemId);
    const pesanan = item ? pesananById.get(item.pesananId) : undefined;
    const owner = userById.get(lisensi.userId);
    if (!item || !pesanan || !owner) continue;
    if (filter && !filter(lisensi, owner)) continue;
    out.push(
      composeLicense({
        lisensi,
        item,
        pesanan,
        owner,
        buku: bukuBySlug.get(item.slugSnapshot),
      }),
    );
  }
  return out.sort((a, b) => b.licensedAt.localeCompare(a.licensedAt));
}

export function composeProjectsFrom(
  rows: AllRows,
  filter?: (p: { proyek: AllRows["proyekRows"][number]; writer: UserRowT }) => boolean,
): AuthorProject[] {
  const userById = new Map(rows.userRows.map((u) => [u.id, u]));
  const profileByUser = new Map(rows.profileRows.map((p) => [p.userId, p]));
  const paketById = new Map(rows.paketRows.map((p) => [p.id, p]));
  const addonById = new Map(rows.addonRows.map((a) => [a.id, a]));
  const bukuByProyek = new Map(
    rows.bukuRows.filter((b) => b.proyekId).map((b) => [b.proyekId!, b]),
  );
  const isbnByProyek = new Map(rows.isbnRows.map((i) => [i.proyekId, i]));
  const proyekById = new Map(rows.proyekRows.map((p) => [p.id, p]));
  const jasaInvoiceByProyek = new Map<string, InvoiceRow>();
  const scopeInvoicesByProyek = new Map<string, InvoiceRow[]>();
  for (const inv of rows.invoiceRows) {
    if (!inv.proyekId) continue;
    if (inv.tipe === "jasa_penerbitan") jasaInvoiceByProyek.set(inv.proyekId, inv);
    if (inv.tipe === "jasa_scope") {
      const list = scopeInvoicesByProyek.get(inv.proyekId) ?? [];
      list.push(inv);
      scopeInvoicesByProyek.set(inv.proyekId, list);
    }
  }
  const scopeRejectCounts = new Map<string, number>();
  for (const p of rows.pembayaranRows) {
    if (p.status === "ditolak") {
      scopeRejectCounts.set(p.invoiceId, (scopeRejectCounts.get(p.invoiceId) ?? 0) + 1);
    }
  }
  const refundByProyek = new Map<string, typeof rows.refundRows>();
  for (const r of rows.refundRows) {
    if (!r.proyekId) continue;
    const list = refundByProyek.get(r.proyekId) ?? [];
    list.push(r);
    refundByProyek.set(r.proyekId, list);
  }

  const out: AuthorProject[] = [];
  for (const proyek of rows.proyekRows) {
    const writer = userById.get(proyek.userId);
    if (!writer) continue;
    if (filter && !filter({ proyek, writer })) continue;
    const addOnNames = rows.proyekAddonRows
      .filter((pa) => pa.proyekId === proyek.id)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((pa) => addonById.get(pa.addonId)?.nama ?? "");
    const jasaInvoice = jasaInvoiceByProyek.get(proyek.id) ?? null;
    const buku = bukuByProyek.get(proyek.id) ?? null;
    const refunds = refundByProyek.get(proyek.id) ?? [];
    out.push(
      composeProject({
        proyek,
        writer,
        profile: profileByUser.get(proyek.userId) ?? null,
        paket: proyek.paketId ? (paketById.get(proyek.paketId) ?? null) : null,
        addOnNames,
        jasaInvoice,
        scopeInvoices: (scopeInvoicesByProyek.get(proyek.id) ?? []).sort(
          (a, b) => a.createdAt - b.createdAt,
        ),
        scopeRejectCounts,
        tahapRows: rows.tahapRows
          .filter((t) => t.proyekId === proyek.id)
          .sort((a, b) => a.createdAt - b.createdAt),
        revisiRows: rows.revisiRows.filter((m) =>
          rows.tahapRows.some((t) => t.proyekId === proyek.id && t.id === m.tahapId),
        ),
        riwayatRows: rows.riwayatRows.filter((r) => r.proyekId === proyek.id),
        isbnRow: isbnByProyek.get(proyek.id) ?? null,
        bukuRow: buku,
        bookSlug: buku?.slug ?? null,
        jasaPembayaranRows: jasaInvoice
          ? rows.pembayaranRows
              .filter((p) => p.invoiceId === jasaInvoice.id)
              .sort((a, b) => a.createdAt - b.createdAt)
          : [],
        jasaRekeningLabel: jasaRekeningLabelFor(rows, jasaInvoice),
        refundKode: refunds.sort((a, b) => b.createdAt - a.createdAt)[0]?.kode ?? null,
        refundSelesai: refunds.length > 0 && refunds.every((r) => r.status === "selesai"),
      }),
    );
  }
  return out.sort((a, b) => b.code.localeCompare(a.code));
}

export function composeVerificationsFrom(rows: AllRows): VerificationItem[] {
  const userById = new Map(rows.userRows.map((u) => [u.id, u]));
  const proyekById = new Map(rows.proyekRows.map((p) => [p.id, p]));
  const pesananById = new Map(rows.pesananRows.map((p) => [p.id, p]));
  const rekeningById = new Map(rows.rekeningRows.map((r) => [r.id, r]));
  const out: VerificationItem[] = [];
  for (const inv of rows.invoiceRows) {
    if (inv.status !== "menunggu_verifikasi") continue;
    const bayarRows = rows.pembayaranRows
      .filter((p) => p.invoiceId === inv.id && p.status === "menunggu_verifikasi")
      .sort((a, b) => b.createdAt - a.createdAt);
    const latest = bayarRows[0];
    if (!latest) continue;
    const rejectCount = rows.pembayaranRows.filter(
      (p) => p.invoiceId === inv.id && p.status === "ditolak",
    ).length;
    const pihak =
      inv.tipe === "order"
        ? pesananById.get(inv.pesananId ?? "")?.userId
          ? (userById.get(pesananById.get(inv.pesananId ?? "")!.userId)?.nama ?? "")
          : ""
        : (userById.get(inv.userId)?.nama ?? "");
    const reference =
      inv.tipe === "order"
        ? (pesananById.get(inv.pesananId ?? "")?.kode ?? "")
        : (proyekById.get(inv.proyekId ?? "")?.kode.toLowerCase() ?? "");
    const rekening = rekeningById.get(latest.rekeningBankId);
    out.push(
      composeVerification({
        pembayaran: latest,
        invoice: inv,
        rejectCount,
        pihak,
        reference,
        rekeningLabel: rekening ? formatRekeningLabel(rekening) : "",
      }),
    );
  }
  return out.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export function composeLedgerFrom(
  rows: AllRows,
  filter?: (l: AllRows["ledgerRows"][number], writer: string) => boolean,
): RoyaltyLedgerEntry[] {
  const userById = new Map(rows.userRows.map((u) => [u.id, u]));
  const payoutKodeById = new Map(rows.payoutRows.map((p) => [p.id, p.kode]));
  return rows.ledgerRows
    .filter((l) => {
      const writer = userById.get(l.userId);
      if (!writer) return false;
      return filter ? filter(l, writer.nama) : true;
    })
    .map((l) => composeLedger(l, userById.get(l.userId)?.nama ?? "", payoutKodeById))
    .sort((a, b) => {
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
}

export function composePayoutsFrom(
  rows: AllRows,
  filter?: (p: AllRows["payoutRows"][number], writer: string) => boolean,
): PayoutRecord[] {
  const userById = new Map(rows.userRows.map((u) => [u.id, u]));
  return rows.payoutRows
    .map((p) => {
      const writer = userById.get(p.userId);
      if (!writer) return null;
      if (filter && !filter(p, writer.nama)) return null;
      return composePayout(p, writer.nama);
    })
    .filter((p): p is PayoutRecord => p !== null)
    .sort((a, b) => b.period.localeCompare(a.period) || b.id.localeCompare(a.id));
}

export function composeRefundsFrom(rows: AllRows): RefundRecord[] {
  const proyekById = new Map(rows.proyekRows.map((p) => [p.id, p]));
  return rows.refundRows
    .map((r) => {
      if (r.pesananId) {
        const order = rows.pesananRows.find((p) => p.id === r.pesananId);
        const buyer = order ? rows.userRows.find((u) => u.id === order.userId) : undefined;
        const sebagian = rows.refundItemRows.filter((ri) => ri.refundId === r.id).length > 0;
        return composeRefund(
          r,
          `Order ${order?.kode ?? ""} — ${buyer?.nama ?? ""}${sebagian ? " (sebagian)" : ""}`,
          order?.kode ? { orderCode: order.kode } : {},
        );
      }
      const proyek = r.proyekId ? proyekById.get(r.proyekId) : undefined;
      return composeRefund(
        r,
        `Jasa ${proyek?.kode ?? ""} (${proyek?.judul ?? ""}) — ${rows.userRows.find((u) => u.id === r.userId)?.nama ?? ""}`,
        proyek ? { projectId: proyek.kode.toLowerCase() } : {},
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.code.localeCompare(a.code));
}

function jasaRekeningLabelFor(rows: AllRows, invoice: InvoiceRow | null): string | null {
  if (!invoice) return null;
  const latest = rows.pembayaranRows
    .filter((p) => p.invoiceId === invoice.id)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!latest) return null;
  const rekening = rows.rekeningRows.find((r) => r.id === latest.rekeningBankId);
  return rekening ? formatRekeningLabel(rekening) : null;
}

export function composeIsbnFrom(rows: AllRows): IsbnRecord[] {
  const proyekById = new Map(rows.proyekRows.map((p) => [p.id, p]));
  const bukuByProyek = new Map(
    rows.bukuRows.filter((b) => b.proyekId).map((b) => [b.proyekId!, b]),
  );
  return rows.isbnRows
    .map((row) => {
      const proyek = proyekById.get(row.proyekId);
      if (!proyek) return null;
      const writer = rows.userRows.find((u) => u.id === proyek.userId);
      return composeIsbn(row, proyek, writer?.nama ?? "", bukuByProyek.get(proyek.id) ?? null);
    })
    .filter((r): r is IsbnRecord => r !== null)
    .sort((a, b) => b.projectCode.localeCompare(a.projectCode));
}

function notificationAudience(u: {
  role: string;
  isAdmin: boolean;
  isAuthor: boolean;
}): AppNotification["audience"] {
  if (u.isAdmin || u.role === "admin") return "admin";
  if (u.isAuthor || u.role === "penulis") return "penulis";
  return "pembaca";
}

export function composeNotificationsFrom(rows: AllRows, userId?: string): AppNotification[] {
  const userById = new Map(rows.userRows.map((u) => [u.id, u]));
  return rows.notifRows
    .filter((n) => (userId ? n.userId === userId : true))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((n) => {
      const user = userById.get(n.userId);
      return composeNotification(
        n,
        user ? notificationAudience(user) : "pembaca",
        user?.nama ?? "",
      );
    });
}

// ---------- bundle pembaca ----------
