// Admin toko: editor buku/format, penerbitan proyek (buku terbit + eksemplar penulis),
// CRUD paket/add-on/rekening, dan update settings skalar.

import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { canActivateFormat, slugify } from "@/lib/domain/state-machine";
import type { BankAccount, PublishingAddOn, PublishingPackage } from "@/lib/publishing-data";
import { getDb, getR2, type Db } from "../../server/db";
import { requireAdmin } from "../../server/auth";
import { getSettings, SETTINGS_DEFAULTS, updateSettings } from "../../server/settings";
import { labelWaktu } from "../../server/views";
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
  pesanan as pesananTable,
  pesananItem as pesananItemTable,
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
    royaltyRate: z.object({ cetak: z.number().min(0).max(100), digital: z.number().min(0).max(100) }),
    formats: z.array(bookFormatSchema),
  }),
});

type BookInput = z.infer<typeof bookSchema>["book"];

// ---------- persist buku + format (internal, dipakai saveBook & publish) ----------

async function persistBook(db: Db, input: BookInput, adminId: string, now: number): Promise<{ ok: boolean; message: string }> {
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
  const existingFormats = await db.select().from(formatBuku).where(eq(formatBuku.bukuTokoId, bukuId));
  for (const f of input.formats) {
    const values = {
      bukuTokoId: bukuId,
      format: f.name,
      harga: f.price,
      ...(f.discountPrice ? { hargaDiskon: f.discountPrice } : {}),
      ...(f.weightGram ? { beratGram: f.weightGram } : {}),
      ...(f.isbn ? { isbn: f.isbn } : {}),
      ...(f.masterFile ? { fileMasterPath: f.masterFile } : {}),
      aktif: f.active,
      updatedAt: now,
    };
    const existingFmt = existingFormats.find((e) => e.format === f.name);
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
      .where(inArray(pesananItemTable.formatBukuId, removable.map((r) => r.id)));
    const licRefs = await db
      .select({ formatBukuId: lisensiDigital.formatBukuId })
      .from(lisensiDigital)
      .where(inArray(lisensiDigital.formatBukuId, removable.map((r) => r.id)));
    const blockedIds = new Set([...itemRefs.map((r) => r.formatBukuId), ...licRefs.map((r) => r.formatBukuId)]);
    const deletable = removable.filter((r) => !blockedIds.has(r.id));
    const blocked = removable.filter((r) => blockedIds.has(r.id));
    if (deletable.length > 0) {
      await db.delete(formatBuku).where(inArray(formatBuku.id, deletable.map((d) => d.id)));
    }
    if (blocked.length > 0) {
      await db
        .update(formatBuku)
        .set({ aktif: false, updatedAt: now })
        .where(inArray(formatBuku.id, blocked.map((b) => b.id)));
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

    const exemplarKode = await createExemplarOrder(db, {
      proyekId: proyek.id,
      userId: proyek.userId,
      slug,
      judul: input.title,
      qty: copies,
    });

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

    const paketPatch: Partial<{ royaltiCetak: number; royaltiDigital: number; updatedAt: number }> = {};
    if (typeof sanitized["defaultRoyaltyCetak"] === "number") {
      paketPatch.royaltiCetak = sanitized["defaultRoyaltyCetak"];
    }
    if (typeof sanitized["defaultRoyaltyDigital"] === "number") {
      paketPatch.royaltiDigital = sanitized["defaultRoyaltyDigital"];
    }
    if (Object.keys(paketPatch).length > 0) {
      await db.update(paketTable).set({ ...paketPatch, updatedAt: Date.now() });
    }

    await audit(db, { userId: admin.id, aksi: "update_settings", entitas: "pengaturan", payload: sanitized });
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
    await db.delete(paketTable);
    await db.insert(paketTable).values(
      rows.map((p, i) => ({
        kode: p.code,
        nama: p.name,
        deskripsi: p.description,
        harga: p.price,
        fitur: p.features,
        eksemplarCetak: p.exemplarCopies,
        royaltiCetak: settings.defaultRoyaltyCetak,
        royaltiDigital: settings.defaultRoyaltyDigital,
        includedAddons: p.includedAddOns,
        populer: p.popular === true,
        urutan: i,
        createdAt: now,
        updatedAt: now,
      })),
    );
    return { ok: true, message: "Paket tersimpan." };
  });

export const syncAddOns = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.array(z.unknown()).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const rows = data as PublishingAddOn[];
    const now = Date.now();
    await db.delete(addonTable);
    await db.insert(addonTable).values(
      rows.map((a) => ({
        kode: a.id,
        nama: a.name,
        deskripsi: a.detail,
        harga: a.price,
        aktif: true,
        createdAt: now,
        updatedAt: now,
      })),
    );
    return { ok: true, message: "Add-on tersimpan." };
  });

export const syncBankAccounts = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.array(z.unknown()).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; message: string }> => {
    await requireAdmin();
    const db = await getDb();
    const rows = data as BankAccount[];
    const now = Date.now();
    await db.delete(rekeningBank);
    await db.insert(rekeningBank).values(
      rows.map((b) => ({
        kode: b.id,
        bankNama: b.bank,
        noRekening: b.number,
        atasNama: b.holder,
        aktif: b.active,
        createdAt: now,
        updatedAt: now,
      })),
    );
    return { ok: true, message: "Rekening bank tersimpan." };
  });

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
      const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
      const key = `covers/${buku.slug}-${now}-${i + 1}.${ext}`;
      await r2.put(key, await file.arrayBuffer(), { httpMetadata: { contentType } });
      urls.push(`/covers-r2/${buku.slug}-${now}-${i + 1}.${ext}`);
    }

    const gallery = [...buku.coverGallery, ...urls];
    const coverPath = buku.coverPath.startsWith("/covers-r2/") ? buku.coverPath : urls[0] ?? buku.coverPath;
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
    const utama = data.gallery.includes(data.utama) ? data.utama : (data.gallery[0] ?? buku.coverPath);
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
