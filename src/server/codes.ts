// Generator kode unik atomik via tabel `counters` (INSERT .. ON CONFLICT DO UPDATE .. RETURNING).
// Menggantikan skema lama berbasis array.length yang rawan tabrakan di bawah konkurensi.
//
// Format (mengikuti docs/06 dan kebiasaan UI):
//   pesanan        ORD-<YYYYMMDD>-<seq harian>
//   invoice order  INV-<kode pesanan>            (deterministik, tanpa counter)
//   invoice jasa   INV-JASA-<YYYYMM>-<seq bulanan>
//   proyek         PRJ-<YYYY>-<seq tahunan>
//   refund         REF-<YYYY>-<seq tahunan>
//   payout         PAY-<YYYYMM>-<SLUG nama penulis>
//   eksemplar      EX-<YYYYMMDD>-<seq harian>
//   lisensi        LIC-<seq global>

import { sql } from "drizzle-orm";
import { counters } from "./schema";
import type { Db } from "./db";

export async function nextSeq(db: Db, key: string): Promise<number> {
  const [row] = await db
    .insert(counters)
    .values({ key, value: 1 })
    .onConflictDoUpdate({ target: counters.key, set: { value: sql`${counters.value} + 1` } })
    .returning({ value: counters.value });
  if (!row) throw new Error(`Gagal mengambil nomor urut untuk ${key}`);
  return row.value;
}

const pad = (n: number, width = 3) => String(n).padStart(width, "0");

export function tanggalKode(d = new Date()): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1, 2)}${pad(d.getDate(), 2)}`;
}

export function periodeKode(d = new Date()): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1, 2)}`;
}

export async function kodePesanan(db: Db, d = new Date()): Promise<string> {
  const seq = await nextSeq(db, `ord:${tanggalKode(d)}`);
  return `ORD-${tanggalKode(d)}-${pad(seq)}`;
}

export async function kodeInvoiceJasa(db: Db, d = new Date()): Promise<string> {
  const seq = await nextSeq(db, `inv-jasa:${periodeKode(d)}`);
  return `INV-JASA-${periodeKode(d)}-${pad(seq)}`;
}

export async function kodeProyek(db: Db, d = new Date()): Promise<string> {
  const seq = await nextSeq(db, `prj:${d.getFullYear()}`);
  return `PRJ-${d.getFullYear()}-${pad(seq)}`;
}

export async function kodeRefund(db: Db, d = new Date()): Promise<string> {
  const seq = await nextSeq(db, `ref:${d.getFullYear()}`);
  return `REF-${d.getFullYear()}-${pad(seq)}`;
}

export async function kodePayout(db: Db, periode: string, nama: string): Promise<string> {
  const slug =
    nama
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toUpperCase() || "PENULIS";
  const base = `PAY-${periode.replace("-", "")}-${slug}`;
  const seq = await nextSeq(db, `pay:${periode}:${slug}`);
  return seq > 1 ? `${base}-${seq}` : base;
}

export async function kodeEksemplar(db: Db, d = new Date()): Promise<string> {
  const seq = await nextSeq(db, `ex:${tanggalKode(d)}`);
  return `EX-${tanggalKode(d)}-${pad(seq)}`;
}

export async function kodeLisensi(db: Db): Promise<string> {
  const seq = await nextSeq(db, "lic:global");
  return `LIC-${pad(seq)}`;
}

export async function kodePengirimanUlang(
  db: Db,
  orderKode: string,
  urutan: number,
): Promise<string> {
  return `REP-${orderKode.slice(-3)}-${pad(urutan)}`;
}
