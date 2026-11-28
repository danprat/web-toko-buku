// Aksi penulis (pengajuan, revisi, profil) + alur produksi admin (kurasi, tahap, ISBN).
// Semua estimasi/teks status mengikuti persis string di app-store lama agar UI identik.

import { createServerFn } from "@tanstack/react-start";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { canActivateFormat, checkPerpusnasReadiness, slugify } from "@/lib/domain/state-machine";
import { getDb, getR2 } from "../../server/db";
import { getCurrentUser, requireAdmin, requireUser } from "../../server/auth";
import { getSettings } from "../../server/settings";
import {
  audit,
  notifyAdmins,
  notifyUser,
  claimProyekStatus,
  DAY_MS,
  resolveRekeningByLabel,
} from "../../server/api/helpers";
import { composeBook } from "../../server/views";
import { loadAll } from "../../server/api/load";
import {
  addon as addonTable,
  authorProfiles as profilesTable,
  bukuToko,
  formatBuku,
  invoice as invoiceTable,
  isbnPengajuan as isbnTable,
  pembayaran as pembayaranTable,
  paket as paketTable,
  proyekAddon as proyekAddonTable,
  proyekBuku,
  proyekRiwayat,
  refund as refundTable,
  revisi as revisiTable,
  tahapProduksi as tahapTable,
  users as usersTable,
} from "../../server/schema";
import { kodeInvoiceJasa, kodeProyek, kodeRefund } from "../../server/codes";

const STAGE_ORDER = [
  "kurasi",
  "editing",
  "layout_cover",
  "proof_cetak",
  "isbn",
  "siap_terbit",
] as const;
type StageNameRow = (typeof STAGE_ORDER)[number];

const DRAFT_MAX_BYTES = 50 * 1024 * 1024;

async function ensureTahapRows(
  db: Awaited<ReturnType<typeof getDb>>,
  proyekId: string,
): Promise<void> {
  const existing = await db.select().from(tahapTable).where(eq(tahapTable.proyekId, proyekId));
  if (existing.length > 0) return;
  await db.insert(tahapTable).values(
    STAGE_ORDER.map((tahap) => ({
      proyekId,
      tahap: tahap as StageNameRow,
      status: "belum_mulai" as const,
      roundNo: 1,
      catatanAdmin: "",
    })),
  );
}

async function uploadFile(
  prefix: string,
  file: File,
  maxBytes: number,
): Promise<{ key: string; size: number }> {
  if (file.size > maxBytes) {
    throw new Error(`Ukuran file maksimal ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }
  const r2 = await getR2();
  const key = `${prefix}/${Date.now()}-${file.name}`;
  await r2.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
  });
  return { key, size: file.size };
}

async function getProyekByIdOrKode(db: Awaited<ReturnType<typeof getDb>>, idOrKode: string) {
  const upper = idOrKode.toUpperCase();
  const [row] = await db.select().from(proyekBuku).where(eq(proyekBuku.kode, upper)).limit(1);
  if (row) return row;
  // fallback: uuid langsung (dipakai seed/internal)
  const [byId] = await db.select().from(proyekBuku).where(eq(proyekBuku.id, idOrKode)).limit(1);
  return byId ?? null;
}

async function activeTahapFor(
  db: Awaited<ReturnType<typeof getDb>>,
  proyekId: string,
  status: string,
) {
  const rows = await db.select().from(tahapTable).where(eq(tahapTable.proyekId, proyekId));
  const target =
    status === "editing" ||
    status === "layout_cover" ||
    status === "proof_cetak" ||
    status === "isbn"
      ? status
      : "kurasi";
  return rows.find((t) => t.tahap === target) ?? null;
}

async function linkedBook(
  db: Awaited<ReturnType<typeof getDb>>,
  proyekId: string,
  proyekKode?: string,
) {
  const [buku] = await db.select().from(bukuToko).where(eq(bukuToko.proyekId, proyekId)).limit(1);
  if (!buku) return null;
  const formats = await db.select().from(formatBuku).where(eq(formatBuku.bukuTokoId, buku.id));
  let kode = proyekKode;
  if (!kode) {
    const [proyekRow] = await db
      .select({ kode: proyekBuku.kode })
      .from(proyekBuku)
      .where(eq(proyekBuku.id, proyekId))
      .limit(1);
    kode = proyekRow?.kode;
  }
  return { buku, formats, book: composeBook(buku, formats, { proyekKode: kode ?? null }) };
}

// ---------- pengajuan baru (wizard penulis) ----------

export const createProjectSubmission = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(
    async ({
      data,
    }): Promise<{ ok: boolean; message?: string; projectId?: string; code?: string }> => {
      const user = await requireUser();
      const db = await getDb();
      const fd = data as FormData;

      const packageName = String(fd.get("packageName") ?? "");
      const title = String(fd.get("title") ?? "").trim();
      const penName = String(fd.get("penName") ?? "").trim();
      const category = String(fd.get("category") ?? "Fiksi");
      const synopsis = String(fd.get("synopsis") ?? "").trim();
      const targetReader = String(fd.get("targetReader") ?? "").trim();
      const estimatedPages = Number(fd.get("estimatedPages") ?? 0) || undefined;
      const estimatedWords = Number(fd.get("estimatedWords") ?? 0) || undefined;
      const notes = String(fd.get("notes") ?? "").trim();
      const addOns = JSON.parse(String(fd.get("addOns") ?? "[]")) as string[];
      const draft = fd.get("draft");

      if (!title || !synopsis) return { ok: false, message: "Judul dan sinopsis wajib diisi." };
      if (!(draft instanceof File) || draft.size === 0) {
        return { ok: false, message: "Lampirkan file naskah (DOCX/PDF, maks 50 MB)." };
      }

      const settings = await getSettings(db);
      const paketRows = await db.select().from(paketTable);
      const pkg =
        paketRows.find((p) => p.aktif && (p.nama === packageName || p.kode === packageName)) ??
        null;
      if (!pkg) {
        return { ok: false, message: "Paket penerbitan tidak ditemukan atau sudah nonaktif." };
      }
      const addonRows = await db.select().from(addonTable);
      const included = new Set(pkg.includedAddons ?? []);
      const billable = addOns.filter((name) => !included.has(name));
      const addOnSum = addonRows
        .filter((a) => a.aktif && billable.includes(a.nama))
        .reduce((s, a) => s + a.harga, 0);
      const amount = pkg.harga + addOnSum;

      // Profil penulis dibuat saat pengajuan pertama (docs/06: lazily created).
      const [existingProfile] = await db
        .select()
        .from(profilesTable)
        .where(eq(profilesTable.userId, user.id))
        .limit(1);
      if (!existingProfile) {
        await db.insert(profilesTable).values({ userId: user.id, namaLengkapKtp: user.nama });
        await db
          .update(usersTable)
          .set({ isAuthor: true, role: "penulis" })
          .where(eq(usersTable.id, user.id));
      }

      const now = Date.now();
      const kode = await kodeProyek(db);
      const [proyek] = await db
        .insert(proyekBuku)
        .values({
          kode,
          userId: user.id,
          paketId: pkg.id,
          judul: title,
          penulisTampil: penName || user.nama,
          kategori: category,
          sinopsis: synopsis,
          ...(targetReader ? { targetPembaca: targetReader } : {}),
          ...(estimatedPages ? { estimasiHalaman: estimatedPages } : {}),
          ...(estimatedWords ? { jumlahKata: estimatedWords } : {}),
          status: "draft",
          royaltiCetak: pkg.royaltiCetak ?? settings.defaultRoyaltyCetak,
          royaltiDigital: pkg.royaltiDigital ?? settings.defaultRoyaltyDigital,
          estimasi: `Transfer sebelum ${new Date(now + settings.invoiceExpiryDays * DAY_MS).toISOString().slice(0, 10)} — produksi dimulai setelah transfer terverifikasi.`,
          kurasiChecklist: [],
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      if (!proyek) throw new Error("Gagal membuat pengajuan.");

      for (const name of billable) {
        const a = addonRows.find((row) => row.aktif && row.nama === name);
        if (a) {
          await db.insert(proyekAddonTable).values({
            proyekId: proyek.id,
            addonId: a.id,
            hargaSnapshot: a.harga,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      const invoiceKode = await kodeInvoiceJasa(db);
      await db.insert(invoiceTable).values({
        kode: invoiceKode,
        tipe: "jasa_penerbitan",
        proyekId: proyek.id,
        userId: user.id,
        jumlah: amount,
        status: "menunggu_pembayaran",
        kadaluarsaAt: now + settings.invoiceExpiryDays * DAY_MS,
        createdAt: now,
        updatedAt: now,
      });

      await ensureTahapRows(db, proyek.id);

      const uploaded = await uploadFile(`drafts/${kode}`, draft, DRAFT_MAX_BYTES);
      await db
        .update(proyekBuku)
        .set({
          fileDraftPath: uploaded.key,
          fileDraftName: draft.name,
          fileDraftSize: uploaded.size,
          updatedAt: now,
        })
        .where(eq(proyekBuku.id, proyek.id));

      if (notes) {
        const [kurasiTahap] = await db
          .select()
          .from(tahapTable)
          .where(and(eq(tahapTable.proyekId, proyek.id), eq(tahapTable.tahap, "kurasi")))
          .limit(1);
        if (kurasiTahap) {
          await db.insert(revisiTable).values({
            tahapId: kurasiTahap.id,
            pengirim: "penulis",
            pesan: `Catatan pengajuan: ${notes}`,
            roundNo: 1,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      await notifyAdmins(db, {
        tipe: "pengajuan",
        judul: `Pengajuan baru: ${title}`,
        isi: `${user.nama} mengajukan paket ${packageName} — menunggu pembayaran ${invoiceKode}.`,
        link: `/admin/proyek/${kode.toLowerCase()}`,
      });
      await audit(db, {
        userId: user.id,
        aksi: "buat_pengajuan",
        entitas: "proyek_buku",
        entitasId: kode,
        payload: { packageName, addOns: billable, amount },
      });

      return { ok: true, projectId: kode.toLowerCase(), code: kode };
    },
  );

// ---------- draft & pembayaran jasa ----------

export const replaceProjectDraft = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const fd = data as FormData;
    const projectId = String(fd.get("projectId") ?? "");
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Lampirkan file naskah." };
    }
    const proyek = await getProyekByIdOrKode(db, projectId);
    if (!proyek || proyek.userId !== user.id)
      return { ok: false, message: "Proyek tidak ditemukan." };
    if (!["draft", "menunggu_verifikasi"].includes(proyek.status)) {
      return { ok: false, message: "Naskah sudah terkunci — gunakan alur revisi." };
    }
    const uploaded = await uploadFile(`drafts/${proyek.kode}`, file, DRAFT_MAX_BYTES);
    await db
      .update(proyekBuku)
      .set({
        fileDraftPath: uploaded.key,
        fileDraftName: file.name,
        fileDraftSize: uploaded.size,
        updatedAt: Date.now(),
      })
      .where(eq(proyekBuku.id, proyek.id));
    return { ok: true, message: "Naskah diganti." };
  });

export const cancelProject = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ projectId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectId);
    if (!proyek || proyek.userId !== user.id)
      return { ok: false, message: "Proyek tidak ditemukan." };
    if (proyek.status !== "draft" && proyek.status !== "menunggu_verifikasi") {
      return { ok: false, message: "Pengajuan sudah diproses — tidak dapat dibatalkan." };
    }
    const claimed = await claimProyekStatus(db, proyek.id, proyek.status, "dibatalkan");
    if (!claimed) return { ok: false, message: "Status proyek sudah berubah." };
    const [inv] = await db
      .select()
      .from(invoiceTable)
      .where(and(eq(invoiceTable.proyekId, proyek.id), eq(invoiceTable.tipe, "jasa_penerbitan")))
      .limit(1);
    if (inv) {
      await db
        .delete(pembayaranTable)
        .where(
          and(
            eq(pembayaranTable.invoiceId, inv.id),
            eq(pembayaranTable.status, "menunggu_verifikasi"),
          ),
        );
      if (inv.status !== "lunas") {
        await db
          .update(invoiceTable)
          .set({ status: "void", updatedAt: Date.now() })
          .where(eq(invoiceTable.id, inv.id));
      }
    }
    await db
      .update(proyekBuku)
      .set({
        estimasi: "Pengajuan dibatalkan sebelum verifikasi pembayaran.",
        updatedAt: Date.now(),
      })
      .where(eq(proyekBuku.id, proyek.id));
    return { ok: true, message: "Pengajuan dibatalkan." };
  });

export const submitProjectPaymentProof = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const fd = data as FormData;
    const projectId = String(fd.get("projectId") ?? "");
    const proyek = await getProyekByIdOrKode(db, projectId);
    if (!proyek || proyek.userId !== user.id)
      return { ok: false, message: "Proyek tidak ditemukan." };
    if (proyek.status !== "draft" && proyek.status !== "menunggu_verifikasi") {
      return { ok: false, message: "Invoice tidak sedang menunggu pembayaran." };
    }
    const [inv] = await db
      .select()
      .from(invoiceTable)
      .where(and(eq(invoiceTable.proyekId, proyek.id), eq(invoiceTable.tipe, "jasa_penerbitan")))
      .limit(1);
    if (!inv) return { ok: false, message: "Invoice tidak ditemukan." };
    if (inv.status === "void" || inv.status === "lunas") {
      return { ok: false, message: "Invoice sudah tidak aktif." };
    }
    if (proyek.status === "draft" && inv.kadaluarsaAt <= Date.now()) {
      return {
        ok: false,
        message: "Batas waktu pembayaran invoice telah habis. Silakan buat pengajuan baru.",
      };
    }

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
    const rekening = await resolveRekeningByLabel(db, targetAccount);
    if (!rekening) return { ok: false, message: "Rekening tujuan tidak tersedia." };

    const uploaded = await uploadFile(`proofs/jasa/${proyek.kode}`, file, 5 * 1024 * 1024);
    const now = Date.now();

    await db
      .delete(pembayaranTable)
      .where(
        and(
          eq(pembayaranTable.invoiceId, inv.id),
          eq(pembayaranTable.status, "menunggu_verifikasi"),
        ),
      );
    await db.insert(pembayaranTable).values({
      invoiceId: inv.id,
      rekeningBankId: rekening.id,
      namaPengirim: senderName,
      bankAsal: senderBank,
      nominal,
      transferAt: new Date(`${transferDate}T00:00:00Z`).getTime() || now,
      catatanPengirim: senderNote || null,
      buktiPath: uploaded.key,
      status: "menunggu_verifikasi",
      createdAt: now,
      updatedAt: now,
    });
    await db
      .update(invoiceTable)
      .set({ status: "menunggu_verifikasi", updatedAt: now })
      .where(eq(invoiceTable.id, inv.id));
    await db
      .update(proyekBuku)
      .set({
        status: "menunggu_verifikasi",
        estimasi: "Verifikasi pembayaran maks. 24 jam — produksi mulai setelah lunas.",
        updatedAt: now,
      })
      .where(eq(proyekBuku.id, proyek.id));

    await notifyAdmins(db, {
      tipe: "verifikasi",
      judul: `Bukti transfer jasa ${proyek.kode} menunggu verifikasi`,
      isi: `${senderName} (${senderBank}) melaporkan transfer Rp${nominal.toLocaleString("id-ID")} untuk ${inv.kode}.`,
      link: "/admin/verifikasi",
    });
    await audit(db, {
      userId: user.id,
      aksi: "upload_bukti_jasa",
      entitas: "proyek_buku",
      entitasId: proyek.kode,
      payload: { nominal, bank: senderBank },
    });
    return {
      ok: true,
      message: "Bukti transfer terkirim — menunggu verifikasi admin (maks. 24 jam).",
    };
  });

export const submitScopeInvoiceProof = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const fd = data as FormData;
    const projectId = String(fd.get("projectId") ?? "");
    const invoiceCode = String(fd.get("invoiceCode") ?? "");
    const proyek = await getProyekByIdOrKode(db, projectId);
    if (!proyek || proyek.userId !== user.id)
      return { ok: false, message: "Proyek tidak ditemukan." };
    const [inv] = await db
      .select()
      .from(invoiceTable)
      .where(and(eq(invoiceTable.kode, invoiceCode), eq(invoiceTable.tipe, "jasa_scope")))
      .limit(1);
    if (!inv || inv.proyekId !== proyek.id)
      return { ok: false, message: "Invoice tambahan tidak ditemukan." };
    if (inv.status !== "menunggu_pembayaran") {
      return { ok: false, message: "Invoice tambahan tidak sedang menunggu pembayaran." };
    }
    if (inv.kadaluarsaAt <= Date.now()) {
      return { ok: false, message: "Batas waktu pembayaran invoice tambahan telah habis." };
    }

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
    const rekening = await resolveRekeningByLabel(db, targetAccount);
    if (!rekening) return { ok: false, message: "Rekening tujuan tidak tersedia." };

    const uploaded = await uploadFile(`proofs/scope/${proyek.kode}`, file, 5 * 1024 * 1024);
    const now = Date.now();
    await db
      .delete(pembayaranTable)
      .where(
        and(
          eq(pembayaranTable.invoiceId, inv.id),
          eq(pembayaranTable.status, "menunggu_verifikasi"),
        ),
      );
    await db.insert(pembayaranTable).values({
      invoiceId: inv.id,
      rekeningBankId: rekening.id,
      namaPengirim: senderName,
      bankAsal: senderBank,
      nominal,
      transferAt: new Date(`${transferDate}T00:00:00Z`).getTime() || now,
      catatanPengirim: senderNote || null,
      buktiPath: uploaded.key,
      status: "menunggu_verifikasi",
      createdAt: now,
      updatedAt: now,
    });
    await db
      .update(invoiceTable)
      .set({ status: "menunggu_verifikasi", updatedAt: now })
      .where(eq(invoiceTable.id, inv.id));
    return { ok: true, message: "Bukti transfer terkirim — menunggu verifikasi admin." };
  });

// ---------- persetujuan & revisi penulis ----------

export const approveProjectStage = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ projectId: z.string(), chosenCoverId: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectId);
    if (!proyek || proyek.userId !== user.id)
      return { ok: false, message: "Proyek tidak ditemukan." };

    const nextMap: Partial<Record<string, string>> = {
      editing: "layout_cover",
      layout_cover: "proof_cetak",
      proof_cetak: "isbn",
    };
    const nextStatus = nextMap[proyek.status];
    if (!nextStatus) {
      return { ok: false, message: "Tidak ada tahap yang menunggu persetujuan Anda." };
    }
    const tahap = await activeTahapFor(db, proyek.id, proyek.status);
    if (!tahap || tahap.status !== "menunggu_approval") {
      return { ok: false, message: "Belum ada hasil tahap untuk disetujui." };
    }

    const now = Date.now();
    const chosenCover = tahap.coverOptions.find((c) => c.id === data.chosenCoverId);
    const stageLabelMap: Record<string, string> = {
      editing: "Editing",
      layout_cover: "Layout & Cover",
      proof_cetak: "Proof Cetak",
    };
    const stageLabel = stageLabelMap[proyek.status] ?? proyek.status;
    const summaryNote =
      proyek.status === "layout_cover" && chosenCover
        ? `Cover "${chosenCover.label}" (${chosenCover.fileName}) disetujui penulis.`
        : `${stageLabel} round ${tahap.roundNo} disetujui penulis.`;

    const estimasiMap: Record<string, string> = {
      layout_cover:
        "Tim produksi mulai mengerjakan layout interior & alternatif cover (SLA 10 hari).",
      proof_cetak: "Tim produksi menyusun proof cetak final (SLA 5 hari).",
      isbn: "File siap-cetak terkunci sebagai file produksi POD. Pengajuan e-ISBN ke Perpusnas dimulai (estimasi 2–4 minggu).",
    };

    await db
      .update(tahapTable)
      .set({ status: "disetujui", selesaiAt: now, updatedAt: now })
      .where(eq(tahapTable.id, tahap.id));
    await db.insert(proyekRiwayat).values({
      proyekId: proyek.id,
      tahap: proyek.status as StageNameRow,
      roundNo: tahap.roundNo,
      ringkasan: summaryNote,
      fileName: chosenCover?.fileName ?? tahap.fileOutputName,
      createdAt: now,
      updatedAt: now,
    });

    // Kunci file siap-cetak saat proof disetujui (docs/06 §8 rule 5).
    if (proyek.status === "proof_cetak" && tahap.fileOutputPath) {
      await db
        .update(proyekBuku)
        .set({
          printReadyPath: tahap.fileOutputPath,
          printReadyName: tahap.fileOutputName,
          printReadySize: tahap.fileOutputSize,
          updatedAt: now,
        })
        .where(eq(proyekBuku.id, proyek.id));
    }

    if (proyek.status === "layout_cover" && chosenCover) {
      await db
        .update(proyekBuku)
        .set({ chosenCoverId: chosenCover.id, updatedAt: now })
        .where(eq(proyekBuku.id, proyek.id));
    }

    const claimed = await claimProyekStatus(
      db,
      proyek.id,
      proyek.status as import("@/lib/domain/enums").ProjectStatus,
      nextStatus as import("@/lib/domain/enums").ProjectStatus,
    );
    if (!claimed) return { ok: false, message: "Status proyek sudah berubah." };
    await db
      .update(proyekBuku)
      .set({ estimasi: estimasiMap[nextStatus] ?? "", updatedAt: now })
      .where(eq(proyekBuku.id, proyek.id));

    const [nextTahap] = await db
      .select()
      .from(tahapTable)
      .where(
        and(
          eq(tahapTable.proyekId, proyek.id),
          eq(tahapTable.tahap, nextStatus as import("@/lib/domain/enums").StageName),
        ),
      )
      .limit(1);
    if (nextTahap) {
      await db
        .update(tahapTable)
        .set({ status: "proses", roundNo: 1, mulaiAt: now, updatedAt: now })
        .where(eq(tahapTable.id, nextTahap.id));
    }

    if (nextStatus === "isbn") {
      // Auto-buat halaman pra-terbit + antrean ISBN (slug permanen untuk Perpusnas).
      const settings = await getSettings(db);
      const existing = await linkedBook(db, proyek.id);
      let slug: string;
      if (existing) {
        slug = existing.buku.slug;
        if (existing.buku.status === "draft") {
          await db
            .update(bukuToko)
            .set({ status: "pra_terbit", updatedAt: now })
            .where(eq(bukuToko.id, existing.buku.id));
        }
      } else {
        const baseSlug = slugify(proyek.judul) || proyek.kode.toLowerCase();
        const taken = await db
          .select({ id: bukuToko.id })
          .from(bukuToko)
          .where(eq(bukuToko.slug, baseSlug))
          .limit(1);
        slug = taken.length > 0 ? `${baseSlug}-${proyek.kode.slice(-3)}` : baseSlug;
        const [buku] = await db
          .insert(bukuToko)
          .values({
            proyekId: proyek.id,
            judul: proyek.judul,
            penulis: proyek.penulisTampil ?? user.nama,
            penerbit: settings.brandName,
            slug,
            kategori: proyek.kategori,
            sinopsis: proyek.sinopsis,
            deskripsi: proyek.sinopsis,
            coverPath: "/covers/fiksi-fajar.png",
            halaman: proyek.estimasiHalaman ?? 200,
            dimensi: "13 × 19 cm",
            status: "pra_terbit",
            royaltiCetak: proyek.royaltiCetak ?? settings.defaultRoyaltyCetak,
            royaltiDigital: proyek.royaltiDigital ?? settings.defaultRoyaltyDigital,
            createdAt: now,
            updatedAt: now,
          })
          .returning();
        if (buku) {
          await db.insert(formatBuku).values([
            {
              bukuTokoId: buku.id,
              format: "Cetak",
              harga: 0,
              beratGram: 320,
              isbn: "",
              fileMasterPath: proyek.printReadyPath ?? proyek.printReadyName ?? "",
              aktif: false,
            },
            { bukuTokoId: buku.id, format: "PDF", harga: 0, isbn: "", aktif: false },
            { bukuTokoId: buku.id, format: "EPUB", harga: 0, isbn: "", aktif: false },
          ]);
        }
      }
      const [existingIsbn] = await db
        .select()
        .from(isbnTable)
        .where(eq(isbnTable.proyekId, proyek.id))
        .limit(1);
      if (!existingIsbn) {
        const proyekAddons = await db
          .select()
          .from(proyekAddonTable)
          .where(eq(proyekAddonTable.proyekId, proyek.id));
        const addonRows = await db.select().from(addonTable);
        const includedHaki = proyekAddons.some((pa) => {
          const a = addonRows.find((row) => row.id === pa.addonId);
          return a?.nama === "Pendaftaran HAKI";
        });
        await db.insert(isbnTable).values({
          proyekId: proyek.id,
          status: "belum_diajukan",
          productSlug: slug,
          checklistLegal: { haki: includedHaki },
          createdAt: now,
          updatedAt: now,
        });
      } else {
        await db
          .update(isbnTable)
          .set({ productSlug: slug, updatedAt: now })
          .where(eq(isbnTable.id, existingIsbn.id));
      }
    }

    await notifyAdmins(db, {
      tipe: "produksi",
      judul:
        nextStatus === "isbn"
          ? `${proyek.judul} masuk tahap ISBN`
          : `${proyek.judul} lanjut ke ${stageLabel} berikutnya`,
      isi: `${user.nama} menyetujui ${stageLabel} round ${tahap.roundNo}.`,
      link: `/admin/proyek/${proyek.kode.toLowerCase()}`,
    });
    return { ok: true, message: "Tahap disetujui — terima kasih." };
  });

export const requestProjectRevision = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const fd = data as FormData;
    const projectId = String(fd.get("projectId") ?? "");
    const text = String(fd.get("text") ?? "").trim();
    const file = fd.get("file");
    const proyek = await getProyekByIdOrKode(db, projectId);
    if (!proyek || proyek.userId !== user.id)
      return { ok: false, message: "Proyek tidak ditemukan." };
    const tahap = await activeTahapFor(db, proyek.id, proyek.status);
    if (!tahap || tahap.status !== "menunggu_approval") {
      return { ok: false, message: "Tidak ada hasil tahap yang menunggu peninjauan." };
    }
    if (!text) return { ok: false, message: "Tulis catatan revisi." };

    const now = Date.now();
    const nextRound = tahap.roundNo + 1;
    let fileKey: string | null = null;
    let fileName: string | null = null;
    let fileSize: number | null = null;
    if (file instanceof File && file.size > 0) {
      const uploaded = await uploadFile(`revisi/${proyek.kode}`, file, DRAFT_MAX_BYTES);
      fileKey = uploaded.key;
      fileName = file.name;
      fileSize = uploaded.size;
    }

    await db
      .update(tahapTable)
      .set({ status: "revisi", roundNo: nextRound, updatedAt: now })
      .where(eq(tahapTable.id, tahap.id));
    await db.insert(revisiTable).values({
      tahapId: tahap.id,
      pengirim: "penulis",
      pesan: `[Pengajuan Revisi Round ${nextRound}] ${text}`,
      ...(fileKey ? { filePath: fileKey, fileName, fileSize } : {}),
      roundNo: tahap.roundNo,
      createdAt: now,
      updatedAt: now,
    });
    if (tahap.fileOutputName) {
      await db.insert(proyekRiwayat).values({
        proyekId: proyek.id,
        tahap: proyek.status as StageNameRow,
        roundNo: tahap.roundNo,
        ringkasan: `Penulis mengajukan revisi: "${text}"`,
        fileName: tahap.fileOutputName,
        createdAt: now,
        updatedAt: now,
      });
    }
    await db
      .update(proyekBuku)
      .set({
        estimasi: `Revisi Round ${nextRound} dikirim ke admin — unlimited selama tahap aktif.`,
        updatedAt: now,
      })
      .where(eq(proyekBuku.id, proyek.id));
    await notifyAdmins(db, {
      tipe: "revisi",
      judul: `Revisi Round ${nextRound} untuk ${proyek.judul}`,
      isi: text,
      link: `/admin/proyek/${proyek.kode.toLowerCase()}`,
    });
    return { ok: true, message: `Revisi Round ${nextRound} dikirim ke tim produksi.` };
  });

export const addThreadMessage = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const fd = data as FormData;
    const projectId = String(fd.get("projectId") ?? "");
    const text = String(fd.get("text") ?? "").trim();
    const file = fd.get("file");
    const proyek = await getProyekByIdOrKode(db, projectId);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const isAdmin = user.isAdmin;
    if (!isAdmin && proyek.userId !== user.id)
      return { ok: false, message: "Proyek tidak ditemukan." };
    if (!text) return { ok: false, message: "Pesan kosong." };
    const tahap = await activeTahapFor(db, proyek.id, proyek.status);
    if (!tahap) return { ok: false, message: "Tahap aktif tidak ditemukan." };

    const now = Date.now();
    const role = isAdmin ? "admin" : "penulis";
    let fileKey: string | null = null;
    let fileName: string | null = null;
    let fileSize: number | null = null;
    if (file instanceof File && file.size > 0) {
      const uploaded = await uploadFile(`revisi/${proyek.kode}`, file, DRAFT_MAX_BYTES);
      fileKey = uploaded.key;
      fileName = file.name;
      fileSize = uploaded.size;
    }
    await db.insert(revisiTable).values({
      tahapId: tahap.id,
      pengirim: role,
      pesan: text,
      ...(fileKey ? { filePath: fileKey, fileName, fileSize } : {}),
      roundNo: tahap.roundNo,
      createdAt: now,
      updatedAt: now,
    });
    if (role === "penulis") {
      await notifyAdmins(db, {
        tipe: "thread",
        judul: `Pesan baru di thread ${proyek.judul}`,
        isi: text,
        link: `/admin/proyek/${proyek.kode.toLowerCase()}`,
      });
    } else {
      await notifyUser(db, proyek.userId, {
        judul: `Pesan baru di thread ${proyek.judul}`,
        isi: text,
        link: `/penulis/proyek/${proyek.kode.toLowerCase()}`,
      });
    }
    return { ok: true, message: "Pesan terkirim." };
  });

// ---------- profil penulis ----------

export const updateAuthorProfile = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        namaLengkapKtp: z.string(),
        nik: z.string(),
        phone: z.string().trim().max(20).optional(),
        alamat: z.string(),
        shippingAddress: z.object({
          full: z.string(),
          kecamatan: z.string(),
          kota: z.string(),
          postal: z.string(),
        }),
        bankName: z.string(),
        bankNumber: z.string(),
        bankHolder: z.string(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const user = await requireUser();
    const db = await getDb();
    const now = Date.now();
    const [existing] = await db
      .select()
      .from(profilesTable)
      .where(eq(profilesTable.userId, user.id))
      .limit(1);
    const bankChanged =
      !existing ||
      existing.bankNama !== data.bankName ||
      existing.bankNo !== data.bankNumber ||
      existing.bankAtasNama !== data.bankHolder;

    const values = {
      namaLengkapKtp: data.namaLengkapKtp || user.nama,
      nik: data.nik || null,
      alamat: data.alamat || null,
      alamatPengiriman: data.shippingAddress,
      bankNama: data.bankName || null,
      bankNo: data.bankNumber || null,
      bankAtasNama: data.bankHolder || null,
      bankVerified: bankChanged ? false : (existing?.bankVerified ?? false),
      pendingReviewNote: bankChanged
        ? "Perubahan rekening menunggu verifikasi admin sebelum payout."
        : (existing?.pendingReviewNote ?? null),
      updatedAt: now,
    };
    if (existing) {
      await db.update(profilesTable).set(values).where(eq(profilesTable.userId, user.id));
    } else {
      await db.insert(profilesTable).values({ userId: user.id, ...values });
      await db
        .update(usersTable)
        .set({ isAuthor: true, role: "penulis", updatedAt: now })
        .where(eq(usersTable.id, user.id));
    }
    if (data.phone !== undefined) {
      await db
        .update(usersTable)
        .set({ phone: data.phone || null, updatedAt: now })
        .where(eq(usersTable.id, user.id));
    }
    return {
      ok: true,
      message: bankChanged
        ? "Profil tersimpan — rekening menunggu verifikasi admin sebelum payout."
        : "Profil tersimpan.",
    };
  });

// ---------- admin: kurasi & produksi ----------

export const toggleKurasiCheck = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ projectId: z.string(), index: z.number().int(), done: z.boolean() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectId);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const checklist = [...proyek.kurasiChecklist];
    if (checklist[data.index]) {
      checklist[data.index] = { ...checklist[data.index]!, done: data.done };
    }
    await db
      .update(proyekBuku)
      .set({ kurasiChecklist: checklist, updatedAt: Date.now() })
      .where(eq(proyekBuku.id, proyek.id));
    return { ok: true, message: "Checklist diperbarui." };
  });

const DEFAULT_KURASI_CHECKLIST = [
  { item: "Kelengkapan naskah (bukan proposal/kerangka)", done: false },
  { item: "Cek plagiarisme (hasil dicatat)", done: false },
  { item: "Kesesuaian dengan kriteria penerbit", done: false },
  { item: "Estimasi kelengkapan data penulis untuk kontrak", done: false },
];

export const approveKurasi = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ projectId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectId);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const claimed = await claimProyekStatus(db, proyek.id, "kurasi", "editing");
    if (!claimed) return { ok: false, message: "Proyek tidak sedang di tahap kurasi." };
    const now = Date.now();
    const [kurasiTahap] = await db
      .select()
      .from(tahapTable)
      .where(and(eq(tahapTable.proyekId, proyek.id), eq(tahapTable.tahap, "kurasi")))
      .limit(1);
    if (kurasiTahap) {
      await db
        .update(tahapTable)
        .set({ status: "selesai", selesaiAt: now, updatedAt: now })
        .where(eq(tahapTable.id, kurasiTahap.id));
    }
    const [editingTahap] = await db
      .select()
      .from(tahapTable)
      .where(and(eq(tahapTable.proyekId, proyek.id), eq(tahapTable.tahap, "editing")))
      .limit(1);
    if (editingTahap) {
      await db
        .update(tahapTable)
        .set({ status: "proses", roundNo: 1, mulaiAt: now, updatedAt: now })
        .where(eq(tahapTable.id, editingTahap.id));
    }
    await db
      .update(proyekBuku)
      .set({
        estimasi: "Naskah diterima kurasi — tim mulai tahap Editing (SLA 14 hari).",
        updatedAt: now,
      })
      .where(eq(proyekBuku.id, proyek.id));
    await notifyUser(db, proyek.userId, {
      judul: `Naskah "${proyek.judul}" lolos kurasi`,
      isi: "Produksi dimulai dari tahap Editing (SLA 14 hari kerja).",
      link: `/penulis/proyek/${proyek.kode.toLowerCase()}`,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "approve_kurasi",
      entitas: "proyek_buku",
      entitasId: proyek.kode,
    });
    return { ok: true, message: "Naskah diterima — produksi dimulai." };
  });

export const rejectKurasiWithRefund = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ projectId: z.string(), reason: z.string() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectId);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const claimed = await claimProyekStatus(db, proyek.id, "kurasi", "ditolak_refund");
    if (!claimed) return { ok: false, message: "Proyek tidak sedang di tahap kurasi." };

    const [inv] = await db
      .select()
      .from(invoiceTable)
      .where(and(eq(invoiceTable.proyekId, proyek.id), eq(invoiceTable.tipe, "jasa_penerbitan")))
      .limit(1);
    const [profile] = await db
      .select()
      .from(profilesTable)
      .where(eq(profilesTable.userId, proyek.userId))
      .limit(1);
    const bankLabel = profile?.bankNo
      ? `${profile.bankNama} ${profile.bankNo} a.n. ${profile.bankAtasNama}`
      : "Belum melengkapi rekening";

    const now = Date.now();
    const kode = await kodeRefund(db);
    await db.insert(refundTable).values({
      kode,
      ...(inv ? { invoiceId: inv.id } : {}),
      proyekId: proyek.id,
      userId: proyek.userId,
      nominal: inv?.jumlah ?? 0,
      alasan: data.reason.trim(),
      rekeningTujuan: bankLabel,
      status: "diproses",
      createdAt: now,
      updatedAt: now,
    });
    await db
      .update(proyekBuku)
      .set({
        alasanTolak: data.reason.trim(),
        estimasi: `Naskah ditolak di kurasi — refund penuh (${kode}) sedang diproses.`,
        updatedAt: now,
      })
      .where(eq(proyekBuku.id, proyek.id));
    await notifyUser(db, proyek.userId, {
      judul: `Naskah "${proyek.judul}" tidak lolos kurasi`,
      isi: `Refund penuh ${kode} sedang diproses. Alasan: ${data.reason.trim()}`,
      link: `/penulis/proyek/${proyek.kode.toLowerCase()}`,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "reject_kurasi_refund",
      entitas: "proyek_buku",
      entitasId: proyek.kode,
      payload: { kode, nominal: inv?.jumlah ?? 0, alasan: data.reason.trim() },
    });
    return { ok: true, message: `Naskah ditolak — refund ${kode} dibuat.` };
  });

export const uploadStageResult = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const fd = data as FormData;
    const projectId = String(fd.get("projectId") ?? "");
    const adminNote = String(fd.get("adminNote") ?? "").trim();
    const file = fd.get("file");
    const coverBFile = fd.get("coverBFile");
    const coverOptionsRaw = String(fd.get("coverOptions") ?? "[]");

    const proyek = await getProyekByIdOrKode(db, projectId);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    if (!["editing", "layout_cover", "proof_cetak"].includes(proyek.status)) {
      return { ok: false, message: "Proyek tidak sedang di tahap produksi." };
    }
    const tahap = await activeTahapFor(db, proyek.id, proyek.status);
    if (!tahap) return { ok: false, message: "Tahap aktif tidak ditemukan." };

    const now = Date.now();
    let fileKey: string | null = null;
    let fileName = String(fd.get("fileName") ?? "").trim();
    let fileSize: number | null = null;
    if (file instanceof File && file.size > 0) {
      const uploaded = await uploadFile(`stage-outputs/${proyek.kode}`, file, DRAFT_MAX_BYTES);
      fileKey = uploaded.key;
      fileName = file.name;
      fileSize = uploaded.size;
    }
    if (!fileName) return { ok: false, message: "Lampirkan file hasil tahap atau isi nama file." };

    let coverBUploaded: { key: string; name: string; size: number } | null = null;
    if (coverBFile instanceof File && coverBFile.size > 0) {
      const uploadedB = await uploadFile(
        `stage-outputs/${proyek.kode}`,
        coverBFile,
        DRAFT_MAX_BYTES,
      );
      coverBUploaded = { key: uploadedB.key, name: coverBFile.name, size: uploadedB.size };
    }

    let coverOptions: {
      id: string;
      label: string;
      fileName: string;
      fileKey?: string;
      size: number;
      note?: string;
    }[] = [];
    try {
      const parsed = JSON.parse(coverOptionsRaw) as Array<{
        id?: string;
        label?: string;
        fileName?: string;
        size?: number | string;
        note?: string;
      }>;
      if (Array.isArray(parsed)) {
        coverOptions = parsed.map((opt) => {
          const isCoverA = opt.id === "cover-a";
          const isCoverB = opt.id === "cover-b";
          const resolvedKey = isCoverA
            ? (fileKey ?? undefined)
            : isCoverB
              ? coverBUploaded?.key
              : undefined;
          const resolvedSize = isCoverA
            ? (fileSize ?? (Number(opt.size) || 0))
            : isCoverB
              ? (coverBUploaded?.size ?? (Number(opt.size) || 0))
              : Number(opt.size) || 0;
          return {
            id: String(opt.id ?? ""),
            label: String(opt.label ?? ""),
            fileName: isCoverB && coverBUploaded ? coverBUploaded.name : String(opt.fileName ?? ""),
            ...(resolvedKey ? { fileKey: resolvedKey } : {}),
            size: resolvedSize,
            ...(opt.note ? { note: String(opt.note) } : {}),
          };
        });
      }
    } catch {
      coverOptions = [];
    }

    const stageName =
      proyek.status === "editing"
        ? "Naskah hasil editing"
        : proyek.status === "layout_cover"
          ? "Layout & alternatif cover"
          : "Proof cetak final";

    await db
      .update(tahapTable)
      .set({
        status: "menunggu_approval",
        fileOutputPath: fileKey,
        fileOutputName: fileName,
        fileOutputSize: fileSize,
        catatanAdmin: adminNote,
        coverOptions,
        updatedAt: now,
      })
      .where(eq(tahapTable.id, tahap.id));
    await db
      .update(proyekBuku)
      .set({
        estimasi: `Hasil round ${tahap.roundNo} telah diupload — menunggu persetujuan penulis.`,
        updatedAt: now,
      })
      .where(eq(proyekBuku.id, proyek.id));
    await notifyUser(db, proyek.userId, {
      judul: `${proyek.judul} menunggu persetujuan Anda`,
      isi: `${stageName} (round ${tahap.roundNo}) siap ditinjau.`,
      link: `/penulis/proyek/${proyek.kode.toLowerCase()}`,
    });
    void admin;
    return { ok: true, message: "Hasil tahap terupload — menunggu persetujuan penulis." };
  });

export const createScopeChangeInvoice = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        projectId: z.string(),
        targetStage: z.enum(["editing", "layout_cover", "proof_cetak"]),
        description: z.string(),
        amount: z.number(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectId);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const existing = await db
      .select()
      .from(invoiceTable)
      .where(and(eq(invoiceTable.proyekId, proyek.id), eq(invoiceTable.tipe, "jasa_scope")));
    const now = Date.now();
    const settings = await getSettings(db);
    const kode = `INV-ADD-${proyek.kode.slice(-3)}-${existing.length + 1}`;
    await db.insert(invoiceTable).values({
      kode,
      tipe: "jasa_scope",
      proyekId: proyek.id,
      userId: proyek.userId,
      jumlah: Math.max(0, Math.round(data.amount)),
      status: "menunggu_pembayaran",
      kadaluarsaAt: now + settings.invoiceExpiryDays * DAY_MS,
      targetStage: data.targetStage,
      deskripsi: data.description.trim(),
      createdAt: now,
      updatedAt: now,
    });
    await notifyUser(db, proyek.userId, {
      judul: `Invoice tambahan ${kode} untuk ${proyek.judul}`,
      isi: `${data.description.trim()} — bayar agar tahap terkait dibuka kembali.`,
      link: `/penulis/proyek/${proyek.kode.toLowerCase()}`,
    });
    await audit(db, {
      aksi: "invoice_scope",
      entitas: "proyek_buku",
      entitasId: proyek.kode,
      payload: { kode, amount: data.amount, targetStage: data.targetStage },
    });
    return { ok: true, message: `Invoice tambahan ${kode} dibuat.` };
  });

// ---------- admin: ISBN ----------

export const updateIsbnRecord = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        projectCode: z.string(),
        isbnCetak: z.string().optional(),
        isbnDigital: z.string().optional(),
        depositEksemplar: z.boolean().optional(),
        haki: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectCode);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const [isbn] = await db
      .select()
      .from(isbnTable)
      .where(eq(isbnTable.proyekId, proyek.id))
      .limit(1);
    if (!isbn) return { ok: false, message: "Data ISBN tidak ditemukan." };
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (data.isbnCetak !== undefined) patch["isbnCetak"] = data.isbnCetak.trim();
    if (data.isbnDigital !== undefined) patch["isbnDigital"] = data.isbnDigital.trim();
    if (data.depositEksemplar !== undefined || data.haki !== undefined) {
      patch["checklistLegal"] = {
        ...isbn.checklistLegal,
        ...(data.depositEksemplar !== undefined ? { depositEksemplar: data.depositEksemplar } : {}),
        ...(data.haki !== undefined ? { haki: data.haki } : {}),
      };
    }
    await db.update(isbnTable).set(patch).where(eq(isbnTable.id, isbn.id));
    // Mirror nomor ISBN ke buku_toko + format (sumber tampilan proyek & toko).
    const linked = await linkedBook(db, proyek.id);
    if (linked) {
      await db
        .update(bukuToko)
        .set({
          ...(data.isbnCetak !== undefined ? { isbnCetak: data.isbnCetak.trim() } : {}),
          ...(data.isbnDigital !== undefined ? { isbnDigital: data.isbnDigital.trim() } : {}),
          updatedAt: Date.now(),
        })
        .where(eq(bukuToko.id, linked.buku.id));
      if (data.isbnCetak !== undefined) {
        await db
          .update(formatBuku)
          .set({ isbn: data.isbnCetak.trim(), updatedAt: Date.now() })
          .where(and(eq(formatBuku.bukuTokoId, linked.buku.id), eq(formatBuku.format, "Cetak")));
      }
      if (data.isbnDigital !== undefined) {
        await db
          .update(formatBuku)
          .set({ isbn: data.isbnDigital.trim(), updatedAt: Date.now() })
          .where(
            and(
              eq(formatBuku.bukuTokoId, linked.buku.id),
              inArray(formatBuku.format, ["PDF", "EPUB"]),
            ),
          );
      }
    }
    return { ok: true, message: "Data ISBN tersimpan." };
  });

export const ensurePrepublishListing = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ projectId: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; slug?: string; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectId);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const settings = await getSettings(db);
    const now = Date.now();

    const existing = await linkedBook(db, proyek.id);
    if (existing) {
      if (existing.buku.status === "draft") {
        await db
          .update(bukuToko)
          .set({ status: "pra_terbit", updatedAt: now })
          .where(eq(bukuToko.id, existing.buku.id));
      }
      return {
        ok: true,
        slug: existing.buku.slug,
        message: `Halaman pra-terbit /buku/${existing.buku.slug} aktif untuk pengajuan Perpusnas RI.`,
      };
    }

    const baseSlug = slugify(proyek.judul) || proyek.kode.toLowerCase();
    const taken = await db
      .select({ id: bukuToko.id })
      .from(bukuToko)
      .where(eq(bukuToko.slug, baseSlug))
      .limit(1);
    const slug = taken.length > 0 ? `${baseSlug}-${proyek.kode.slice(-3)}` : baseSlug;
    const [buku] = await db
      .insert(bukuToko)
      .values({
        proyekId: proyek.id,
        judul: proyek.judul,
        penulis: proyek.penulisTampil ?? "",
        penerbit: settings.brandName,
        slug,
        kategori: proyek.kategori,
        sinopsis: proyek.sinopsis,
        deskripsi: proyek.sinopsis,
        coverPath: "/covers/fiksi-fajar.png",
        halaman: proyek.estimasiHalaman ?? 200,
        dimensi: "13 × 19 cm",
        status: "pra_terbit",
        royaltiCetak: proyek.royaltiCetak ?? settings.defaultRoyaltyCetak,
        royaltiDigital: proyek.royaltiDigital ?? settings.defaultRoyaltyDigital,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!buku) return { ok: false, message: "Gagal membuat listing." };
    await db.insert(formatBuku).values([
      {
        bukuTokoId: buku.id,
        format: "Cetak",
        harga: 0,
        beratGram: 320,
        isbn: "",
        fileMasterPath: proyek.printReadyPath ?? proyek.printReadyName ?? "",
        aktif: false,
      },
      { bukuTokoId: buku.id, format: "PDF", harga: 0, isbn: "", aktif: false },
      { bukuTokoId: buku.id, format: "EPUB", harga: 0, isbn: "", aktif: false },
    ]);
    return {
      ok: true,
      slug: buku.slug,
      message: `Halaman pra-terbit /buku/${buku.slug} dibuat — siap disalin ke portal Perpusnas RI.`,
    };
  });

export const markIsbnSubmitted = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ projectCode: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectCode);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const [isbn] = await db
      .select()
      .from(isbnTable)
      .where(eq(isbnTable.proyekId, proyek.id))
      .limit(1);
    if (!isbn) return { ok: false, message: "Data ISBN tidak ditemukan." };
    const settings = await getSettings(db);
    const linked = await linkedBook(db, proyek.id);
    const readiness = checkPerpusnasReadiness(linked?.book, settings.brandName);
    if (!readiness.ok) {
      return {
        ok: false,
        message: `Lengkapi syarat link produk Perpusnas dulu: ${readiness.missing.join(", ")}.`,
      };
    }
    const now = Date.now();
    await db
      .update(isbnTable)
      .set({
        status: "diajukan",
        diajukanAt: now,
        productSlug: linked?.buku.slug ?? isbn.productSlug,
        updatedAt: now,
      })
      .where(eq(isbnTable.id, isbn.id));
    return {
      ok: true,
      message: `Pengajuan ISBN ditandai Diajukan dengan tautan /buku/${linked?.buku.slug}.`,
    };
  });

export const markIsbnIssuedAndReady = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ projectCode: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const proyek = await getProyekByIdOrKode(db, data.projectCode);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };
    const [isbn] = await db
      .select()
      .from(isbnTable)
      .where(eq(isbnTable.proyekId, proyek.id))
      .limit(1);
    if (!isbn) return { ok: false, message: "Data ISBN tidak ditemukan." };
    const isbnCetak = isbn.isbnCetak?.trim() ?? "";
    const isbnDigital = isbn.isbnDigital?.trim() ?? "";
    if (!isbnCetak && !isbnDigital) {
      return {
        ok: false,
        message: "Isi minimal satu nomor ISBN (cetak atau digital) sebelum menandai terbit.",
      };
    }
    const now = Date.now();
    await db
      .update(isbnTable)
      .set({ status: "terbit", terbitAt: now, updatedAt: now })
      .where(eq(isbnTable.id, isbn.id));

    const claimed = await claimProyekStatus(db, proyek.id, "isbn", "siap_terbit");
    await db
      .update(proyekBuku)
      .set({
        estimasi:
          "ISBN terbit — admin menyiapkan harga, rate royalti, listing toko, dan eksemplar penulis.",
        updatedAt: now,
      })
      .where(eq(proyekBuku.id, proyek.id));
    // Mirror ISBN ke buku_toko (per format).
    const linked = await linkedBook(db, proyek.id);
    if (linked) {
      await db
        .update(bukuToko)
        .set({
          ...(isbnCetak ? { isbnCetak } : {}),
          ...(isbnDigital ? { isbnDigital } : {}),
          updatedAt: now,
        })
        .where(eq(bukuToko.id, linked.buku.id));
      if (isbnCetak) {
        await db
          .update(formatBuku)
          .set({ isbn: isbnCetak, updatedAt: now })
          .where(and(eq(formatBuku.bukuTokoId, linked.buku.id), eq(formatBuku.format, "Cetak")));
      }
      if (isbnDigital) {
        await db
          .update(formatBuku)
          .set({ isbn: isbnDigital, updatedAt: now })
          .where(
            and(
              eq(formatBuku.bukuTokoId, linked.buku.id),
              inArray(formatBuku.format, ["PDF", "EPUB"]),
            ),
          );
      }
    }
    await notifyUser(db, proyek.userId, {
      judul: `ISBN "${proyek.judul}" telah terbit`,
      isi: `Cetak: ${isbnCetak || "—"} · Digital: ${isbnDigital || "—"}. Buku memasuki tahap Siap Terbit.`,
      link: `/penulis/proyek/${proyek.kode.toLowerCase()}`,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "isbn_terbit",
      entitas: "proyek_buku",
      entitasId: proyek.kode,
    });
    return { ok: true, message: "ISBN tercatat dan proyek maju ke tahap Siap Terbit." };
  });
