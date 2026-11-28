// Aksi pembeli (order, bukti transfer, komplain, lisensi) + aksi POD admin.
// Semua harga/ongkir divalidasi ulang di server — client tidak dipercaya.

import { createServerFn } from "@tanstack/react-start";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { calculateRoyaltyAmount, generateTrackingUrl } from "@/lib/domain/state-machine";
import type { AdminOrder } from "@/lib/admin-data";
import { getDb, getR2 } from "../../server/db";
import { getCurrentUser, requireAdmin, requireUser } from "../../server/auth";
import {
  audit,
  claimOrderStatus,
  countDitolak,
  getInvoiceByPesanan,
  getOrderByKode,
  notifyAdmins,
  notifyUser,
  resolveBookAuthorUserId,
  resolveRekeningByLabel,
  HOUR_MS,
} from "../../server/api/helpers";
import { composeOrdersFrom } from "../../server/api/internal";
import { loadAll } from "../../server/api/load";
import {
  bukuToko,
  formatBuku,
  invoice as invoiceTable,
  komplain,
  lisensiDigital,
  lisensiUnduhan,
  masterVersi,
  pembayaran as pembayaranTable,
  pesanan as pesananTable,
  pesananItem as pesananItemTable,
  pengirimanUlang,
  refund as refundTable,
  refundItem as refundItemTable,
  royaltiLedger,
  users as usersTable,
} from "../../server/schema";
import { getSettings } from "../../server/settings";
import { kodeEksemplar, kodeLisensi, kodePesanan, kodeRefund, kodePengirimanUlang } from "../../server/codes";

const PROOF_MAX_BYTES = 5 * 1024 * 1024;
const PROOF_TYPES = ["image/jpeg", "image/png", "application/pdf"];

async function uploadProofFile(orderRef: string, file: File): Promise<string> {
  if (file.size > PROOF_MAX_BYTES) throw new Error("Ukuran bukti transfer maksimal 5 MB.");
  if (file.type && !PROOF_TYPES.includes(file.type)) {
    throw new Error("Format bukti harus JPG, PNG, atau PDF.");
  }
  const r2 = await getR2();
  const key = `proofs/${orderRef}/${Date.now()}-${file.name}`;
  await r2.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
  });
  return key;
}

// ---------- buat pesanan dari keranjang ----------

const createOrderSchema = z.object({
  items: z
    .array(z.object({ slug: z.string(), format: z.string(), qty: z.number().int().min(1).max(9) }))
    .min(1),
  address: z
    .object({
      full: z.string(),
      kecamatan: z.string(),
      kota: z.string(),
      postal: z.string(),
    })
    .optional(),
  recipientName: z.string().optional(),
  recipientPhone: z.string().optional(),
  courier: z.string().optional(),
  shippingCost: z.number(),
});

export const createOrder = createServerFn({ method: "POST" })
  .validator((input: unknown) => createOrderSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message?: string; order?: AdminOrder }> => {
    const user = await requireUser();
    const db = await getDb();

    // Validasi setiap item terhadap DB (harga selalu dari server).
    type ValidatedItem = {
      formatBukuId: string;
      slug: string;
      judul: string;
      format: string;
      jenis: "fisik" | "digital";
      qty: number;
      harga: number;
      beratGram: number;
    };
    const validated: ValidatedItem[] = [];
    for (const item of data.items) {
      const [buku] = await db
        .select()
        .from(bukuToko)
        .where(eq(bukuToko.slug, item.slug))
        .limit(1);
      if (!buku || buku.status !== "terbit") {
        return { ok: false, message: `Buku ${item.slug} belum tersedia untuk dibeli.` };
      }
      const [fmt] = await db
        .select()
        .from(formatBuku)
        .where(
          and(
            eq(formatBuku.bukuTokoId, buku.id),
            eq(formatBuku.format, item.format as import("@/lib/publishing-data").BookFormatName),
          ),
        )
        .limit(1);
      if (!fmt || !fmt.aktif) {
        return { ok: false, message: `Format ${item.format} tidak tersedia.` };
      }
      if (fmt.format !== "Cetak") {
        // Lisensi digital 1× per akun per format buku:
        const existing = await db
          .select({ id: lisensiDigital.id })
          .from(lisensiDigital)
          .where(and(eq(lisensiDigital.userId, user.id), eq(lisensiDigital.formatBukuId, fmt.id)))
          .limit(1);
        if (existing.length > 0) {
          return {
            ok: false,
            message: `Anda sudah memiliki lisensi ${buku.judul} (${fmt.format}).`,
          };
        }
      }
      validated.push({
        formatBukuId: fmt.id,
        slug: buku.slug,
        judul: buku.judul,
        format: fmt.format,
        jenis: fmt.format === "Cetak" ? "fisik" : "digital",
        qty: item.qty,
        harga:
          fmt.hargaDiskon && fmt.hargaDiskon > 0 && fmt.hargaDiskon < fmt.harga
            ? fmt.hargaDiskon
            : fmt.harga,
        beratGram: fmt.beratGram ?? 300,
      });
    }

    const subtotal = validated.reduce((s, i) => s + i.harga * i.qty, 0);
    const hasPhysical = validated.some((i) => i.jenis === "fisik");
    const shipping = hasPhysical ? Math.max(0, Math.round(data.shippingCost)) : 0;
    const beratTotal = validated.reduce((s, i) => (i.jenis === "fisik" ? s + i.beratGram * i.qty : s), 0);

    const orderKode = await kodePesanan(db);
    const now = Date.now();
    const settings = await getSettings(db);

    const [pesanan] = await db
      .insert(pesananTable)
      .values({
        kode: orderKode,
        userId: user.id,
        jenis: "toko",
        status: "menunggu_pembayaran",
        subtotal,
        ongkir: shipping,
        total: subtotal + shipping,
        ...(data.courier ? { kurir: data.courier } : {}),
        ...(hasPhysical && data.address
          ? {
              alamatSnapshot: {
                nama: data.recipientName ?? user.nama,
                phone: data.recipientPhone ?? user.phone ?? "",
                full: data.address.full,
                kecamatan: data.address.kecamatan,
                kota: data.address.kota,
                postal: data.address.postal,
              },
            }
          : {}),
        beratTotalGram: beratTotal,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!pesanan) throw new Error("Gagal membuat pesanan.");

    await db.insert(pesananItemTable).values(
      validated.map((i) => ({
        pesananId: pesanan.id,
        formatBukuId: i.formatBukuId,
        jenis: i.jenis,
        slugSnapshot: i.slug,
        judulSnapshot: i.judul,
        formatSnapshot: i.format,
        hargaSnapshot: i.harga,
        qty: i.qty,
        statusCetak: "-",
      })),
    );

    const invoiceKode = `INV-${orderKode}`;
    await db.insert(invoiceTable).values({
      kode: invoiceKode,
      tipe: "order",
      pesananId: pesanan.id,
      userId: user.id,
      jumlah: subtotal + shipping,
      status: "menunggu_pembayaran",
      kadaluarsaAt: now + settings.orderExpiryHours * HOUR_MS,
      createdAt: now,
      updatedAt: now,
    });

    const orderView = await composeSingleOrder(orderKode);
    return orderView ? { ok: true as const, order: orderView } : { ok: true as const };
  });

async function composeSingleOrder(orderKode: string): Promise<AdminOrder | null> {
  const rows = await loadAll();
  const order = composeOrdersFrom(rows).find((o) => o.code === orderKode);
  return order ?? null;
}

// ---------- perpanjang & batalkan ----------

export const extendOrderDeadline = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ orderCode: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order || order.userId !== user.id) return { ok: false, message: "Pesanan tidak ditemukan." };
    const invoice = await getInvoiceByPesanan(db, order.id);
    if (!invoice) return { ok: false, message: "Invoice tidak ditemukan." };
    if (invoice.extendedCount >= 1) {
      return { ok: false, message: "Batas perpanjangan maksimal 1× sudah digunakan. Silakan buat ulang pesanan." };
    }
    const rejects = await countDitolak(db, invoice.id);
    if (rejects > 0) {
      return { ok: false, message: "Pesanan dengan riwayat penolakan bukti tidak dapat diperpanjang manual." };
    }
    const settings = await getSettings(db);
    await db
      .update(invoiceTable)
      .set({
        kadaluarsaAt: Date.now() + settings.orderExpiryHours * HOUR_MS,
        extendedCount: invoice.extendedCount + 1,
        updatedAt: Date.now(),
      })
      .where(eq(invoiceTable.id, invoice.id));
    return {
      ok: true,
      message: `Batas waktu diperpanjang ${settings.orderExpiryHours} jam (1/1 kesempatan).`,
    };
  });

export const cancelOrder = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ orderCode: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order || order.userId !== user.id) return { ok: false, message: "Pesanan tidak ditemukan." };
    if (
      !["menunggu_pembayaran", "menunggu_verifikasi"].includes(order.status) &&
      order.status !== "dibayar"
    ) {
      return { ok: false, message: "Pesanan pada status ini tidak dapat dibatalkan." };
    }
    if (order.status === "dibayar") {
      return { ok: false, message: "Pesanan sudah dibayar — gunakan komplain/refund." };
    }
    const claimed = await claimOrderStatus(db, order.kode, order.status, "dibatalkan");
    if (!claimed) return { ok: false, message: "Status pesanan sudah berubah." };
    const invoice = await getInvoiceByPesanan(db, order.id);
    if (invoice && invoice.status !== "lunas") {
      await db
        .update(invoiceTable)
        .set({ status: "void", updatedAt: Date.now() })
        .where(eq(invoiceTable.id, invoice.id));
    }
    return { ok: true, message: "Pesanan dibatalkan." };
  });

export const confirmOrderReceived = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ orderCode: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order || order.userId !== user.id) return { ok: false, message: "Pesanan tidak ditemukan." };
    const claimed = await claimOrderStatus(db, order.kode, "dikirim", "selesai");
    if (!claimed) return { ok: false, message: "Pesanan belum dalam status dikirim." };
    return { ok: true, message: "Terima kasih — pesanan ditandai selesai." };
  });

// ---------- bukti transfer ----------

export const submitOrderPaymentProof = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const fd = data as FormData;
    const orderCode = String(fd.get("orderCode") ?? "");
    const file = fd.get("file");
    const senderName = String(fd.get("senderName") ?? "").trim();
    const senderBank = String(fd.get("senderBank") ?? "").trim();
    const targetAccount = String(fd.get("targetAccount") ?? "").trim();
    const transferDate = String(fd.get("transferDate") ?? "").trim();
    const senderNote = String(fd.get("senderNote") ?? "").trim();
    const nominal = Number(fd.get("nominal") ?? 0);

    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Lampirkan foto/PDF bukti transfer." };
    }
    if (!senderName || !senderBank || !transferDate || nominal <= 0) {
      return { ok: false, message: "Lengkapi data pengirim, tanggal, dan nominal transfer." };
    }

    const order = await getOrderByKode(db, orderCode);
    if (!order || order.userId !== user.id) return { ok: false, message: "Pesanan tidak ditemukan." };
    if (order.status !== "menunggu_pembayaran" && order.status !== "menunggu_verifikasi") {
      return { ok: false, message: "Pesanan tidak sedang menunggu pembayaran." };
    }
    const invoice = await getInvoiceByPesanan(db, order.id);
    if (!invoice) return { ok: false, message: "Invoice tidak ditemukan." };

    const rekening = await resolveRekeningByLabel(db, targetAccount);
    if (!rekening) return { ok: false, message: "Rekening tujuan tidak tersedia." };

    const buktiPath = await uploadProofFile(order.kode, file);
    const now = Date.now();

    // Bukti lama yang masih menunggu verifikasi digantikan (bukan dihitung penolakan).
    await db
      .delete(pembayaranTable)
      .where(and(eq(pembayaranTable.invoiceId, invoice.id), eq(pembayaranTable.status, "menunggu_verifikasi")));

    await db.insert(pembayaranTable).values({
      invoiceId: invoice.id,
      rekeningBankId: rekening.id,
      namaPengirim: senderName,
      bankAsal: senderBank,
      nominal,
      transferAt: new Date(`${transferDate}T00:00:00Z`).getTime() || now,
      catatanPengirim: senderNote || null,
      buktiPath,
      status: "menunggu_verifikasi",
      createdAt: now,
      updatedAt: now,
    });

    await db
      .update(invoiceTable)
      .set({ status: "menunggu_verifikasi", updatedAt: now })
      .where(eq(invoiceTable.id, invoice.id));
    await claimOrderStatus(db, order.kode, order.status, "menunggu_verifikasi");

    await notifyAdmins(db, {
      tipe: "verifikasi",
      judul: `Bukti transfer order ${order.kode} menunggu verifikasi`,
      isi: `${senderName} (${senderBank}) melaporkan transfer Rp${nominal.toLocaleString("id-ID")}.`,
      link: "/admin/verifikasi",
    });
    await audit(db, {
      userId: user.id,
      aksi: "upload_bukti_order",
      entitas: "pesanan",
      entitasId: order.kode,
      payload: { nominal, bank: senderBank },
    });
    return { ok: true, message: "Bukti transfer terkirim — menunggu verifikasi admin (maks. 24 jam)." };
  });

// ---------- komplain & kuota ----------

export const submitOrderComplaint = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ orderCode: z.string(), itemIds: z.array(z.string()), reason: z.string() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order || order.userId !== user.id) return { ok: false, message: "Pesanan tidak ditemukan." };
    await db.insert(komplain).values({
      pesananId: order.id,
      userId: user.id,
      alasan: data.reason.trim(),
      itemIds: data.itemIds,
      status: "terbuka",
    });
    await notifyAdmins(db, {
      tipe: "komplain",
      judul: `Komplain baru pada order ${order.kode}`,
      isi: data.reason.trim(),
      link: `/admin/pesanan/${order.kode}`,
    });
    return { ok: true, message: "Komplain terkirim — admin akan menindaklanjuti." };
  });

export const requestQuotaReset = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ licenseId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const [lisensi] = await db
      .select()
      .from(lisensiDigital)
      .where(and(eq(lisensiDigital.kode, data.licenseId), eq(lisensiDigital.userId, user.id)))
      .limit(1);
    if (!lisensi) return { ok: false, message: "Lisensi tidak ditemukan." };
    if (lisensi.resetRequested) return { ok: true, message: "Permintaan reset sudah dikirim sebelumnya." };
    await db
      .update(lisensiDigital)
      .set({ resetRequested: true, updatedAt: Date.now() })
      .where(eq(lisensiDigital.id, lisensi.id));
    await notifyAdmins(db, {
      tipe: "kuota",
      judul: "Permintaan reset kuota unduhan",
      isi: `${user.nama} meminta reset kuota lisensi ${lisensi.kode}.`,
      link: "/admin/keuangan",
    });
    return { ok: true, message: "Permintaan reset kuota terkirim ke admin." };
  });

// Unduhan e-book kini lewat tautan token (/unduh/<token>) yang di-streaming dari R2 —
// tidak lagi mengirim byte lewat RPC base64 (file besar tidak menggelembungkan memori).
export const requestLicenseDownload = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ licenseId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{
    ok: boolean;
    message?: string;
    url?: string;
    fileName?: string;
    quotaLeft?: number;
  }> => {
    const user = await requireUser();
    const db = await getDb();
    const [lisensi] = await db
      .select({
        kode: lisensiDigital.kode,
        token: lisensiDigital.token,
        aktif: lisensiDigital.aktif,
        downloadCount: lisensiDigital.downloadCount,
        maxDownload: lisensiDigital.maxDownload,
      })
      .from(lisensiDigital)
      .where(and(eq(lisensiDigital.kode, data.licenseId), eq(lisensiDigital.userId, user.id)))
      .limit(1);

    if (!lisensi) return { ok: false, message: "Lisensi tidak ditemukan." };
    if (!lisensi.aktif) return { ok: false, message: "Lisensi nonaktif (direfund)." };
    const quotaLeft = Math.max(0, lisensi.maxDownload - lisensi.downloadCount);
    if (quotaLeft <= 0) {
      return { ok: false, message: "Kuota unduhan habis — minta reset ke admin." };
    }

    return { ok: true, url: `/unduh/${lisensi.token}`, quotaLeft };
  });

// ---------- admin: POD & pengiriman ----------

export const toggleOrderItemPrinted = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ orderCode: z.string(), itemId: z.string(), printed: z.boolean() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order) return { ok: false, message: "Pesanan tidak ditemukan." };
    await db
      .update(pesananItemTable)
      .set({ statusCetak: data.printed ? "dicetak" : "-", updatedAt: Date.now() })
      .where(and(eq(pesananItemTable.id, data.itemId), eq(pesananItemTable.pesananId, order.id)));
    if (data.printed && order.status === "dibayar") {
      await claimOrderStatus(db, order.kode, "dibayar", "diproses_cetak");
    }
    return { ok: true, message: data.printed ? "Item ditandai tercetak." : "Tanda cetak dilepas." };
  });

export const advanceOrderStatus = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ orderCode: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order) return { ok: false, message: "Pesanan tidak ditemukan." };
    if (order.status === "dibayar") {
      await claimOrderStatus(db, order.kode, "dibayar", "diproses_cetak");
      return { ok: true, message: "Pesanan masuk antrean cetak." };
    }
    if (order.status === "diproses_cetak") {
      await db
        .update(pesananItemTable)
        .set({ statusCetak: "dicetak", updatedAt: Date.now() })
        .where(and(eq(pesananItemTable.pesananId, order.id), eq(pesananItemTable.jenis, "fisik")));
      await claimOrderStatus(db, order.kode, "diproses_cetak", "dikemas");
      return { ok: true, message: "Semua item fisik ditandai tercetak — pesanan dikemas." };
    }
    return { ok: false, message: "Status pesanan tidak dapat dimajukan dari sini." };
  });

export const createOrderShipment = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ orderCode: z.string(), courier: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message?: string; resi?: string }> => {
    await requireAdmin();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order) return { ok: false, message: "Pesanan tidak ditemukan." };
    const claimed = await claimOrderStatus(db, order.kode, "dikemas", "dikirim");
    if (!claimed) return { ok: false, message: "Pesanan belum dikemas." };

    const lower = data.courier.toLowerCase();
    const prefix = lower.includes("jne") ? "JNE" : lower.includes("j&t") ? "JT" : lower.includes("sicepat") ? "SCP" : "ANT";
    const resi = `${prefix}${String(Date.now()).slice(-8)}`;
    const trackingUrl = generateTrackingUrl(data.courier, resi);
    await db
      .update(pesananTable)
      .set({ kurir: data.courier, resi, trackingUrl, updatedAt: Date.now() })
      .where(eq(pesananTable.id, order.id));

    const buyer = (await db.select().from(usersTable).where(eq(usersTable.id, order.userId)).limit(1))[0];
    if (buyer) {
      await notifyUser(db, buyer.id, {
        judul: `Order ${order.kode} dikirim`,
        isi: `Paket dikirim via ${data.courier} — resi ${resi}.`,
        link: `/pesanan/${order.kode}`,
      });
    }
    await audit(db, { aksi: "kirim_pesanan", entitas: "pesanan", entitasId: order.kode, payload: { kurir: data.courier, resi } });
    return { ok: true, resi };
  });

export const markOrderCompleted = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ orderCode: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order) return { ok: false, message: "Pesanan tidak ditemukan." };
    const claimed = await claimOrderStatus(db, order.kode, order.status, "selesai");
    if (!claimed) return { ok: false, message: "Transisi status tidak sah." };
    return { ok: true, message: "Pesanan ditandai selesai." };
  });

export const createReplacementShipment = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ orderCode: z.string(), reason: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order) return { ok: false, message: "Pesanan tidak ditemukan." };
    const existing = await db
      .select()
      .from(pengirimanUlang)
      .where(eq(pengirimanUlang.pesananId, order.id));
    const kode = await kodePengirimanUlang(db, order.kode, existing.length + 1);
    await db.insert(pengirimanUlang).values({
      kode,
      pesananId: order.id,
      alasan: data.reason.trim() || "Kirim ulang POD baru (buku rusak/gagal antar)",
      status: "diproses_cetak",
    });
    const open = await db
      .select()
      .from(komplain)
      .where(and(eq(komplain.pesananId, order.id), eq(komplain.status, "terbuka")));
    if (open.length > 0) {
      await db
        .update(komplain)
        .set({ status: "ditangani", resolusi: "kirim_ulang", updatedAt: Date.now() })
        .where(inArray(komplain.id, open.map((k) => k.id)));
    }
    const buyer = (await db.select().from(usersTable).where(eq(usersTable.id, order.userId)).limit(1))[0];
    if (buyer) {
      await notifyUser(db, buyer.id, {
        judul: `Kirim ulang POD ${kode} diproses`,
        isi: "Penggantian cetak masuk antrean POD — resi menyusul.",
        link: `/pesanan/${order.kode}`,
      });
    }
    return { ok: true, message: `Kirim ulang ${kode} dibuat.` };
  });

export const createOrderRefund = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({
      orderCode: z.string(),
      reason: z.string(),
      amount: z.number(),
      itemIds: z.array(z.string()),
    }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const order = await getOrderByKode(db, data.orderCode);
    if (!order) return { ok: false, message: "Pesanan tidak ditemukan." };
    if (order.jenis === "eksemplar_penulis") {
      return { ok: false, message: "Pesanan eksemplar penulis tidak dapat direfund." };
    }
    if (!["dibayar", "diproses_cetak", "dikemas", "dikirim", "selesai", "direfund_sebagian"].includes(order.status)) {
      return { ok: false, message: "Pesanan pada status ini tidak dapat direfund." };
    }
    const refundAmount = Math.round(data.amount);
    if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > order.total) {
      return { ok: false, message: `Nominal refund harus antara Rp1 dan Rp${order.total.toLocaleString("id-ID")}.` };
    }

    const items = await db.select().from(pesananItemTable).where(eq(pesananItemTable.pesananId, order.id));
    const targetIds = new Set(data.itemIds.length > 0 ? data.itemIds : items.map((i) => i.id));
    const candidateIds = items.filter((i) => targetIds.has(i.id) && !i.refunded).map((i) => i.id);
    if (candidateIds.length === 0) return { ok: false, message: "Item sudah direfund sebelumnya." };

    const now = Date.now();
    const claimedTargets = await db
      .update(pesananItemTable)
      .set({ refunded: true, updatedAt: now })
      .where(
        and(
          eq(pesananItemTable.pesananId, order.id),
          inArray(pesananItemTable.id, candidateIds),
          eq(pesananItemTable.refunded, false),
        ),
      )
      .returning();
    if (claimedTargets.length === 0) return { ok: false, message: "Item sudah direfund sebelumnya." };

    const bukuBySlug = new Map((await db.select().from(bukuToko)).map((b) => [b.slug, b]));

    const kode = await kodeRefund(db);
    const [refundRow] = await db
      .insert(refundTable)
      .values({
        kode,
        pesananId: order.id,
        userId: order.userId,
        nominal: refundAmount,
        alasan: data.reason.trim(),
        status: "diproses",
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!refundRow) throw new Error("Gagal membuat refund.");

    for (const item of claimedTargets) {
      await db.insert(refundItemTable).values({
        refundId: refundRow.id,
        pesananItemId: item.id,
        qty: item.qty,
        nominal: item.hargaSnapshot * item.qty,
        createdAt: now,
        updatedAt: now,
      });
      // Storno royalti (ledger append-only) + nonaktifkan lisensi.
      const itemLedger = await db
        .select()
        .from(royaltiLedger)
        .where(eq(royaltiLedger.pesananItemId, item.id));
      const hasStorno = itemLedger.some((l) => l.tipe === "storno");
      if (!hasStorno) {
        const origRoyalty = itemLedger.find(
          (l) => l.tipe === "penjualan_cetak" || l.tipe === "penjualan_digital",
        );
        let stornoUserId: string | null = origRoyalty?.userId ?? null;
        let stornoAmount = origRoyalty?.jumlah ?? 0;
        let stornoProyekId: string | null = origRoyalty?.proyekId ?? null;

        if (!origRoyalty) {
          const buku = bukuBySlug.get(item.slugSnapshot);
          if (buku) {
            const rate = item.jenis === "fisik" ? buku.royaltiCetak : buku.royaltiDigital;
            stornoAmount = calculateRoyaltyAmount(item.hargaSnapshot, item.qty, rate);
            stornoProyekId = buku.proyekId ?? null;
            if (stornoAmount > 0) {
              stornoUserId = await resolveBookAuthorUserId(db, buku);
            }
          }
        }
        if (stornoAmount > 0 && stornoUserId) {
          await db.insert(royaltiLedger).values({
            userId: stornoUserId,
            proyekId: stornoProyekId,
            pesananItemId: item.id,
            tipe: "storno",
            jumlah: -stornoAmount,
            keterangan: `Storno ${item.qty}× ${item.formatSnapshot} — ${item.judulSnapshot} (${order.kode} direfund)`,
            orderKode: order.kode,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
      await db
        .update(lisensiDigital)
        .set({ aktif: false, updatedAt: now })
        .where(eq(lisensiDigital.pesananItemId, item.id));
    }

    const remainingItems = await db
      .select({ id: pesananItemTable.id })
      .from(pesananItemTable)
      .where(and(eq(pesananItemTable.pesananId, order.id), eq(pesananItemTable.refunded, false)));
    const allRefunded = remainingItems.length === 0;
    await claimOrderStatus(db, order.kode, order.status, allRefunded ? "direfund" : "direfund_sebagian");

    const open = await db
      .select()
      .from(komplain)
      .where(and(eq(komplain.pesananId, order.id), eq(komplain.status, "terbuka")));
    if (open.length > 0) {
      await db
        .update(komplain)
        .set({ status: "ditangani", resolusi: "refund", updatedAt: now })
        .where(inArray(komplain.id, open.map((k) => k.id)));
    }

    await notifyUser(db, order.userId, {
      judul: `Refund ${kode} sedang diproses`,
      isi: `Refund Rp${Math.round(data.amount).toLocaleString("id-ID")} untuk order ${order.kode} — bukti transfer menyusul.`,
      link: `/pesanan/${order.kode}`,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "refund_pesanan",
      entitas: "pesanan",
      entitasId: order.kode,
      payload: { kode, nominal: data.amount, itemIds: [...targetIds] },
    });
    return { ok: true, message: `Refund ${kode} dibuat.` };
  });

export const resetLicenseQuota = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ licenseId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const settings = await getSettings(db);
    const [lisensi] = await db
      .select()
      .from(lisensiDigital)
      .where(eq(lisensiDigital.kode, data.licenseId))
      .limit(1);
    if (!lisensi) return { ok: false, message: "Lisensi tidak ditemukan." };
    await db
      .update(lisensiDigital)
      .set({
        downloadCount: 0,
        maxDownload: settings.maxDownloadDigital,
        resetRequested: false,
        updatedAt: Date.now(),
      })
      .where(eq(lisensiDigital.id, lisensi.id));
    await notifyUser(db, lisensi.userId, {
      judul: "Kuota unduhan direset",
      isi: `Kuota lisensi ${lisensi.kode} kembali ${settings.maxDownloadDigital}×.`,
      link: "/library",
    });
    return { ok: true, message: `Kuota lisensi ${lisensi.kode} direset.` };
  });


