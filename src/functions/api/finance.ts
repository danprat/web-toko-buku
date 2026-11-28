// Keuangan admin: generate payout per periode, tandai dibayar/rolled-over,
// selesaikan refund, penyesuaian ledger manual, verifikasi rekening penulis.

import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { calculatePayoutNet, computeSchedulablePayoutBalance } from "@/lib/domain/state-machine";
import { getDb, getR2 } from "../../server/db";
import { requireAdmin } from "../../server/auth";
import { getSettings } from "../../server/settings";
import { audit, notifyUser } from "../../server/api/helpers";
import { composePayoutsFrom, composeRefundsFrom } from "../../server/api/internal";
import { loadAll } from "../../server/api/load";
import { kodePayout } from "../../server/codes";
import {
  authorProfiles as profilesTable,
  payoutRoyalti as payoutTable,
  refund as refundTable,
  royaltiLedger,
  users as usersTable,
} from "../../server/schema";

const PROOF_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

// ---------- payout ----------

export const generatePayoutsForPeriod = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ period: z.string() }).parse(input))
  .handler(
    async ({
      data,
    }): Promise<{ ok: boolean; message: string; created: number; rolledOver: number }> => {
      const admin = await requireAdmin();
      if (!PERIOD_REGEX.test(data.period)) {
        return { ok: false, message: "Format periode harus YYYY-MM.", created: 0, rolledOver: 0 };
      }
      const db = await getDb();
      const settings = await getSettings(db);
      const ledger = await db.select().from(royaltiLedger);
      const profiles = await db.select().from(profilesTable);
      const usersRows = await db.select().from(usersTable);
      const allPayouts = await db.select().from(payoutTable);

      const writerIds = new Set(ledger.map((l) => l.userId));
      let created = 0;
      let rolledOver = 0;
      const now = Date.now();

      for (const writerId of writerIds) {
        const writer = usersRows.find((u) => u.id === writerId);
        if (!writer) continue;

        const writerEntries = ledger.filter((l) => l.userId === writerId);
        const writerPayouts = allPayouts.filter((p) => p.userId === writerId);
        const { skip, balance } = computeSchedulablePayoutBalance(
          writerEntries,
          writerPayouts,
          data.period,
        );
        if (skip || balance <= 0) continue;

        const profile = profiles.find((p) => p.userId === writerId);
        const bankNo = profile?.bankNo;
        const bankNama = profile?.bankNama ?? "";
        const bankAtasNama = profile?.bankAtasNama ?? "";
        if (balance < settings.minPayout || !profile?.bankVerified || !bankNo) {
          rolledOver += 1;
          const belowMin = balance < settings.minPayout;
          const reason = belowMin
            ? `Saldo di bawah minimum payout (${settings.minPayout.toLocaleString("id-ID")}).`
            : "Rekening penulis belum lengkap / belum terverifikasi admin.";
          await db.insert(payoutTable).values({
            kode: await kodePayout(db, data.period, writer.nama),
            userId: writerId,
            periode: data.period,
            totalBruto: balance,
            potonganPajak: 0,
            netto: balance,
            rekeningSnapshot: bankNo ? { bankNama, bankNo, bankAtasNama } : null,
            status: "rolled_over",
            rolloverReason: reason,
            createdAt: now,
            updatedAt: now,
          });
          await notifyUser(db, writerId, {
            judul: `Payout periode ${data.period} di-roll-over`,
            isi: reason,
            link: belowMin ? "/penulis/royalti" : "/penulis/profil",
          });
          continue;
        }

        const { gross, tax, net } = calculatePayoutNet(balance, settings.taxRate);
        await db.insert(payoutTable).values({
          kode: await kodePayout(db, data.period, writer.nama),
          userId: writerId,
          periode: data.period,
          totalBruto: gross,
          potonganPajak: tax,
          netto: net,
          rekeningSnapshot: { bankNama, bankNo, bankAtasNama },
          status: "diproses",
          createdAt: now,
          updatedAt: now,
        });
        await notifyUser(db, writerId, {
          judul: `Payout periode ${data.period} diproses`,
          isi: `Netto Rp${net.toLocaleString("id-ID")} — transfer manual + bukti oleh admin.`,
          link: "/penulis/royalti",
        });
        created += 1;
      }

      await audit(db, {
        userId: admin.id,
        aksi: "generate_payout",
        entitas: "payout_royalti",
        entitasId: data.period,
        payload: { created, rolledOver },
      });
      return {
        ok: true,
        message: `Payout ${data.period}: ${created} dibuat, ${rolledOver} rolled over.`,
        created,
        rolledOver,
      };
    },
  );

async function uploadProof(prefix: string, file: File | null): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran bukti maksimal 5 MB.");
  const lower = file.name.toLowerCase();
  const extAllowed =
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".pdf");
  const mimeAllowed = !file.type || PROOF_TYPES.includes(file.type);
  if (!mimeAllowed && !extAllowed) {
    throw new Error("Format bukti harus JPG, PNG, atau PDF.");
  }
  if (!file.type && !extAllowed) {
    throw new Error("Format bukti harus JPG, PNG, atau PDF.");
  }
  const r2 = await getR2();
  const key = `${prefix}/${Date.now()}-${file.name}`;
  await r2.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
  });
  return key;
}

export const markPayoutPaid = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const fd = data as FormData;
    const payoutId = String(fd.get("payoutId") ?? "");
    const file = fd.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Bukti transfer payout wajib dilampirkan." };
    }

    const [payout] = await db
      .select()
      .from(payoutTable)
      .where(eq(payoutTable.kode, payoutId))
      .limit(1);
    if (!payout) return { ok: false, message: "Payout tidak ditemukan." };
    if (payout.status !== "diproses") {
      return { ok: false, message: "Payout sudah diproses sebelumnya." };
    }

    const [profile] = await db
      .select()
      .from(profilesTable)
      .where(eq(profilesTable.userId, payout.userId))
      .limit(1);
    if (!profile?.bankVerified || !profile.bankNo) {
      return { ok: false, message: "Rekening penulis belum terverifikasi admin." };
    }

    let buktiPath: string | null;
    try {
      buktiPath = await uploadProof(`payout-proofs/${payout.periode}`, file);
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : "Gagal mengunggah bukti." };
    }
    if (!buktiPath) {
      return { ok: false, message: "Bukti transfer payout wajib dilampirkan." };
    }

    const now = Date.now();
    const claimed = await db
      .update(payoutTable)
      .set({
        status: "dibayar",
        dibayarAt: now,
        buktiTransferPath: buktiPath,
        updatedAt: now,
      })
      .where(and(eq(payoutTable.id, payout.id), eq(payoutTable.status, "diproses")))
      .returning({ id: payoutTable.id });
    if (claimed.length === 0) {
      return { ok: false, message: "Payout sudah diproses sebelumnya." };
    }

    // Ledger append-only: entri payout negatif (−bruto) menutup saldo periode tsb.
    await db.insert(royaltiLedger).values({
      userId: payout.userId,
      tipe: "payout",
      jumlah: -payout.totalBruto,
      keterangan: `Payout periode ${payout.periode}${payout.potonganPajak > 0 ? ` (pajak Rp${payout.potonganPajak.toLocaleString("id-ID")})` : ""}`,
      payoutId: payout.kode,
      createdAt: now,
      updatedAt: now,
    });
    await notifyUser(db, payout.userId, {
      judul: `Payout ${payout.kode} dibayar`,
      isi: `Transfer Rp${payout.netto.toLocaleString("id-ID")} terkirim — bukti tersedia.`,
      link: "/penulis/royalti",
    });
    await audit(db, {
      userId: admin.id,
      aksi: "payout_dibayar",
      entitas: "payout_royalti",
      entitasId: payout.kode,
      payload: { netto: payout.netto },
    });
    return { ok: true, message: `Payout ${payout.kode} ditandai dibayar.` };
  });

export const markPayoutRolledOver = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ payoutId: z.string(), reason: z.string() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const reason = data.reason.trim();
    if (!reason) return { ok: false, message: "Alasan roll-over wajib diisi." };

    const db = await getDb();
    const [payout] = await db
      .select()
      .from(payoutTable)
      .where(eq(payoutTable.kode, data.payoutId))
      .limit(1);
    if (!payout) return { ok: false, message: "Payout tidak ditemukan." };

    const claimed = await db
      .update(payoutTable)
      .set({ status: "rolled_over", rolloverReason: reason, updatedAt: Date.now() })
      .where(and(eq(payoutTable.id, payout.id), eq(payoutTable.status, "diproses")))
      .returning({ id: payoutTable.id });
    if (claimed.length === 0) {
      return {
        ok: false,
        message: "Hanya payout berstatus menunggu transfer yang dapat di-roll-over.",
      };
    }

    await notifyUser(db, payout.userId, {
      judul: `Payout ${payout.kode} rolled over`,
      isi: reason,
      link: "/penulis/royalti",
    });
    await audit(db, {
      userId: admin.id,
      aksi: "payout_rollover",
      entitas: "payout_royalti",
      entitasId: payout.kode,
      payload: { alasan: reason },
    });
    return { ok: true, message: "Payout di-rolled over." };
  });

// ---------- refund ----------

export const completeRefund = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const fd = data as FormData;
    const refundCode = String(fd.get("refundCode") ?? "");
    const file = fd.get("file");

    const [refund] = await db
      .select()
      .from(refundTable)
      .where(eq(refundTable.kode, refundCode))
      .limit(1);
    if (!refund) return { ok: false, message: "Refund tidak ditemukan." };
    if (refund.status === "selesai") return { ok: false, message: "Refund sudah selesai." };
    let buktiPath: string | null;
    try {
      buktiPath = await uploadProof("refund-proofs", file instanceof File ? file : null);
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : "Gagal mengunggah bukti." };
    }
    const now = Date.now();
    await db
      .update(refundTable)
      .set({
        status: "selesai",
        processedAt: now,
        ...(buktiPath ? { buktiTransferPath: buktiPath } : {}),
        updatedAt: now,
      })
      .where(eq(refundTable.id, refund.id));
    await notifyUser(db, refund.userId, {
      judul: `Refund ${refund.kode} selesai`,
      isi: `Transfer Rp${refund.nominal.toLocaleString("id-ID")} terkirim${buktiPath ? " — bukti tersedia" : ""}.`,
      link: refund.pesananId ? "/pesanan" : "/penulis",
    });
    await audit(db, {
      userId: admin.id,
      aksi: "refund_selesai",
      entitas: "refund",
      entitasId: refund.kode,
      payload: { nominal: refund.nominal },
    });
    return { ok: true, message: `Refund ${refund.kode} ditandai selesai.` };
  });

// ---------- penyesuaian & rekening ----------

export const addManualLedgerAdjustment = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        writerName: z.string(),
        userId: z.string().optional(),
        amount: z.number(),
        desc: z.string(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const roundedAmount = Math.round(data.amount);
    const desc = data.desc.trim();
    if (!Number.isFinite(roundedAmount) || roundedAmount === 0) {
      return { ok: false, message: "Nominal penyesuaian tidak boleh Rp0." };
    }
    if (!desc) {
      return { ok: false, message: "Keterangan audit wajib diisi." };
    }

    const db = await getDb();
    const [writer] = data.userId
      ? await db.select().from(usersTable).where(eq(usersTable.id, data.userId)).limit(1)
      : await db.select().from(usersTable).where(eq(usersTable.nama, data.writerName)).limit(1);
    if (!writer) return { ok: false, message: "Penulis tidak ditemukan." };
    const now = Date.now();
    await db.insert(royaltiLedger).values({
      userId: writer.id,
      tipe: "penyesuaian",
      jumlah: roundedAmount,
      keterangan: desc,
      createdAt: now,
      updatedAt: now,
    });
    await notifyUser(db, writer.id, {
      judul: "Penyesuaian ledger royalti",
      isi: `${roundedAmount >= 0 ? "+" : "−"}Rp${Math.abs(roundedAmount).toLocaleString("id-ID")}: ${desc}`,
      link: "/penulis/royalti",
    });
    await audit(db, {
      userId: admin.id,
      aksi: "penyesuaian_ledger",
      entitas: "royalti_ledger",
      entitasId: writer.id,
      payload: { jumlah: roundedAmount, desc },
    });
    return { ok: true, message: "Penyesuaian ledger dicatat." };
  });

export const verifyAuthorBank = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({ writerName: z.string(), userId: z.string().optional(), verified: z.boolean() })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const [writer] = data.userId
      ? await db.select().from(usersTable).where(eq(usersTable.id, data.userId)).limit(1)
      : await db.select().from(usersTable).where(eq(usersTable.nama, data.writerName)).limit(1);
    if (!writer) return { ok: false, message: "Penulis tidak ditemukan." };

    const [profile] = await db
      .select()
      .from(profilesTable)
      .where(eq(profilesTable.userId, writer.id))
      .limit(1);
    if (data.verified && (!profile || !profile.bankNo)) {
      return { ok: false, message: "Penulis belum mengisi nomor rekening." };
    }
    if (!profile) {
      return { ok: false, message: "Profil penulis belum tersedia." };
    }

    await db
      .update(profilesTable)
      .set({
        bankVerified: data.verified,
        pendingReviewNote: data.verified
          ? null
          : "Rekening menunggu verifikasi admin sebelum payout.",
        updatedAt: Date.now(),
      })
      .where(eq(profilesTable.userId, writer.id));
    await notifyUser(db, writer.id, {
      judul: data.verified ? "Rekening payout terverifikasi" : "Verifikasi rekening dicabut",
      isi: data.verified
        ? "Rekening bank Anda telah diverifikasi admin dan siap menerima payout royalti."
        : "Verifikasi rekening dicabut admin. Periksa kembali data rekening di Profil.",
      link: "/penulis/profil",
    });
    await audit(db, {
      userId: admin.id,
      aksi: "verifikasi_rekening",
      entitas: "author_profiles",
      entitasId: writer.id,
      payload: { verified: data.verified },
    });
    return {
      ok: true,
      message: data.verified ? "Rekening diverifikasi." : "Verifikasi rekening dibatalkan.",
    };
  });

// Re-export bacaan untuk admin keuangan UI.
export const getFinanceView = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const rows = await loadAll();
  return {
    payouts: composePayoutsFrom(rows),
    refunds: composeRefundsFrom(rows),
  };
});
