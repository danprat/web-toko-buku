// Admin toko: editor buku/format, penerbitan proyek (buku terbit + eksemplar penulis),
// CRUD paket/add-on/rekening, dan update settings skalar.

import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import { z } from "zod";
import { canActivateFormat, slugify } from "@/lib/domain/state-machine";
import type {
  BankAccount,
  PublishingAddOn,
  PublishingPackage,
  QrisConfig,
} from "@/lib/publishing-data";
import { getDb, getR2, type Db } from "../../server/db";
import { requireAdmin } from "../../server/auth";
import {
  getSettings,
  QRIS_REKENING_KODE,
  SETTINGS_DEFAULTS,
  updateSettings,
} from "../../server/settings";
import { labelWaktu, namaFile } from "../../server/views";
import { parseQRIS } from "@/lib/qris/parser";
import { validateQRIS } from "@/lib/qris/validator";
import { audit, notifyUser } from "../../server/api/helpers";
import {
  addon as addonTable,
  authorProfiles as profilesTable,
  bukuToko,
  formatBuku,
  isbnPengajuan as isbnTable,
  lisensiDigital,
  masterVersi,
  paket as paketTable,
  pembayaran as pembayaranTable,
  pengaturan as pengaturanTable,
  pesanan as pesananTable,
  pesananItem as pesananItemTable,
  proyekAddon as proyekAddonTable,
  proyekBuku,
  rekeningBank,
} from "../../server/schema";
import { kodeEksemplar } from "../../server/codes";

const bookFormatSchema = z.object({
  name: z.enum(["Cetak", "PDF", "EPUB"]),
  price: z.number(),
  discountPrice: z.number().optional(),
  weightGram: z.number().optional(),
  isbn: z.string().optional(),
  masterFile: z.string().optional(),
  active: z.boolean(),
});

const bookSchema = z.object({
  isNew: z.boolean(),
  book: z.object({
    slug: z.string(),
    proyekId: z.string().optional(),
    title: z.string(),
    author: z.string(),
    publisher: z.string().optional(),
    category: z.string(),
    cover: z.string(),
    coverGallery: z.array(z.string()).optional(),
    highlight: z.string().optional(),
    synopsis: z.string(),
    description: z.string(),
    pages: z.number().optional(),
    dimensions: z.string().optional(),
    isbnCetak: z.string().optional(),
    isbnDigital: z.string().optional(),
    status: z.enum(["draft", "pra_terbit", "terbit", "arsip"]),
    royaltyRate: z.object({
      cetak: z.number().min(0).max(100),
      digital: z.number().min(0).max(100),
    }),
    formats: z.array(bookFormatSchema),
  }),
});

type BookInput = z.infer<typeof bookSchema>["book"];

// ---------- persist buku + format (internal, dipakai saveBook & publish) ----------

async function persistBook(
  db: Db,
  input: BookInput,
  adminId: string,
  now: number,
): Promise<{ ok: boolean; message: string }> {
  for (const f of input.formats.filter((f) => f.active)) {
    const verdict = canActivateFormat({
      name: f.name,
      price: f.price,
      isbn: f.isbn ?? "",
      masterFile: f.masterFile ?? "",
      weightGram: f.weightGram,
    });
    if (!verdict.ok) return { ok: false, message: `Format ${f.name}: ${verdict.reason}` };
  }
  const activeCount = input.formats.filter((f) => f.active).length;
  if (input.status === "terbit" && activeCount === 0) {
    return { ok: false, message: "Aktifkan minimal satu format sebelum status terbit." };
  }

  const [existing] = await db.select().from(bukuToko).where(eq(bukuToko.slug, input.slug)).limit(1);
  let resolvedProyekId: string | null = existing?.proyekId ?? null;
  if (input.proyekId) {
    const [proyekRow] = await db
      .select({ id: proyekBuku.id })
      .from(proyekBuku)
      .where(
        or(eq(proyekBuku.id, input.proyekId), eq(proyekBuku.kode, input.proyekId.toUpperCase())),
      )
      .limit(1);
    if (proyekRow) resolvedProyekId = proyekRow.id;
  }

  const cetakRate = Math.round(input.royaltyRate.cetak);
  const digitalRate = Math.round(input.royaltyRate.digital);

  const bukuValues = {
    ...(resolvedProyekId ? { proyekId: resolvedProyekId } : {}),
    judul: input.title,
    penulis: input.author,
    penerbit: input.publisher || SETTINGS_DEFAULTS.brandName,
    slug: input.slug,
    kategori: input.category,
    sinopsis: input.synopsis,
    deskripsi: input.description,
    coverPath: input.cover || "/covers/fiksi-fajar.png",
    coverGallery: input.coverGallery ?? [],
    ...(input.highlight ? { highlight: input.highlight } : { highlight: null }),
    isbnCetak: input.isbnCetak || null,
    isbnDigital: input.isbnDigital || null,
    halaman: input.pages ?? null,
    dimensi: input.dimensions ?? null,
    status: input.status,
    royaltiCetak: cetakRate,
    royaltiDigital: digitalRate,
    ...(input.status === "terbit" && !existing?.terbitAt ? { terbitAt: now } : {}),
    updatedAt: now,
  };

  let bukuId: string;
  if (existing) {
    await db.update(bukuToko).set(bukuValues).where(eq(bukuToko.id, existing.id));
    bukuId = existing.id;
  } else {
    const [created] = await db
      .insert(bukuToko)
      .values({ ...bukuValues, createdAt: now })
      .returning();
    if (!created) return { ok: false, message: "Gagal menyimpan buku." };
    bukuId = created.id;
  }

  if (resolvedProyekId) {
    await db
      .update(proyekBuku)
      .set({ royaltiCetak: cetakRate, royaltiDigital: digitalRate, updatedAt: now })
      .where(eq(proyekBuku.id, resolvedProyekId));
  }

  // Upsert per format — JANGAN hapus format yang sudah direferensikan
  // pesanan_item / lisensi_digital (FK + riwayat harga snapshot harus utuh).
  const existingFormats = await db
    .select()
    .from(formatBuku)
    .where(eq(formatBuku.bukuTokoId, bukuId));
  for (const f of input.formats) {
    const existingFmt = existingFormats.find((e) => e.format === f.name);
    const incomingMaster = f.masterFile?.trim() ?? "";
    const resolvedMasterPath =
      incomingMaster === ""
        ? (existingFmt?.fileMasterPath ?? null)
        : !incomingMaster.includes("/") &&
            existingFmt?.fileMasterPath &&
            namaFile(existingFmt.fileMasterPath) === incomingMaster
          ? existingFmt.fileMasterPath
          : incomingMaster;
    const values = {
      bukuTokoId: bukuId,
      format: f.name,
      harga: f.price,
      hargaDiskon: f.discountPrice && f.discountPrice > 0 ? f.discountPrice : null,
      beratGram: f.name === "Cetak" ? (f.weightGram ?? null) : null,
      isbn: f.isbn?.trim() || null,
      fileMasterPath: resolvedMasterPath,
      aktif: f.active,
      updatedAt: now,
    };
    if (existingFmt) {
      await db.update(formatBuku).set(values).where(eq(formatBuku.id, existingFmt.id));
    } else {
      await db.insert(formatBuku).values({ ...values, createdAt: now });
    }
  }

  // Hapus format yang tak lagi ada di input HANYA jika belum direferensikan;
  // yang direferensikan cukup dinonaktifkan agar riwayat pesanan tetap sah.
  const inputNames = new Set(input.formats.map((f) => f.name));
  const removable = existingFormats.filter((e) => !inputNames.has(e.format));
  if (removable.length > 0) {
    const itemRefs = await db
      .select({ formatBukuId: pesananItemTable.formatBukuId })
      .from(pesananItemTable)
      .where(
        inArray(
          pesananItemTable.formatBukuId,
          removable.map((r) => r.id),
        ),
      );
    const licRefs = await db
      .select({ formatBukuId: lisensiDigital.formatBukuId })
      .from(lisensiDigital)
      .where(
        inArray(
          lisensiDigital.formatBukuId,
          removable.map((r) => r.id),
        ),
      );
    const blockedIds = new Set([
      ...itemRefs.map((r) => r.formatBukuId),
      ...licRefs.map((r) => r.formatBukuId),
    ]);
    const deletable = removable.filter((r) => !blockedIds.has(r.id));
    const blocked = removable.filter((r) => blockedIds.has(r.id));
    if (deletable.length > 0) {
      await db.delete(formatBuku).where(
        inArray(
          formatBuku.id,
          deletable.map((d) => d.id),
        ),
      );
    }
    if (blocked.length > 0) {
      await db
        .update(formatBuku)
        .set({ aktif: false, updatedAt: now })
        .where(
          inArray(
            formatBuku.id,
            blocked.map((b) => b.id),
          ),
        );
      const names = blocked.map((b) => b.format).join(", ");
      return {
        ok: true,
        message: `Buku tersimpan. Format ${names} dipakai pesanan sehingga dinonaktifkan (bukan dihapus).`,
      };
    }
  }

  await audit(db, {
    userId: adminId,
    aksi: existing ? "update_buku" : "buat_buku",
    entitas: "buku_toko",
    entitasId: input.slug,
  });
  return { ok: true, message: `Buku "${input.title}" tersimpan.` };
}

async function createExemplarOrder(
  db: Db,
  input: { proyekId: string; userId: string; slug: string; judul: string; qty: number },
): Promise<string> {
  const kode = await kodeEksemplar(db);
  const now = Date.now();
  const [profile] = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, input.userId))
    .limit(1);
  const [pesanan] = await db
    .insert(pesananTable)
    .values({
      kode,
      userId: input.userId,
      jenis: "eksemplar_penulis",
      proyekId: input.proyekId,
      status: "dibayar",
      subtotal: 0,
      ongkir: 0,
      total: 0,
      ...(profile?.alamatPengiriman
        ? {
            alamatSnapshot: {
              nama: "",
              phone: "",
              full: profile.alamatPengiriman.full,
              kecamatan: profile.alamatPengiriman.kecamatan,
              kota: profile.alamatPengiriman.kota,
              postal: profile.alamatPengiriman.postal,
            },
          }
        : {}),
      beratTotalGram: 0,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  if (!pesanan) return kode;
  const [buku] = await db.select().from(bukuToko).where(eq(bukuToko.slug, input.slug)).limit(1);
  const [fmt] = buku
    ? await db
        .select()
        .from(formatBuku)
        .where(and(eq(formatBuku.bukuTokoId, buku.id), eq(formatBuku.format, "Cetak")))
        .limit(1)
    : [];
  if (fmt) {
    await db.insert(pesananItemTable).values({
      pesananId: pesanan.id,
      formatBukuId: fmt.id,
      jenis: "fisik",
      slugSnapshot: input.slug,
      judulSnapshot: input.judul,
      formatSnapshot: "Cetak",
      hargaSnapshot: 0,
      qty: input.qty,
      statusCetak: "-",
      createdAt: now,
      updatedAt: now,
    });
  }
  return kode;
}

// ---------- server functions ----------

export const saveBook = createServerFn({ method: "POST" })
  .validator((input: unknown) => bookSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    return persistBook(db, data.book, admin.id, Date.now());
  });

export const publishProjectToStore = createServerFn({ method: "POST" })
  .validator((input: unknown) => bookSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const input = data.book;
    const proyekId = input.proyekId ?? "";
    const [proyek] = await db
      .select()
      .from(proyekBuku)
      .where(or(eq(proyekBuku.id, proyekId), eq(proyekBuku.kode, proyekId.toUpperCase())))
      .limit(1);
    if (!proyek) return { ok: false, message: "Proyek tidak ditemukan." };

    const activeFormats = input.formats.filter((f) => f.active);
    if (activeFormats.length === 0) {
      return { ok: false, message: "Aktifkan minimal satu format buku sebelum menerbitkan." };
    }

    const [proyekPaket] = proyek.paketId
      ? await db.select().from(paketTable).where(eq(paketTable.id, proyek.paketId)).limit(1)
      : [];
    const copies = proyekPaket?.eksemplarCetak ?? 5;

    // Pertahankan slug yang sudah terdaftar di Perpusnas RI agar link tidak pernah patah.
    const [existingBook] = await db
      .select()
      .from(bukuToko)
      .where(eq(bukuToko.proyekId, proyek.id))
      .limit(1);
    const slug = (existingBook?.slug ?? slugify(input.title)) || input.slug;

    const now = Date.now();
    const persist = await persistBook(
      db,
      { ...input, slug, proyekId: proyek.id, status: "terbit" },
      admin.id,
      now,
    );
    if (!persist.ok) return persist;

    const [existingExemplar] = await db
      .select({ kode: pesananTable.kode })
      .from(pesananTable)
      .where(and(eq(pesananTable.proyekId, proyek.id), eq(pesananTable.jenis, "eksemplar_penulis")))
      .limit(1);
    const exemplarKode =
      existingExemplar?.kode ??
      (await createExemplarOrder(db, {
        proyekId: proyek.id,
        userId: proyek.userId,
        slug,
        judul: input.title,
        qty: copies,
      }));

    await db
      .update(proyekBuku)
      .set({
        status: "terbit",
        estimasi: `Buku live di toko sejak ${new Date(now).toISOString().slice(0, 10)}. Pesanan eksemplar penulis (${copies} eks — ${exemplarKode}) masuk antrean cetak POD.`,
        updatedAt: now,
      })
      .where(eq(proyekBuku.id, proyek.id));
    await db
      .update(isbnTable)
      .set({ productSlug: slug, updatedAt: now })
      .where(eq(isbnTable.proyekId, proyek.id));

    await notifyUser(db, proyek.userId, {
      judul: `Selamat! "${input.title}" resmi terbit`,
      isi: `Live di toko. ${copies} eksemplar cetak Anda (${exemplarKode}) masuk antrean POD.`,
      link: `/buku/${slug}`,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "terbitkan_buku",
      entitas: "proyek_buku",
      entitasId: proyek.kode,
      payload: { slug, eksemplar: copies },
    });
    return {
      ok: true,
      message: `"${input.title}" resmi terbit! Pesanan internal ${exemplarKode} (${copies} eksemplar penulis) otomatis dibuat.`,
    };
  });

// ---------- settings & master data ----------

export const updatePlatformSettings = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.record(z.string(), z.unknown()).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const prevSettings = await getSettings(db);
    const sanitized: Record<string, unknown> = { ...data };
    const clampPct = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : undefined;
    };
    for (const key of ["defaultRoyaltyCetak", "defaultRoyaltyDigital", "taxRate"] as const) {
      if (key in sanitized) {
        const clamped = clampPct(sanitized[key]);
        if (clamped !== undefined) sanitized[key] = clamped;
        else delete sanitized[key];
      }
    }
    if ("minPayout" in sanitized) {
      const n = Number(sanitized["minPayout"]);
      if (Number.isFinite(n)) sanitized["minPayout"] = Math.max(0, Math.round(n));
      else delete sanitized["minPayout"];
    }
    await updateSettings(db, sanitized);

    const now = Date.now();
    if (typeof sanitized["defaultRoyaltyCetak"] === "number") {
      await db
        .update(paketTable)
        .set({ royaltiCetak: sanitized["defaultRoyaltyCetak"], updatedAt: now })
        .where(eq(paketTable.royaltiCetak, prevSettings.defaultRoyaltyCetak));
    }
    if (typeof sanitized["defaultRoyaltyDigital"] === "number") {
      await db
        .update(paketTable)
        .set({ royaltiDigital: sanitized["defaultRoyaltyDigital"], updatedAt: now })
        .where(eq(paketTable.royaltiDigital, prevSettings.defaultRoyaltyDigital));
    }

    await audit(db, {
      userId: admin.id,
      aksi: "update_settings",
      entitas: "pengaturan",
      payload: sanitized,
    });
    return { ok: true, message: "Pengaturan tersimpan." };
  });

export const syncPackages = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.array(z.unknown()).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const settings = await getSettings(db);
    const rows = data as PublishingPackage[];
    const now = Date.now();
    const existingRows = await db.select().from(paketTable);
    const byKode = new Map(existingRows.map((row) => [row.kode, row]));
    const incomingCodes = new Set(rows.map((p) => p.code));

    for (const [i, p] of rows.entries()) {
      const existing = byKode.get(p.code);
      if (existing) {
        await db
          .update(paketTable)
          .set({
            nama: p.name,
            deskripsi: p.description,
            harga: p.price,
            fitur: p.features,
            eksemplarCetak: p.exemplarCopies,
            royaltiCetak: p.royaltyCetak ?? existing.royaltiCetak,
            royaltiDigital: p.royaltyDigital ?? existing.royaltiDigital,
            includedAddons: p.includedAddOns,
            populer: p.popular === true,
            aktif: p.active !== false,
            urutan: i,
            updatedAt: now,
          })
          .where(eq(paketTable.id, existing.id));
      } else {
        await db.insert(paketTable).values({
          kode: p.code,
          nama: p.name,
          deskripsi: p.description,
          harga: p.price,
          fitur: p.features,
          eksemplarCetak: p.exemplarCopies,
          royaltiCetak: p.royaltyCetak ?? settings.defaultRoyaltyCetak,
          royaltiDigital: p.royaltyDigital ?? settings.defaultRoyaltyDigital,
          includedAddons: p.includedAddOns,
          populer: p.popular === true,
          aktif: p.active !== false,
          urutan: i,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const removed = existingRows.filter((row) => !incomingCodes.has(row.kode));
    if (removed.length > 0) {
      const refs = await db
        .select({ paketId: proyekBuku.paketId })
        .from(proyekBuku)
        .where(
          inArray(
            proyekBuku.paketId,
            removed.map((r) => r.id),
          ),
        );
      const refIds = new Set(refs.map((r) => r.paketId).filter((id): id is string => Boolean(id)));
      const referencedIds = removed.filter((r) => refIds.has(r.id)).map((r) => r.id);
      const deletableIds = removed.filter((r) => !refIds.has(r.id)).map((r) => r.id);
      if (referencedIds.length > 0) {
        await db
          .update(paketTable)
          .set({ aktif: false, updatedAt: now })
          .where(inArray(paketTable.id, referencedIds));
      }
      if (deletableIds.length > 0) {
        await db.delete(paketTable).where(inArray(paketTable.id, deletableIds));
      }
    }
    return { ok: true, message: "Paket tersimpan." };
  });

const upsertPackageSchema = z.object({
  originalCode: z.string().optional(),
  code: z.string().optional(),
  name: z.string(),
  description: z.string(),
  price: z.number(),
  exemplarCopies: z.number(),
  features: z.array(z.string()),
  includedAddOns: z.array(z.string()),
  royaltyCetak: z.number().optional(),
  royaltyDigital: z.number().optional(),
  popular: z.boolean(),
  active: z.boolean(),
});

export const upsertPackage = createServerFn({ method: "POST" })
  .validator((input: unknown) => upsertPackageSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const settings = await getSettings(db);
    const originalCode = data.originalCode?.trim() || undefined;
    const name = data.name.trim();
    const description = data.description.trim();
    const price = Number.isFinite(data.price) ? Math.round(data.price) : -1;
    const exemplarCopies = Number.isFinite(data.exemplarCopies)
      ? Math.round(data.exemplarCopies)
      : -1;
    const features = data.features.map((f) => f.trim()).filter(Boolean);
    const includedAddOns = Array.from(
      new Set(data.includedAddOns.map((a) => a.trim()).filter(Boolean)),
    );
    const clampPct = (v: number | undefined, fallback: number) =>
      typeof v === "number" && Number.isFinite(v)
        ? Math.min(100, Math.max(0, Math.round(v)))
        : fallback;
    const royaltyCetak = clampPct(data.royaltyCetak, settings.defaultRoyaltyCetak);
    const royaltyDigital = clampPct(data.royaltyDigital, settings.defaultRoyaltyDigital);

    if (name.length < 2 || name.length > 80) {
      return { ok: false, message: "Nama paket wajib diisi (2–80 karakter)." };
    }
    if (description.length < 1 || description.length > 300) {
      return { ok: false, message: "Deskripsi singkat paket wajib diisi (maks. 300 karakter)." };
    }
    if (price < 0) {
      return { ok: false, message: "Harga paket tidak boleh negatif." };
    }
    if (exemplarCopies < 0 || exemplarCopies > 10000) {
      return { ok: false, message: "Jumlah eksemplar cetak harus antara 0–10.000." };
    }
    if (features.length === 0) {
      return { ok: false, message: "Tambahkan minimal 1 fitur paket." };
    }

    const existingRows = await db.select().from(paketTable);
    if (
      existingRows.some(
        (r) => r.kode !== originalCode && r.nama.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      return { ok: false, message: "Nama paket yang sama sudah terdaftar." };
    }

    const rawCode = (data.code?.trim() || slugify(name) || "PAKET")
      .toUpperCase()
      .replace(/[^A-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
    let code = rawCode;
    if (code.length < 2) {
      return { ok: false, message: "Kode paket minimal 2 karakter (huruf/angka)." };
    }

    const now = Date.now();
    if (originalCode) {
      const existing = existingRows.find((r) => r.kode === originalCode);
      if (!existing) {
        return { ok: false, message: "Paket penerbitan tidak ditemukan." };
      }
      if (existingRows.some((r) => r.id !== existing.id && r.kode === code)) {
        return { ok: false, message: `Kode paket "${code}" sudah digunakan.` };
      }
      if (!data.active && !existingRows.some((r) => r.id !== existing.id && r.aktif)) {
        return { ok: false, message: "Minimal 1 paket penerbitan harus aktif." };
      }
      if (data.popular) {
        await db
          .update(paketTable)
          .set({ populer: false, updatedAt: now })
          .where(ne(paketTable.id, existing.id));
      }
      await db
        .update(paketTable)
        .set({
          kode: code,
          nama: name,
          deskripsi: description,
          harga: price,
          fitur: features,
          eksemplarCetak: exemplarCopies,
          royaltiCetak: royaltyCetak,
          royaltiDigital: royaltyDigital,
          includedAddons: includedAddOns,
          populer: data.popular,
          aktif: data.active,
          updatedAt: now,
        })
        .where(eq(paketTable.id, existing.id));
      await audit(db, {
        userId: admin.id,
        aksi: "update_package",
        entitas: "paket",
        entitasId: existing.id,
        payload: {
          code,
          name,
          price,
          exemplarCopies,
          royaltyCetak,
          royaltyDigital,
          active: data.active,
        },
      });
      return { ok: true, message: "Paket penerbitan diperbarui." };
    }

    if (!data.active && !existingRows.some((r) => r.aktif)) {
      return { ok: false, message: "Minimal 1 paket penerbitan harus aktif." };
    }
    if (existingRows.some((r) => r.kode === code)) {
      if (data.code?.trim()) {
        return { ok: false, message: `Kode paket "${code}" sudah digunakan.` };
      }
      code = `${code.slice(0, 23)}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    }
    if (data.popular) {
      await db.update(paketTable).set({ populer: false, updatedAt: now });
    }
    const newId = crypto.randomUUID();
    const nextOrder = existingRows.reduce((max, r) => Math.max(max, r.urutan), -1) + 1;
    await db.insert(paketTable).values({
      id: newId,
      kode: code,
      nama: name,
      deskripsi: description,
      harga: price,
      fitur: features,
      eksemplarCetak: exemplarCopies,
      royaltiCetak: royaltyCetak,
      royaltiDigital: royaltyDigital,
      includedAddons: includedAddOns,
      populer: data.popular,
      aktif: data.active,
      urutan: nextOrder,
      createdAt: now,
      updatedAt: now,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "create_package",
      entitas: "paket",
      entitasId: newId,
      payload: {
        code,
        name,
        price,
        exemplarCopies,
        royaltyCetak,
        royaltyDigital,
        active: data.active,
      },
    });
    return { ok: true, message: "Paket penerbitan ditambahkan." };
  });

export const reorderPackages = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ codes: z.array(z.string().min(1)).min(1) }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const now = Date.now();
    for (const [index, code] of data.codes.entries()) {
      await db
        .update(paketTable)
        .set({ urutan: index, updatedAt: now })
        .where(eq(paketTable.kode, code));
    }
    await audit(db, {
      userId: admin.id,
      aksi: "reorder_packages",
      entitas: "paket",
      payload: { codes: data.codes },
    });
    return { ok: true, message: "Urutan paket diperbarui." };
  });

export const deletePackage = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ code: z.string().min(1) }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const existingRows = await db.select().from(paketTable);
    const target = existingRows.find((r) => r.kode === data.code);
    if (!target) {
      return { ok: false, message: "Paket penerbitan tidak ditemukan." };
    }
    if (target.aktif && !existingRows.some((r) => r.id !== target.id && r.aktif)) {
      return {
        ok: false,
        message:
          "Minimal 1 paket penerbitan harus aktif. Aktifkan paket lain terlebih dahulu sebelum menghapus paket ini.",
      };
    }
    const [ref] = await db
      .select({ id: proyekBuku.id })
      .from(proyekBuku)
      .where(eq(proyekBuku.paketId, target.id))
      .limit(1);
    if (ref) {
      return {
        ok: false,
        message:
          "Paket tidak dapat dihapus karena sudah digunakan pada proyek penulis. Nonaktifkan saja agar tidak tampil di halaman Jasa Penerbitan & Pengajuan.",
      };
    }
    await db.delete(paketTable).where(eq(paketTable.id, target.id));
    await audit(db, {
      userId: admin.id,
      aksi: "delete_package",
      entitas: "paket",
      entitasId: target.id,
      payload: { code: target.kode, name: target.nama },
    });
    return { ok: true, message: "Paket penerbitan dihapus." };
  });

export const syncAddOns = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.array(z.unknown()).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const rows = data as PublishingAddOn[];
    const now = Date.now();
    const existingRows = await db.select().from(addonTable);
    const byKode = new Map(existingRows.map((row) => [row.kode, row]));
    const incomingIds = new Set(rows.map((a) => a.id));

    for (const a of rows) {
      const existing = byKode.get(a.id);
      if (existing) {
        await db
          .update(addonTable)
          .set({
            nama: a.name,
            deskripsi: a.detail,
            harga: a.price,
            aktif: a.active !== false,
            updatedAt: now,
          })
          .where(eq(addonTable.id, existing.id));
      } else {
        await db.insert(addonTable).values({
          kode: a.id,
          nama: a.name,
          deskripsi: a.detail,
          harga: a.price,
          aktif: a.active !== false,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const removed = existingRows.filter((row) => !incomingIds.has(row.kode));
    if (removed.length > 0) {
      const refs = await db
        .select({ addonId: proyekAddonTable.addonId })
        .from(proyekAddonTable)
        .where(
          inArray(
            proyekAddonTable.addonId,
            removed.map((r) => r.id),
          ),
        );
      const refIds = new Set(refs.map((r) => r.addonId));
      const referencedIds = removed.filter((r) => refIds.has(r.id)).map((r) => r.id);
      const deletableIds = removed.filter((r) => !refIds.has(r.id)).map((r) => r.id);
      if (referencedIds.length > 0) {
        await db
          .update(addonTable)
          .set({ aktif: false, updatedAt: now })
          .where(inArray(addonTable.id, referencedIds));
      }
      if (deletableIds.length > 0) {
        await db.delete(addonTable).where(inArray(addonTable.id, deletableIds));
      }
    }
    return { ok: true, message: "Add-on tersimpan." };
  });

const upsertAddOnSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  detail: z.string(),
  price: z.number(),
  active: z.boolean(),
});

export const upsertAddOn = createServerFn({ method: "POST" })
  .validator((input: unknown) => upsertAddOnSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const targetId = data.id?.trim() || undefined;
    const name = data.name.trim();
    const detail = data.detail.trim() || "Layanan tambahan penerbitan";
    const price = Number.isFinite(data.price) ? Math.round(data.price) : -1;

    if (name.length < 2 || name.length > 80) {
      return { ok: false, message: "Nama add-on wajib diisi (2–80 karakter)." };
    }
    if (detail.length > 240) {
      return { ok: false, message: "Deskripsi add-on maksimal 240 karakter." };
    }
    if (price < 0) {
      return { ok: false, message: "Harga add-on tidak boleh negatif." };
    }

    const existingRows = await db.select().from(addonTable);
    if (
      existingRows.some(
        (r) => r.kode !== targetId && r.nama.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      return { ok: false, message: "Add-on dengan nama yang sama sudah terdaftar." };
    }

    const now = Date.now();
    if (targetId) {
      const existing = existingRows.find((r) => r.kode === targetId);
      if (!existing) {
        return { ok: false, message: "Layanan add-on tidak ditemukan." };
      }
      await db
        .update(addonTable)
        .set({
          nama: name,
          deskripsi: detail,
          harga: price,
          aktif: data.active,
          updatedAt: now,
        })
        .where(eq(addonTable.id, existing.id));

      if (existing.nama !== name) {
        const allPackages = await db.select().from(paketTable);
        for (const p of allPackages) {
          if (p.includedAddons.includes(existing.nama)) {
            await db
              .update(paketTable)
              .set({
                includedAddons: p.includedAddons.map((a) => (a === existing.nama ? name : a)),
                updatedAt: now,
              })
              .where(eq(paketTable.id, p.id));
          }
        }
      }

      await audit(db, {
        userId: admin.id,
        aksi: "update_addon",
        entitas: "addon",
        entitasId: existing.id,
        payload: { kode: existing.kode, name, price, active: data.active },
      });
      return { ok: true, message: "Add-on diperbarui." };
    }

    const baseSlug = slugify(name) || "layanan";
    let kode = `addon-${baseSlug}-${now.toString(36)}`;
    if (existingRows.some((r) => r.kode === kode)) {
      kode = `addon-${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
    }
    const newId = crypto.randomUUID();
    await db.insert(addonTable).values({
      id: newId,
      kode,
      nama: name,
      deskripsi: detail,
      harga: price,
      aktif: data.active,
      createdAt: now,
      updatedAt: now,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "create_addon",
      entitas: "addon",
      entitasId: newId,
      payload: { kode, name, price, active: data.active },
    });
    return { ok: true, message: "Add-on ditambahkan." };
  });

export const deleteAddOn = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.string().min(1) }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const existingRows = await db.select().from(addonTable);
    const target = existingRows.find((r) => r.kode === data.id);
    if (!target) {
      return { ok: false, message: "Layanan add-on tidak ditemukan." };
    }
    const [ref] = await db
      .select({ id: proyekAddonTable.id })
      .from(proyekAddonTable)
      .where(eq(proyekAddonTable.addonId, target.id))
      .limit(1);
    if (ref) {
      return {
        ok: false,
        message:
          "Add-on tidak dapat dihapus karena sudah tercatat pada proyek penulis. Nonaktifkan saja agar tidak bisa dipilih lagi.",
      };
    }

    const now = Date.now();
    const allPackages = await db.select().from(paketTable);
    for (const p of allPackages) {
      if (p.includedAddons.includes(target.nama)) {
        await db
          .update(paketTable)
          .set({
            includedAddons: p.includedAddons.filter((a) => a !== target.nama),
            updatedAt: now,
          })
          .where(eq(paketTable.id, p.id));
      }
    }

    await db.delete(addonTable).where(eq(addonTable.id, target.id));
    await audit(db, {
      userId: admin.id,
      aksi: "delete_addon",
      entitas: "addon",
      entitasId: target.id,
      payload: { kode: target.kode, name: target.nama },
    });
    return { ok: true, message: "Add-on dihapus." };
  });

export const syncBankAccounts = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.array(z.unknown()).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const settings = await getSettings(db);
    const hasActiveQris = Boolean(settings.qris?.active && settings.qris.imageUrl);
    const rows = (data as BankAccount[])
      .filter((b) => b.id !== QRIS_REKENING_KODE)
      .map((b) => ({
        ...b,
        bank: b.bank.trim(),
        number: b.number.trim(),
        holder: b.holder.trim(),
      }));
    if (!rows.some((b) => b.active) && !hasActiveQris) {
      return {
        ok: false,
        message: "Minimal 1 metode pembayaran harus aktif (rekening bank atau QRIS).",
      };
    }
    const now = Date.now();
    const existingRows = (await db.select().from(rekeningBank)).filter(
      (r) => r.kode !== QRIS_REKENING_KODE,
    );
    const byKode = new Map(existingRows.map((row) => [row.kode, row]));
    const incomingIds = new Set(rows.map((b) => b.id));

    for (const b of rows) {
      const existing = byKode.get(b.id);
      if (existing) {
        await db
          .update(rekeningBank)
          .set({
            bankNama: b.bank,
            noRekening: b.number,
            atasNama: b.holder,
            aktif: b.active,
            updatedAt: now,
          })
          .where(eq(rekeningBank.id, existing.id));
      } else {
        await db.insert(rekeningBank).values({
          kode: b.id,
          bankNama: b.bank,
          noRekening: b.number,
          atasNama: b.holder,
          aktif: b.active,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const removed = existingRows.filter((row) => !incomingIds.has(row.kode));
    let deactivatedCount = 0;
    if (removed.length > 0) {
      const refs = await db
        .select({ rekeningBankId: pembayaranTable.rekeningBankId })
        .from(pembayaranTable)
        .where(
          inArray(
            pembayaranTable.rekeningBankId,
            removed.map((r) => r.id),
          ),
        );
      const refIds = new Set(refs.map((r) => r.rekeningBankId));
      const referencedIds = removed.filter((r) => refIds.has(r.id)).map((r) => r.id);
      const deletableIds = removed.filter((r) => !refIds.has(r.id)).map((r) => r.id);
      if (referencedIds.length > 0) {
        deactivatedCount = referencedIds.length;
        await db
          .update(rekeningBank)
          .set({ aktif: false, updatedAt: now })
          .where(inArray(rekeningBank.id, referencedIds));
      }
      if (deletableIds.length > 0) {
        await db.delete(rekeningBank).where(inArray(rekeningBank.id, deletableIds));
      }
    }
    if (deactivatedCount > 0) {
      return {
        ok: true,
        message: `Rekening bank tersimpan (${deactivatedCount} rekening dengan riwayat pembayaran dinonaktifkan alih-alih dihapus).`,
      };
    }
    return { ok: true, message: "Rekening bank tersimpan." };
  });

const upsertBankAccountSchema = z.object({
  id: z.string().optional(),
  bank: z.string(),
  number: z.string(),
  holder: z.string(),
  active: z.boolean(),
});

export const upsertBankAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) => upsertBankAccountSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const kodeTarget = data.id?.trim() || undefined;
    if (kodeTarget === QRIS_REKENING_KODE) {
      return { ok: false, message: "Kode rekening ini dicadangkan untuk QRIS." };
    }
    const bank = data.bank.trim();
    const number = data.number.trim();
    const holder = data.holder.trim();

    if (!bank) return { ok: false, message: "Nama bank wajib diisi." };
    if (bank.length > 80) return { ok: false, message: "Nama bank maksimal 80 karakter." };
    if (!number) return { ok: false, message: "Nomor rekening wajib diisi." };
    if (!/^[0-9\s-]+$/.test(number) || number.replace(/\D/g, "").length < 4 || number.length > 40) {
      return {
        ok: false,
        message:
          "Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung (minimal 4 digit).",
      };
    }
    if (holder.length < 2 || holder.length > 120) {
      return { ok: false, message: "Nama pemilik rekening wajib diisi (minimal 2 karakter)." };
    }

    const settings = await getSettings(db);
    const hasActiveQris = Boolean(settings.qris?.active && settings.qris.imageUrl);
    const existingRows = (await db.select().from(rekeningBank)).filter(
      (r) => r.kode !== QRIS_REKENING_KODE,
    );
    const normalizeNo = (v: string) => v.replace(/[\s-]+/g, "").toLowerCase();
    const hasDuplicate = existingRows.some(
      (r) =>
        r.kode !== kodeTarget &&
        r.bankNama.trim().toLowerCase() === bank.toLowerCase() &&
        normalizeNo(r.noRekening) === normalizeNo(number),
    );
    if (hasDuplicate) {
      return {
        ok: false,
        message: "Rekening dengan bank dan nomor yang sama sudah terdaftar.",
      };
    }

    const now = Date.now();
    if (kodeTarget) {
      const existing = existingRows.find((r) => r.kode === kodeTarget);
      if (!existing) {
        return { ok: false, message: "Rekening bank tidak ditemukan." };
      }
      if (
        !data.active &&
        !existingRows.some((r) => r.id !== existing.id && r.aktif) &&
        !hasActiveQris
      ) {
        return {
          ok: false,
          message: "Minimal 1 metode pembayaran harus aktif (rekening bank atau QRIS).",
        };
      }
      await db
        .update(rekeningBank)
        .set({
          bankNama: bank,
          noRekening: number,
          atasNama: holder,
          aktif: data.active,
          updatedAt: now,
        })
        .where(eq(rekeningBank.id, existing.id));
      await audit(db, {
        userId: admin.id,
        aksi: "update_bank_account",
        entitas: "rekening_bank",
        entitasId: existing.id,
        payload: { kode: existing.kode, bank, number, holder, active: data.active },
      });
      return { ok: true, message: "Rekening bank diperbarui." };
    }

    if (!data.active && !existingRows.some((r) => r.aktif) && !hasActiveQris) {
      return {
        ok: false,
        message: "Minimal 1 metode pembayaran harus aktif (rekening bank atau QRIS).",
      };
    }

    const baseSlug = slugify(bank) || "rek";
    let kode = `bank-${baseSlug}-${now.toString(36)}`;
    if (existingRows.some((r) => r.kode === kode)) {
      kode = `bank-${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
    }
    const newId = crypto.randomUUID();
    await db.insert(rekeningBank).values({
      id: newId,
      kode,
      bankNama: bank,
      noRekening: number,
      atasNama: holder,
      aktif: data.active,
      createdAt: now,
      updatedAt: now,
    });
    await audit(db, {
      userId: admin.id,
      aksi: "create_bank_account",
      entitas: "rekening_bank",
      entitasId: newId,
      payload: { kode, bank, number, holder, active: data.active },
    });
    return { ok: true, message: "Rekening bank ditambahkan." };
  });

export const deleteBankAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.string().min(1) }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    if (data.id === QRIS_REKENING_KODE) {
      return { ok: false, message: "Gunakan aksi hapus QRIS untuk menghapus QRIS." };
    }
    const settings = await getSettings(db);
    const hasActiveQris = Boolean(settings.qris?.active && settings.qris.imageUrl);
    const existingRows = (await db.select().from(rekeningBank)).filter(
      (r) => r.kode !== QRIS_REKENING_KODE,
    );
    const target = existingRows.find((r) => r.kode === data.id);
    if (!target) {
      return { ok: false, message: "Rekening bank tidak ditemukan." };
    }
    if (
      target.aktif &&
      !existingRows.some((r) => r.id !== target.id && r.aktif) &&
      !hasActiveQris
    ) {
      return {
        ok: false,
        message:
          "Minimal 1 metode pembayaran harus aktif. Aktifkan rekening lain atau QRIS terlebih dahulu sebelum menghapus rekening ini.",
      };
    }
    const [ref] = await db
      .select({ id: pembayaranTable.id })
      .from(pembayaranTable)
      .where(eq(pembayaranTable.rekeningBankId, target.id))
      .limit(1);
    if (ref) {
      return {
        ok: false,
        message:
          "Rekening tidak dapat dihapus karena sudah digunakan pada riwayat transaksi pembayaran. Nonaktifkan saja agar tidak tampil di Checkout.",
      };
    }
    await db.delete(rekeningBank).where(eq(rekeningBank.id, target.id));
    await audit(db, {
      userId: admin.id,
      aksi: "delete_bank_account",
      entitas: "rekening_bank",
      entitasId: target.id,
      payload: { kode: target.kode, bank: target.bankNama, number: target.noRekening },
    });
    return { ok: true, message: "Rekening bank dihapus." };
  });

export const saveQrisSetting = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string; qris?: QrisConfig }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const fd = data as FormData;
    const file = fd.get("file");
    const settings = await getSettings(db);

    const merchantName =
      String(fd.get("merchantName") ?? "").trim() || settings.brandName || "Ruang Naskah";
    if (merchantName.length < 2 || merchantName.length > 100) {
      return { ok: false, message: "Nama merchant QRIS harus 2–100 karakter." };
    }
    const nmid = String(fd.get("nmid") ?? "").trim();
    if (nmid.length > 60) {
      return { ok: false, message: "NMID maksimal 60 karakter." };
    }
    const active = String(fd.get("active") ?? "true") !== "false";

    const prevImageUrl = settings.qris?.imageUrl ?? "";
    let imageUrl = prevImageUrl;
    let uploadedNewImage = false;
    const now = Date.now();

    if (file instanceof File && file.size > 0) {
      if (file.size > COVER_MAX_BYTES) {
        return { ok: false, message: "Ukuran gambar QRIS maksimal 5 MB." };
      }
      const contentType = coverContentType(file);
      if (!contentType) {
        return { ok: false, message: "Format gambar QRIS harus JPG, PNG, atau WEBP." };
      }
      const ext =
        contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
      const fileName = `qris-${now}.${ext}`;
      const r2 = await getR2();
      await r2.put(`qris/${fileName}`, await file.arrayBuffer(), {
        httpMetadata: { contentType },
      });
      imageUrl = `/qris-r2/${fileName}`;
      uploadedNewImage = true;
    }

    if (!imageUrl) {
      return {
        ok: false,
        message: "Pilih file gambar QRIS terlebih dahulu (JPG, PNG, atau WEBP).",
      };
    }

    if (!active) {
      const activeBankRows = (
        await db.select().from(rekeningBank).where(eq(rekeningBank.aktif, true))
      ).filter((r) => r.kode !== QRIS_REKENING_KODE);
      if (activeBankRows.length === 0) {
        return {
          ok: false,
          message:
            "Minimal 1 metode pembayaran harus aktif (aktifkan rekening bank terlebih dahulu).",
        };
      }
    }

    let payload = settings.qris?.payload;
    let merchantCity = settings.qris?.merchantCity;
    if (uploadedNewImage) {
      // Decoding image is performed in the admin browser; the payload is sent along
      // with the upload and validated again here before activation.
      const submittedPayload = String(fd.get("payload") ?? "").trim();
      if (!submittedPayload)
        return { ok: false, message: "QRIS tidak berhasil dibaca dari gambar." };
      const validation = validateQRIS(submittedPayload);
      if (!validation.valid)
        return { ok: false, message: `QRIS tidak valid: ${validation.errors[0]}` };
      const parsed = parseQRIS(submittedPayload);
      if (parsed.method !== "static")
        return { ok: false, message: "Upload QRIS statis, bukan QRIS dinamis." };
      if (parsed.currency !== "360")
        return { ok: false, message: "QRIS harus menggunakan mata uang Rupiah (360)." };
      payload = submittedPayload;
      merchantCity = parsed.merchantCity;
    }
    const nextQris: QrisConfig = {
      imageUrl,
      merchantName,
      ...(nmid ? { nmid } : {}),
      ...(payload ? { payload } : {}),
      ...(merchantCity ? { merchantCity } : {}),
      active,
    };
    await updateSettings(db, { qris: nextQris });

    if (uploadedNewImage && prevImageUrl.startsWith("/qris-r2/") && prevImageUrl !== imageUrl) {
      const oldName = prevImageUrl.slice("/qris-r2/".length);
      if (oldName && /^[a-zA-Z0-9._-]+$/.test(oldName)) {
        try {
          const r2 = await getR2();
          await r2.delete(`qris/${oldName}`);
        } catch {
          // abaikan kegagalan hapus file lama
        }
      }
    }

    await audit(db, {
      userId: admin.id,
      aksi: "save_qris_setting",
      entitas: "pengaturan",
      entitasId: "qris",
      payload: nextQris,
    });
    return {
      ok: true,
      message: prevImageUrl ? "Pengaturan QRIS diperbarui." : "QRIS berhasil diunggah.",
      qris: nextQris,
    };
  });

export const deleteQrisSetting = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const activeBankRows = (
      await db.select().from(rekeningBank).where(eq(rekeningBank.aktif, true))
    ).filter((r) => r.kode !== QRIS_REKENING_KODE);
    if (activeBankRows.length === 0) {
      return {
        ok: false,
        message: "Tidak dapat menghapus QRIS karena belum ada rekening bank yang aktif.",
      };
    }
    const settings = await getSettings(db);
    const prevImageUrl = settings.qris?.imageUrl ?? "";
    if (prevImageUrl.startsWith("/qris-r2/")) {
      const oldName = prevImageUrl.slice("/qris-r2/".length);
      if (oldName && /^[a-zA-Z0-9._-]+$/.test(oldName)) {
        try {
          const r2 = await getR2();
          await r2.delete(`qris/${oldName}`);
        } catch {
          // abaikan kegagalan hapus R2
        }
      }
    }
    await db.delete(pengaturanTable).where(eq(pengaturanTable.key, "qris"));
    await audit(db, {
      userId: admin.id,
      aksi: "delete_qris_setting",
      entitas: "pengaturan",
      entitasId: "qris",
      payload: { prevImageUrl },
    });
    return { ok: true, message: "QRIS dihapus." };
  },
);

export const getFullSettings = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const db = await getDb();
  return getSettings(db);
});

// Upload file master per format buku langsung ke R2:
// Cetak → print-masters/…, PDF/EPUB → ebook-masters/…
// file_master_path menyimpan kunci R2 penuh (unduhan lisensi memakai kunci itu).
export const uploadBookMaster = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string; key?: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const fd = data as FormData;
    const slug = String(fd.get("slug") ?? "");
    const formatName = String(fd.get("format") ?? "");
    const file = fd.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Pilih file terlebih dahulu." };
    }
    if (file.size > 50 * 1024 * 1024) {
      return { ok: false, message: "Ukuran file maksimal 50 MB." };
    }
    const [buku] = await db.select().from(bukuToko).where(eq(bukuToko.slug, slug)).limit(1);
    if (!buku) return { ok: false, message: "Buku tidak ditemukan." };
    const fmtName = formatName as "Cetak" | "PDF" | "EPUB";
    const [fmt] = await db
      .select()
      .from(formatBuku)
      .where(and(eq(formatBuku.bukuTokoId, buku.id), eq(formatBuku.format, fmtName)))
      .limit(1);
    if (!fmt) return { ok: false, message: `Format ${formatName} belum ada.` };

    const lower = file.name.toLowerCase();
    const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";
    const isEpub = lower.endsWith(".epub") || file.type === "application/epub+zip";
    if (fmtName === "Cetak" && !isPdf) {
      return { ok: false, message: "File siap-cetak harus PDF." };
    }
    if (fmtName === "PDF" && !isPdf) {
      return { ok: false, message: "File format PDF harus berkas .pdf." };
    }
    if (fmtName === "EPUB" && !isEpub) {
      return { ok: false, message: "File format EPUB harus berkas .epub." };
    }

    const ext = isEpub ? "epub" : "pdf";
    const prefix = fmtName === "Cetak" ? "print-masters" : "ebook-masters";
    const key = `${prefix}/${buku.slug}-${fmtName.toLowerCase()}-${Date.now()}.${ext}`;
    const r2 = await getR2();
    await r2.put(key, await file.arrayBuffer(), {
      httpMetadata: { contentType: isEpub ? "application/epub+zip" : "application/pdf" },
    });

    const now = Date.now();
    const [lastVersi] = await db
      .select({ versiNo: masterVersi.versiNo })
      .from(masterVersi)
      .where(eq(masterVersi.formatBukuId, fmt.id))
      .orderBy(desc(masterVersi.versiNo))
      .limit(1);
    const versiNo = (lastVersi?.versiNo ?? 0) + 1;

    await db
      .update(formatBuku)
      .set({ fileMasterPath: key, updatedAt: now })
      .where(eq(formatBuku.id, fmt.id));
    await db.insert(masterVersi).values({
      formatBukuId: fmt.id,
      path: key,
      versiNo,
      ukuran: file.size,
      uploadedBy: admin.id,
      createdAt: now,
      updatedAt: now,
    });

    await audit(db, {
      userId: admin.id,
      aksi: "upload_master_buku",
      entitas: "format_buku",
      entitasId: `${buku.slug}/${fmtName}`,
      payload: { key, size: file.size, versi: versiNo },
    });
    return {
      ok: true,
      message: `File master ${fmtName} terunggah (versi ${versiNo}). Pembeli dengan lisensi aktif mendapat versi ini saat mengunduh ulang.`,
      key,
    };
  });

// ---------- galeri sampul ----------

const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

function coverContentType(file: File): string | null {
  if (file.type && COVER_TYPES.includes(file.type)) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return null;
}

export const uploadBookCovers = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message: string; urls?: string[] }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const fd = data as FormData;
    const slug = String(fd.get("slug") ?? "");
    const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0) return { ok: false, message: "Pilih minimal satu gambar sampul." };

    const [buku] = await db.select().from(bukuToko).where(eq(bukuToko.slug, slug)).limit(1);
    if (!buku) return { ok: false, message: "Buku tidak ditemukan." };

    const r2 = await getR2();
    const urls: string[] = [];
    const now = Date.now();
    for (const [i, file] of files.entries()) {
      if (file.size > COVER_MAX_BYTES) {
        return { ok: false, message: `${file.name}: ukuran maksimal 5 MB per gambar.` };
      }
      const contentType = coverContentType(file);
      if (!contentType) {
        return { ok: false, message: `${file.name}: format harus JPG, PNG, atau WEBP.` };
      }
      const ext =
        contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
      const key = `covers/${buku.slug}-${now}-${i + 1}.${ext}`;
      await r2.put(key, await file.arrayBuffer(), { httpMetadata: { contentType } });
      urls.push(`/covers-r2/${buku.slug}-${now}-${i + 1}.${ext}`);
    }

    const gallery = [...buku.coverGallery, ...urls];
    const coverPath = buku.coverPath.startsWith("/covers-r2/")
      ? buku.coverPath
      : (urls[0] ?? buku.coverPath);
    await db
      .update(bukuToko)
      .set({ coverGallery: gallery, coverPath, updatedAt: now })
      .where(eq(bukuToko.id, buku.id));

    await audit(db, {
      userId: admin.id,
      aksi: "upload_sampul",
      entitas: "buku_toko",
      entitasId: buku.slug,
      payload: { urls },
    });
    return { ok: true, message: `${urls.length} sampul terunggah.`, urls };
  });

export const saveCoverGallery = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ slug: z.string(), gallery: z.array(z.string()), utama: z.string() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    const admin = await requireAdmin();
    const db = await getDb();
    const [buku] = await db.select().from(bukuToko).where(eq(bukuToko.slug, data.slug)).limit(1);
    if (!buku) return { ok: false, message: "Buku tidak ditemukan." };
    const utama = data.gallery.includes(data.utama)
      ? data.utama
      : (data.gallery[0] ?? buku.coverPath);
    await db
      .update(bukuToko)
      .set({
        coverGallery: data.gallery.filter((g) => g.startsWith("/covers-r2/")),
        coverPath: utama,
        updatedAt: Date.now(),
      })
      .where(eq(bukuToko.id, buku.id));
    await audit(db, {
      userId: admin.id,
      aksi: "atur_sampul_utama",
      entitas: "buku_toko",
      entitasId: buku.slug,
      payload: { utama, jumlah: data.gallery.length },
    });
    return { ok: true, message: "Galeri sampul tersimpan." };
  });

// Riwayat versi master per buku (untuk tampilan editor).
export const getMasterVersi = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const db = await getDb();
  const rows = await db
    .select({
      formatBukuId: masterVersi.formatBukuId,
      format: formatBuku.format,
      slug: bukuToko.slug,
      versiNo: masterVersi.versiNo,
      fileName: masterVersi.path,
      ukuran: masterVersi.ukuran,
      uploadedAt: masterVersi.createdAt,
    })
    .from(masterVersi)
    .innerJoin(formatBuku, eq(formatBuku.id, masterVersi.formatBukuId))
    .innerJoin(bukuToko, eq(bukuToko.id, formatBuku.bukuTokoId))
    .orderBy(desc(masterVersi.versiNo));
  return rows.map((r) => ({
    formatBukuId: r.formatBukuId,
    format: r.format,
    slug: r.slug,
    versiNo: r.versiNo,
    fileName: r.fileName.split("/").pop() ?? r.fileName,
    ukuran: r.ukuran ?? 0,
    uploadedAt: labelWaktu(r.uploadedAt),
  }));
});
