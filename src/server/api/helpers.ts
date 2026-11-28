// Helper bersama untuk modul API: notifikasi, audit, resolve rekening, guard transisi.

import { and, eq, inArray } from "drizzle-orm";
import { catatAudit } from "../audit";
import { getDb, type Db } from "../db";
import {
  invoice as invoiceTable,
  notifikasi,
  pembayaran as pembayaranTable,
  pesanan as pesananTable,
  proyekBuku,
  rekeningBank,
  users,
} from "../schema";
import { ORDER_TRANSITIONS } from "@/lib/domain/state-machine";
import type { OrderStatus, ProjectStatus } from "@/lib/domain/enums";

export async function notifyUser(
  db: Db,
  userId: string,
  input: { tipe?: string; judul: string; isi?: string; link?: string },
): Promise<void> {
  await db.insert(notifikasi).values({
    userId,
    tipe: input.tipe ?? "info",
    judul: input.judul,
    isi: input.isi ?? "",
    link: input.link ?? "/",
  });
}

export async function notifyAdmins(
  db: Db,
  input: { tipe?: string; judul: string; isi?: string; link?: string },
): Promise<void> {
  const admins = await db.select({ id: users.id }).from(users).where(eq(users.isAdmin, true));
  if (admins.length === 0) return;
  await db.insert(notifikasi).values(
    admins.map((a) => ({
      userId: a.id,
      tipe: input.tipe ?? "info",
      judul: input.judul,
      isi: input.isi ?? "",
      link: input.link ?? "/admin",
    })),
  );
}

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return (ORDER_TRANSITIONS[from] ?? []).includes(to);
}

export async function audit(
  db: Db,
  input: { userId?: string | null; aksi: string; entitas: string; entitasId?: string | null; payload?: Record<string, unknown> },
): Promise<void> {
  await catatAudit(db, input);
}

export async function rekeningLabelById(db: Db, id: string): Promise<string | null> {
  const [row] = await db.select().from(rekeningBank).where(eq(rekeningBank.id, id)).limit(1);
  return row ? `${row.bankNama} ${row.noRekening}` : null;
}

/** Cocokkan label "BCA 3820 1188 42" (dipilih di UI) ke rekening aktif; fallback rekening aktif pertama. */
export async function resolveRekeningByLabel(
  db: Db,
  label: string,
): Promise<{ id: string; label: string } | null> {
  const rows = await db.select().from(rekeningBank).where(eq(rekeningBank.aktif, true));
  const match = rows.find((r) => `${r.bankNama} ${r.noRekening}` === label);
  const target = match ?? rows[0];
  if (!target) return null;
  return { id: target.id, label: `${target.bankNama} ${target.noRekening}` };
}

export async function getOrderByKode(db: Db, kode: string) {
  const [row] = await db
    .select()
    .from(pesananTable)
    .where(eq(pesananTable.kode, kode.toUpperCase()))
    .limit(1);
  return row ?? null;
}

export async function getInvoiceByPesanan(db: Db, pesananId: string) {
  const [row] = await db
    .select()
    .from(invoiceTable)
    .where(and(eq(invoiceTable.pesananId, pesananId), eq(invoiceTable.tipe, "order")))
    .limit(1);
  return row ?? null;
}

export async function getInvoiceByKode(db: Db, kode: string) {
  const [row] = await db.select().from(invoiceTable).where(eq(invoiceTable.kode, kode)).limit(1);
  return row ?? null;
}

export async function countDitolak(db: Db, invoiceId: string): Promise<number> {
  const rows = await db
    .select({ id: pembayaranTable.id })
    .from(pembayaranTable)
    .where(and(eq(pembayaranTable.invoiceId, invoiceId), eq(pembayaranTable.status, "ditolak")));
  return rows.length;
}

export async function getProyekById(db: Db, id: string) {
  const [row] = await db.select().from(proyekBuku).where(eq(proyekBuku.id, id)).limit(1);
  return row ?? null;
}

export async function getProyekByKode(db: Db, kodeLower: string) {
  const [row] = await db
    .select()
    .from(proyekBuku)
    .where(eq(proyekBuku.kode, kodeLower.toUpperCase()))
    .limit(1);
  return row ?? null;
}

/** Guard optimis: UPDATE ... WHERE status = expected. Return false bila status sudah berubah. */
export async function claimOrderStatus(
  db: Db,
  kode: string,
  expected: OrderStatus,
  next: OrderStatus,
): Promise<boolean> {
  const result = await db
    .update(pesananTable)
    .set({ status: next, updatedAt: Date.now() })
    .where(and(eq(pesananTable.kode, kode), eq(pesananTable.status, expected)))
    .returning({ id: pesananTable.id });
  return result.length > 0;
}

export async function claimProyekStatus(
  db: Db,
  id: string,
  expected: ProjectStatus | ProjectStatus[],
  next: ProjectStatus,
): Promise<boolean> {
  const expectedList = Array.isArray(expected) ? expected : [expected];
  const result = await db
    .update(proyekBuku)
    .set({ status: next, updatedAt: Date.now() })
    .where(expectedList.length === 1
      ? and(eq(proyekBuku.id, id), eq(proyekBuku.status, expectedList[0]!))
      : and(eq(proyekBuku.id, id), inArray(proyekBuku.status, expectedList)))
    .returning({ id: proyekBuku.id });
  return result.length > 0;
}

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

export async function resolveBookAuthorUserId(
  db: Db,
  buku: { proyekId: string | null; penulis: string },
): Promise<string | null> {
  if (buku.proyekId) {
    const [proyek] = await db
      .select({ userId: proyekBuku.userId })
      .from(proyekBuku)
      .where(eq(proyekBuku.id, buku.proyekId))
      .limit(1);
    if (proyek?.userId) return proyek.userId;
  }

  const trimmed = buku.penulis.trim();
  if (!trimmed) return null;

  const [exactUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.nama, trimmed))
    .limit(1);
  if (exactUser) return exactUser.id;

  const parts = trimmed
    .split(/\s*(?:,|&|\bdan\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 1) {
    const candidates = await db
      .select({ id: users.id, nama: users.nama, isAuthor: users.isAuthor, role: users.role })
      .from(users)
      .where(inArray(users.nama, parts));
    for (const part of parts) {
      const matched = candidates.filter((u) => u.nama === part);
      const preferred =
        matched.find((u) => u.isAuthor || u.role === "penulis") ?? matched[0];
      if (preferred) return preferred.id;
    }
  }

  return null;
}
