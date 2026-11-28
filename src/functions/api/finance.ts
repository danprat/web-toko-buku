// Keuangan admin: generate payout per periode, tandai dibayar/rolled-over,
// selesaikan refund, penyesuaian ledger manual, verifikasi rekening penulis.

import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { calculatePayoutNet, isEntryWithinPeriodCutoff } from "@/lib/domain/state-machine";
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

// ---------- payout ----------

export const generatePayoutsForPeriod = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ period: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string; created: number; rolledOver: number }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const settings = await getSettings(db);
    const ledger = await db.select().from(royaltiLedger);
    const profiles = await db.select().from(profilesTable);
    const usersRows = await db.select().from(usersTable);
    const existing = await db.select().from(payoutTable).where(eq(payoutTable.periode, data.period));

    const writerIds = new Set(ledger.map((l) => l.userId));
    let created = 0;
    let rolledOver = 0;
    const now = Date.now();

    for (const writerId of writerIds) {
      if (existing.some((p) => p.userId === writerId)) continue;
      const writer = usersRows.find((u) => u.id === writerId);
      if (!writer) continue;

      const entries = ledger.filter(
        (l) => l.userId === writerId && isEntryWithinPeriodCutoff(
          new Date(l.createdAt).toISOString().slice(0, 10),
          data.period,
        ),
      );
      const balance = entries.reduce((s, e) => s + e.jumlah, 0);

      const profile = profiles.find((p) => p.userId === writerId);
      if (balance <= 0) continue;
      const bankNo = profile?.bankNo;
      const bankNama = profile?.bankNama ?? "";
      const bankAtasNama = profile?.bankAtasNama ?? "";
      if (balance < settings.minPayout || !profile?.bankVerified || !bankNo) {
        rolledOver += 1;
        await db.insert(payoutTable).values({
          kode: await kodePayout(db, data.period, writer.nama),
          userId: writerId,
          periode: data.period,
          totalBruto: balance,
          potonganPajak: 0,
          netto: balance,
          rekeningSnapshot: bankNo
            ? { bankNama, bankNo, bankAtasNama }
            : null,
          status: "rolled_over",
          rolloverReason:
            balance < settings.minPayout
              ? `Saldo di bawah minimum payout (${settings.minPayout.toLocaleString("id-ID")}).`
              : "Rekening penulis belum lengkap / belum terverifikasi admin.",
          createdAt: now,
          updatedAt: now,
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
  });

async function uploadProof(prefix: string, file: File | null): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran bukti maksimal 5 MB.");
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

    const [payout] = await db.select().from(payoutTable).where(eq(payoutTable.kode, payoutId)).limit(1);
    if (!payout) return { ok: false, message: "Payout tidak ditemukan." };
    if (payout.status !== "diproses") {
      return { ok: false, message: "Payout sudah diproses sebelumnya." };
    }
    const buktiPath = await uploadProof(`payout-proofs/${payout.periode}`, file instanceof File ? file : null);
    const now = Date.now();

    await db
      .update(payoutTable)
      .set({
        status: "dibayar",
        dibayarAt: now,
        ...(buktiPath ? { buktiTransferPath: buktiPath } : {}),
        updatedAt: now,
      })
      .where(eq(payoutTable.id, payout.id));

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
      isi: `Transfer Rp${payout.netto.toLocaleString("id-ID")} terkirim${buktiPath ? " — bukti tersedia" : ""}.`,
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
  .validator((input: unknown) => z.object({ payoutId: z.string(), reason: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const [payout] = await db.select().from(payoutTable).where(eq(payoutTable.kode, data.payoutId)).limit(1);
    if (!payout) return { ok: false, message: "Payout tidak ditemukan." };
    await db
      .update(payoutTable)
      .set({ status: "rolled_over", rolloverReason: data.reason.trim(), updatedAt: Date.now() })
      .where(eq(payoutTable.id, payout.id));
    await notifyUser(db, payout.userId, {
      judul: `Payout ${payout.kode} rolled over`,
      isi: data.reason.trim(),
      link: "/penulis/royalti",
    });
    await audit(db, {
      userId: admin.id,
      aksi: "payout_rollover",
      entitas: "payout_royalti",
      entitasId: payout.kode,
      payload: { alasan: data.reason.trim() },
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

    const [refund] = await db.select().from(refundTable).where(eq(refundTable.kode, refundCode)).limit(1);
    if (!refund) return { ok: false, message: "Refund tidak ditemukan." };
    if (refund.status === "selesai") return { ok: false, message: "Refund sudah selesai." };
    const buktiPath = await uploadProof("refund-proofs", file instanceof File ? file : null);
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
    z.object({ writerName: z.string(), amount: z.number(), desc: z.string() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const [writer] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.nama, data.writerName))
      .limit(1);
    if (!writer) return { ok: false, message: "Penulis tidak ditemukan." };
    const now = Date.now();
    await db.insert(royaltiLedger).values({
      userId: writer.id,
      tipe: "penyesuaian",
      jumlah: Math.round(data.amount),
      keterangan: data.desc.trim(),
      createdAt: now,
      updatedAt: now,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "penyesuaian_ledger",
      entitas: "royalti_ledger",
      entitasId: writer.id,
      payload: { jumlah: data.amount, desc: data.desc.trim() },
    });
    return { ok: true, message: "Penyesuaian ledger dicatat." };
  });

export const verifyAuthorBank = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ writerName: z.string(), verified: z.boolean() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const [writer] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.nama, data.writerName))
      .limit(1);
    if (!writer) return { ok: false, message: "Penulis tidak ditemukan." };
    await db
      .update(profilesTable)
      .set({
        bankVerified: data.verified,
        pendingReviewNote: data.verified ? null : "Rekening menunggu verifikasi admin sebelum payout.",
        updatedAt: Date.now(),
      })
      .where(eq(profilesTable.userId, writer.id));
    await audit(db, {
      userId: admin.id,
      aksi: "verifikasi_rekening",
      entitas: "author_profiles",
      entitasId: writer.id,
      payload: { verified: data.verified },
    });
    return { ok: true, message: data.verified ? "Rekening diverifikasi." : "Verifikasi rekening dibatalkan." };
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
