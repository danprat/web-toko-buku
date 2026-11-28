// Penyaji berkas R2 lewat RPC (pola base64, sama dengan unduhan lisensi).
// Matriks izin per prefiks:
//   proofs/        → admin, atau pemilik invoice (via pembayaran.bukti_path)
//   drafts/ dan stage-outputs/ → admin, atau pemilik proyek (via kode di path)
//   print-masters/ dan ebook-masters/ → hanya admin (ebook pembeli lewat downloadLicenseFile)

import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, getR2 } from "../../server/db";
import { requireUser } from "../../server/auth";
import {
  invoice as invoiceTable,
  payoutRoyalti,
  pembayaran as pembayaranTable,
  proyekBuku,
} from "../../server/schema";

const MAX_BERKAS_BYTES = 55 * 1024 * 1024;

export const readBerkas = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ key: z.string().min(1) }).parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      ok: boolean;
      message?: string;
      dataBase64?: string;
      contentType?: string;
      fileName?: string;
    }> => {
      const user = await requireUser();
      const key = data.key.replace(/^\/+/, "");
      if (key.includes("..")) return { ok: false, message: "Kunci berkas tidak sah." };

      const allowed = await bolehAkses(user.id, user.isAdmin, key);
      if (!allowed) return { ok: false, message: "Anda tidak punya akses ke berkas ini." };

      const r2 = await getR2();
      let object = await r2.get(key);
      if (!object && user.isAdmin && !key.includes("/")) {
        object = await r2.get(`print-masters/${key}`);
      }
      if (!object) return { ok: false, message: "Berkas tidak ditemukan." };
      if ((object.size ?? 0) > MAX_BERKAS_BYTES) {
        return { ok: false, message: "Berkas terlalu besar untuk pratinjau." };
      }

      const buffer = await object.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return {
        ok: true,
        dataBase64: btoa(binary),
        contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
        fileName: key.split("/").pop() ?? key,
      };
    },
  );

async function bolehAkses(userId: string, isAdmin: boolean, key: string): Promise<boolean> {
  if (isAdmin) return true;
  const db = await getDb();

  if (key.startsWith("proofs/")) {
    const [pembayaran] = await db
      .select({ invoiceId: pembayaranTable.invoiceId })
      .from(pembayaranTable)
      .where(eq(pembayaranTable.buktiPath, key))
      .limit(1);
    if (!pembayaran) return false;
    const [invoice] = await db
      .select({ userId: invoiceTable.userId })
      .from(invoiceTable)
      .where(eq(invoiceTable.id, pembayaran.invoiceId))
      .limit(1);
    return invoice?.userId === userId;
  }

  if (key.startsWith("drafts/") || key.startsWith("stage-outputs/") || key.startsWith("revisi/")) {
    const kode = key.split("/")[1]?.toUpperCase() ?? "";
    if (!kode) return false;
    const [proyek] = await db
      .select({ userId: proyekBuku.userId })
      .from(proyekBuku)
      .where(eq(proyekBuku.kode, kode))
      .limit(1);
    return proyek?.userId === userId;
  }

  if (key.startsWith("payout-proofs/")) {
    const [payout] = await db
      .select({ userId: payoutRoyalti.userId })
      .from(payoutRoyalti)
      .where(eq(payoutRoyalti.buktiTransferPath, key))
      .limit(1);
    return payout?.userId === userId;
  }

  return false;
}
