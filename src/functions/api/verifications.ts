// Antrean verifikasi pembayaran admin — satu mesin untuk invoice order, jasa, dan scope.
// Aturan docs/04: nominal harus cocok, maks 2 penolakan, penolakan pertama +24 jam grace.

import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { calculateRoyaltyAmount } from "@/lib/domain/state-machine";
import { getDb } from "../../server/db";
import { requireAdmin } from "../../server/auth";
import { getSettings } from "../../server/settings";
import {
  audit,
  notifyAdmins,
  notifyUser,
  claimOrderStatus,
  resolveBookAuthorUserId,
  HOUR_MS,
} from "../../server/api/helpers";
import { kodeLisensi } from "../../server/codes";
import { composeVerificationsFrom } from "../../server/api/internal";
import { loadAll } from "../../server/api/load";
import {
  bukuToko,
  invoice as invoiceTable,
  lisensiDigital,
  pesanan as pesananTable,
  pesananItem as pesananItemTable,
  pembayaran as pembayaranTable,
  proyekBuku,
  royaltiLedger,
  tahapProduksi as tahapTable,
  users as usersTable,
} from "../../server/schema";

const DEFAULT_KURASI_CHECKLIST = [
  { item: "Kelengkapan naskah (bukan proposal/kerangka)", done: false },
  { item: "Cek plagiarisme (hasil dicatat)", done: false },
  { item: "Kesesuaian dengan kriteria penerbit", done: false },
  { item: "Estimasi kelengkapan data penulis untuk kontrak", done: false },
];

export const getVerificationQueue = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const rows = await loadAll();
  return composeVerificationsFrom(rows);
});

export const verifyPayment = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ verificationId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const [pembayaran] = await db
      .select()
      .from(pembayaranTable)
      .where(
        and(
          eq(pembayaranTable.id, data.verificationId),
          eq(pembayaranTable.status, "menunggu_verifikasi"),
        ),
      )
      .limit(1);
    if (!pembayaran)
      return { ok: false, message: "Bukti transfer tidak ditemukan / sudah diproses." };
    const [inv] = await db
      .select()
      .from(invoiceTable)
      .where(eq(invoiceTable.id, pembayaran.invoiceId))
      .limit(1);
    if (!inv) return { ok: false, message: "Invoice tidak ditemukan." };
    if (inv.status !== "menunggu_verifikasi") {
      return { ok: false, message: "Invoice tidak dalam status menunggu verifikasi." };
    }
    if (pembayaran.createdAt > inv.kadaluarsaAt) {
      return {
        ok: false,
        message: "Bukti transfer diunggah melewati batas waktu kadaluarsa invoice.",
      };
    }
    if (pembayaran.nominal !== inv.jumlah) {
      return {
        ok: false,
        message: `Nominal tidak cocok: invoice Rp${inv.jumlah.toLocaleString("id-ID")} vs dilaporkan Rp${pembayaran.nominal.toLocaleString("id-ID")}.`,
      };
    }

    const now = Date.now();
    const settings = await getSettings(db);

    if (inv.tipe === "jasa_penerbitan") {
      const [proyek] = await db
        .select()
        .from(proyekBuku)
        .where(eq(proyekBuku.id, inv.proyekId ?? ""))
        .limit(1);
      if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
      await db
        .update(pembayaranTable)
        .set({ status: "terverifikasi", verifiedBy: admin.id, verifiedAt: now, updatedAt: now })
        .where(eq(pembayaranTable.id, pembayaran.id));
      await db
        .update(invoiceTable)
        .set({ status: "lunas", updatedAt: now })
        .where(eq(invoiceTable.id, inv.id));
      const claimed = await db
        .update(proyekBuku)
        .set({
          status: "kurasi",
          estimasi: "Pembayaran lunas — naskah sedang dinilai di tahap Kurasi (SLA 3 hari).",
          kurasiChecklist:
            proyek.kurasiChecklist.length > 0 ? proyek.kurasiChecklist : DEFAULT_KURASI_CHECKLIST,
          updatedAt: now,
        })
        .where(and(eq(proyekBuku.id, proyek.id), eq(proyekBuku.status, "menunggu_verifikasi")))
        .returning({ id: proyekBuku.id });
      if (claimed.length === 0) return { ok: false, message: "Status proyek sudah berubah." };
      const [kurasiTahap] = await db
        .select()
        .from(tahapTable)
        .where(and(eq(tahapTable.proyekId, proyek.id), eq(tahapTable.tahap, "kurasi")))
        .limit(1);
      if (kurasiTahap && kurasiTahap.status === "belum_mulai") {
        await db
          .update(tahapTable)
          .set({ status: "proses", mulaiAt: now, updatedAt: now })
          .where(eq(tahapTable.id, kurasiTahap.id));
      }
      await notifyUser(db, proyek.userId, {
        judul: `Pembayaran ${proyek.judul} terverifikasi`,
        isi: "Naskah masuk tahap kurasi (SLA 3 hari kerja).",
        link: `/penulis/proyek/${proyek.kode.toLowerCase()}`,
      });
      await audit(db, {
        userId: admin.id,
        aksi: "verifikasi_jasa",
        entitas: "invoice",
        entitasId: inv.kode,
        payload: { nominal: pembayaran.nominal },
      });
      return { ok: true, message: "Pembayaran jasa terverifikasi — proyek masuk kurasi." };
    }

    if (inv.tipe === "jasa_scope") {
      const [proyek] = await db
        .select()
        .from(proyekBuku)
        .where(eq(proyekBuku.id, inv.proyekId ?? ""))
        .limit(1);
      if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
      await db
        .update(pembayaranTable)
        .set({ status: "terverifikasi", verifiedBy: admin.id, verifiedAt: now, updatedAt: now })
        .where(eq(pembayaranTable.id, pembayaran.id));
      await db
        .update(invoiceTable)
        .set({ status: "lunas", updatedAt: now })
        .where(eq(invoiceTable.id, inv.id));
      const targetStage = (inv.targetStage ?? "editing") as
        "editing" | "layout_cover" | "proof_cetak";
      await db
        .update(proyekBuku)
        .set({
          status: targetStage,
          estimasi: `Perubahan scope (${inv.deskripsi ?? ""}) terverifikasi — tahap dibuka kembali.`,
          updatedAt: now,
        })
        .where(eq(proyekBuku.id, proyek.id));
      const [tahap] = await db
        .select()
        .from(tahapTable)
        .where(and(eq(tahapTable.proyekId, proyek.id), eq(tahapTable.tahap, targetStage)))
        .limit(1);
      if (tahap) {
        await db
          .update(tahapTable)
          .set({ status: "revisi", roundNo: tahap.roundNo + 1, updatedAt: now })
          .where(eq(tahapTable.id, tahap.id));
      }
      await audit(db, {
        userId: admin.id,
        aksi: "verifikasi_scope",
        entitas: "invoice",
        entitasId: inv.kode,
        payload: { nominal: pembayaran.nominal },
      });
      return { ok: true, message: "Invoice tambahan terverifikasi — tahap dibuka kembali." };
    }

    // ---- Invoice order toko: dibayar → lisensi digital aktif + royalti tercatat ----
    if (!inv.pesananId) return { ok: false, message: "Invoice order tanpa pesanan." };
    const items = await db
      .select()
      .from(pesananItemTable)
      .where(eq(pesananItemTable.pesananId, inv.pesananId));
    const bukuRows = await db.select().from(bukuToko);
    const bukuBySlug = new Map(bukuRows.map((b) => [b.slug, b]));
    const [pesananRow] = await db
      .select()
      .from(pesananTable)
      .where(eq(pesananTable.id, inv.pesananId))
      .limit(1);
    if (!pesananRow) return { ok: false, message: "Pesanan tidak ditemukan." };

    const claimedPay = await db
      .update(pembayaranTable)
      .set({ status: "terverifikasi", verifiedBy: admin.id, verifiedAt: now, updatedAt: now })
      .where(
        and(
          eq(pembayaranTable.id, pembayaran.id),
          eq(pembayaranTable.status, "menunggu_verifikasi"),
        ),
      )
      .returning({ id: pembayaranTable.id });
    if (claimedPay.length === 0) return { ok: false, message: "Bukti transfer sudah diproses." };

    const hasPhysical = items.some((i) => i.jenis === "fisik");
    const nextStatus = hasPhysical ? "dibayar" : "selesai";
    const claimed = await claimOrderStatus(db, pesananRow.kode, pesananRow.status, nextStatus);
    if (!claimed) return { ok: false, message: "Status pesanan sudah berubah." };

    await db
      .update(invoiceTable)
      .set({ status: "lunas", updatedAt: now })
      .where(eq(invoiceTable.id, inv.id));

    const buyer = (
      await db.select().from(usersTable).where(eq(usersTable.id, pesananRow.userId)).limit(1)
    )[0];
    const watermark = buyer ? `${buyer.nama} — ${buyer.email}` : pesananRow.kode;

    for (const item of items) {
      const buku = bukuBySlug.get(item.slugSnapshot);
      if (item.jenis === "digital") {
        const token = crypto.randomUUID().replace(/-/g, "");
        const kode = await kodeLisensi(db);
        await db.insert(lisensiDigital).values({
          kode,
          pesananItemId: item.id,
          userId: pesananRow.userId,
          formatBukuId: item.formatBukuId,
          token,
          watermark,
          downloadCount: 0,
          maxDownload: settings.maxDownloadDigital,
          aktif: true,
          createdAt: now,
          updatedAt: now,
        });
      }
      if (buku) {
        const rate = item.jenis === "fisik" ? buku.royaltiCetak : buku.royaltiDigital;
        const royalti = calculateRoyaltyAmount(item.hargaSnapshot, item.qty, rate);
        if (royalti > 0) {
          const existingLedger = await db
            .select({ id: royaltiLedger.id, tipe: royaltiLedger.tipe })
            .from(royaltiLedger)
            .where(eq(royaltiLedger.pesananItemId, item.id));
          const alreadyRecorded = existingLedger.some(
            (l) => l.tipe === "penjualan_cetak" || l.tipe === "penjualan_digital",
          );
          if (!alreadyRecorded) {
            const authorUserId = await resolveBookAuthorUserId(db, buku);
            if (authorUserId) {
              await db.insert(royaltiLedger).values({
                userId: authorUserId,
                proyekId: buku.proyekId,
                pesananItemId: item.id,
                tipe: item.jenis === "fisik" ? "penjualan_cetak" : "penjualan_digital",
                jumlah: royalti,
                keterangan: `Penjualan ${item.qty}× ${item.formatSnapshot} — ${item.judulSnapshot} (${pesananRow.kode})`,
                orderKode: pesananRow.kode,
                createdAt: now,
                updatedAt: now,
              });
            } else {
              await audit(db, {
                userId: admin.id,
                aksi: "royalti_tanpa_penulis",
                entitas: "pesanan",
                entitasId: pesananRow.kode,
                payload: { slug: buku.slug, penulis: buku.penulis, royalti },
              });
            }
          }
        }
      }
    }

    if (buyer) {
      await notifyUser(db, buyer.id, {
        judul: `Pembayaran order ${pesananRow.kode} terverifikasi`,
        isi: hasPhysical
          ? "Pesanan masuk antrean cetak POD. Lisensi digital langsung aktif di Library."
          : "Lisensi digital sudah aktif di Library — selamat membaca!",
        link: `/pesanan/${pesananRow.kode}`,
      });
    }
    if (hasPhysical) {
      await notifyAdmins(db, {
        tipe: "pod",
        judul: `Order ${pesananRow.kode} dibayar — masuk antrean POD`,
        isi: `${items.filter((i) => i.jenis === "fisik").reduce((s, i) => s + i.qty, 0)} eksemplar cetak menunggu produksi.`,
        link: `/admin/pesanan/${pesananRow.kode}`,
      });
    } else {
      await notifyAdmins(db, {
        tipe: "order",
        judul: `Order digital ${pesananRow.kode} lunas`,
        isi: "Lisensi e-book otomatis aktif di Library pembeli.",
        link: `/admin/pesanan/${pesananRow.kode}`,
      });
    }
    await audit(db, {
      userId: admin.id,
      aksi: "verifikasi_order",
      entitas: "invoice",
      entitasId: inv.kode,
      payload: { nominal: pembayaran.nominal, order: pesananRow.kode },
    });
    return {
      ok: true,
      message: hasPhysical
        ? "Pembayaran terverifikasi — order masuk antrean POD."
        : "Pembayaran terverifikasi — lisensi digital aktif.",
    };
  });

export const rejectPayment = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ verificationId: z.string(), reason: z.string() }).parse(input),
  )
  .handler(
    async ({
      data,
    }): Promise<{ ok: boolean; message: string; voided: boolean; attempt: number }> => {
      const admin = await requireAdmin();
      const db = await getDb();
      const [pembayaran] = await db
        .select()
        .from(pembayaranTable)
        .where(
          and(
            eq(pembayaranTable.id, data.verificationId),
            eq(pembayaranTable.status, "menunggu_verifikasi"),
          ),
        )
        .limit(1);
      if (!pembayaran) {
        return {
          ok: false,
          message: "Bukti transfer tidak ditemukan / sudah diproses.",
          voided: false,
          attempt: 0,
        };
      }
      const [inv] = await db
        .select()
        .from(invoiceTable)
        .where(eq(invoiceTable.id, pembayaran.invoiceId))
        .limit(1);
      if (!inv)
        return { ok: false, message: "Invoice tidak ditemukan.", voided: false, attempt: 0 };

      const priorRejects = (
        await db
          .select({ id: pembayaranTable.id })
          .from(pembayaranTable)
          .where(and(eq(pembayaranTable.invoiceId, inv.id), eq(pembayaranTable.status, "ditolak")))
      ).length;
      const attempt = priorRejects + 1;
      const voided = attempt >= 2;
      const reason = data.reason.trim();
      if (!reason) {
        return { ok: false, message: "Alasan penolakan wajib diisi.", voided: false, attempt };
      }
      const now = Date.now();

      await db
        .update(pembayaranTable)
        .set({
          status: "ditolak",
          catatanAdmin: reason,
          verifiedBy: admin.id,
          verifiedAt: now,
          updatedAt: now,
        })
        .where(eq(pembayaranTable.id, pembayaran.id));

      if (inv.tipe === "order") {
        const [pesananRow] = inv.pesananId
          ? await db.select().from(pesananTable).where(eq(pesananTable.id, inv.pesananId)).limit(1)
          : [];
        if (pesananRow) {
          await db
            .update(invoiceTable)
            .set({
              status: voided ? "void" : "menunggu_pembayaran",
              ...(voided ? {} : { kadaluarsaAt: now + 24 * HOUR_MS }),
              updatedAt: now,
            })
            .where(eq(invoiceTable.id, inv.id));
          await db
            .update(pesananTable)
            .set({
              status: voided ? "dibatalkan" : "menunggu_pembayaran",
              updatedAt: now,
            })
            .where(eq(pesananTable.id, pesananRow.id));
          await notifyUser(db, pesananRow.userId, {
            judul: voided
              ? `Order ${pesananRow.kode} dibatalkan (bukti ditolak 2×)`
              : `Bukti transfer order ${pesananRow.kode} ditolak (${attempt}/2)`,
            isi: voided
              ? `Alasan: ${reason}. Silakan buat pesanan baru.`
              : `Alasan: ${reason}. Upload ulang bukti dalam 24 jam.`,
            link: `/pesanan/${pesananRow.kode}`,
          });
        }
      } else {
        // Jasa & scope: kembali menunggu pembayaran (+24 jam) atau void.
        await db
          .update(invoiceTable)
          .set({
            status: voided ? "void" : "menunggu_pembayaran",
            ...(voided ? {} : { kadaluarsaAt: now + 24 * HOUR_MS }),
            updatedAt: now,
          })
          .where(eq(invoiceTable.id, inv.id));
        if (inv.proyekId && inv.tipe === "jasa_penerbitan") {
          const [proyek] = await db
            .select()
            .from(proyekBuku)
            .where(eq(proyekBuku.id, inv.proyekId))
            .limit(1);
          if (proyek) {
            await db
              .update(proyekBuku)
              .set({
                status: voided ? "dibatalkan" : "draft",
                estimasi: voided
                  ? "Bukti ditolak 2× — invoice void. Silakan buat pengajuan baru."
                  : `Bukti ditolak (${attempt}/2): "${reason}" — batas waktu diperpanjang +24 jam untuk upload ulang.`,
                updatedAt: now,
              })
              .where(eq(proyekBuku.id, proyek.id));
          }
        }
        if (inv.userId) {
          await notifyUser(db, inv.userId, {
            judul: voided
              ? `Invoice ${inv.kode} void (bukti ditolak 2×)`
              : `Bukti transfer ${inv.kode} ditolak (${attempt}/2)`,
            isi: voided ? `Alasan: ${reason}.` : `Alasan: ${reason}. Upload ulang dalam 24 jam.`,
            link: inv.tipe === "jasa_penerbitan" && inv.proyekId ? "/penulis" : "/penulis",
          });
        }
      }

      await audit(db, {
        userId: admin.id,
        aksi: "tolak_pembayaran",
        entitas: "invoice",
        entitasId: inv.kode,
        payload: { attempt, voided, alasan: reason },
      });
      return {
        ok: true,
        voided,
        attempt,
        message: voided
          ? `Penolakan ke-${attempt} — invoice void.`
          : `Penolakan ke-${attempt} — batas waktu +24 jam untuk upload ulang.`,
      };
    },
  );
