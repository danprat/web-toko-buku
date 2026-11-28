// Pengaturan platform: skalar di tabel pengaturan (key/jsonb), sedangkan
// paket/add-on/rekening adalah tabel penuh. getSettings() menyusun keduanya
// ke bentuk PlatformSettings lama supaya UI tidak perlu berubah bentuk.

import { asc } from "drizzle-orm";
import { addon, paket, pengaturan, rekeningBank } from "./schema";
import type { Db } from "./db";
import type {
  BankAccount,
  PublishingAddOn,
  PublishingPackage,
  QrisConfig,
} from "@/lib/publishing-data";

export const QRIS_REKENING_KODE = "qris-platform";

export type AppSettings = {
  defaultRoyaltyCetak: number;
  defaultRoyaltyDigital: number;
  minPayout: number;
  taxRate: number;
  invoiceExpiryDays: number;
  orderExpiryHours: number;
  couriers: Record<string, boolean>;
  leadTimeCetak: string;
  maxDownloadDigital: number;
  brandName: string;
  supportContact: string;
  legalText: string;
  faqText: string;
  qris: QrisConfig | null;
};

export const SETTINGS_DEFAULTS: AppSettings = {
  defaultRoyaltyCetak: 10,
  defaultRoyaltyDigital: 40,
  minPayout: 100000,
  taxRate: 0,
  invoiceExpiryDays: 3,
  orderExpiryHours: 48,
  couriers: { JNE: true, SiCepat: true, "J&T": true, AnterAja: false },
  leadTimeCetak: "3–5 hari kerja",
  maxDownloadDigital: 3,
  brandName: "Ruang Naskah",
  supportContact: "halo@ruangnaskah.id",
  legalText:
    "Hak cipta naskah tetap milik penulis. Buku cetak diproduksi dengan sistem print-on-demand — dicetak setelah pesanan terverifikasi. Lisensi digital ber-watermark tidak dapat dipindahkan antar-akun.",
  faqText:
    "Apakah naskah saya tetap milik saya? — Ya. Berapa lama produksi? — Editing 14 hari, layout & cover 10 hari, proof 5 hari (SLA, bukan janji). Bagaimana royalti dihitung? — % dari harga jual per format, payout bulanan.",
  qris: null,
};

export type PlatformSettingsComposed = AppSettings & {
  packages: PublishingPackage[];
  addOns: PublishingAddOn[];
  bankAccounts: BankAccount[];
};

export async function getSettings(db: Db): Promise<PlatformSettingsComposed> {
  const [scalarRows, paketRows, addonRows, bankRows] = await Promise.all([
    db.select().from(pengaturan),
    db.select().from(paket).orderBy(asc(paket.urutan), asc(paket.createdAt)),
    db.select().from(addon).orderBy(asc(addon.createdAt)),
    db.select().from(rekeningBank).orderBy(asc(rekeningBank.createdAt)),
  ]);

  const scalars: AppSettings = { ...SETTINGS_DEFAULTS };
  for (const row of scalarRows) {
    if (row.key in scalars && row.value !== null && row.value !== undefined) {
      (scalars as unknown as Record<string, unknown>)[row.key] = row.value;
    }
  }

  return {
    ...scalars,
    packages: paketRows.map((p) => ({
      code: p.kode,
      name: p.nama,
      price: p.harga,
      description: p.deskripsi,
      features: p.fitur,
      exemplarCopies: p.eksemplarCetak,
      includedAddOns: p.includedAddons,
      royaltyCetak: p.royaltiCetak,
      royaltyDigital: p.royaltiDigital,
      active: p.aktif,
      ...(p.populer ? { popular: true } : {}),
    })),
    addOns: addonRows.map((a) => ({
      id: a.kode,
      name: a.nama,
      price: a.harga,
      detail: a.deskripsi,
      active: a.aktif,
    })),
    bankAccounts: bankRows
      .filter((b) => b.kode !== QRIS_REKENING_KODE)
      .map((b) => ({
        id: b.kode,
        bank: b.bankNama,
        number: b.noRekening,
        holder: b.atasNama,
        active: b.aktif,
      })),
  };
}

const SETTING_KEYS = new Set(Object.keys(SETTINGS_DEFAULTS));

export async function updateSettings(db: Db, patch: Record<string, unknown>): Promise<void> {
  const entries = Object.entries(patch).filter(
    ([key, value]) => SETTING_KEYS.has(key) && value !== undefined,
  );
  for (const [key, value] of entries) {
    await db
      .insert(pengaturan)
      .values({ key, value: value as never })
      .onConflictDoUpdate({
        target: pengaturan.key,
        set: { value: value as never, updatedAt: Date.now() },
      });
  }
}
