// Muat semua baris tabel sekali per request (skala demo: join di JS lebih sederhana
// dan cukup cepat) untuk komposisi view di state bundles.

import { getDb, type Db } from "../db";
import {
  addon,
  authorProfiles,
  bukuToko,
  formatBuku,
  invoice,
  isbnPengajuan,
  komplain,
  lisensiDigital,
  notifikasi,
  paket,
  pembayaran,
  pesanan,
  pesananItem,
  pengirimanUlang,
  payoutRoyalti,
  proyekAddon,
  proyekBuku,
  proyekRiwayat,
  refund,
  refundItem,
  rekeningBank,
  revisi,
  royaltiLedger,
  tahapProduksi,
  users,
} from "../schema";

export type AllRows = {
  userRows: (typeof users.$inferSelect)[];
  profileRows: (typeof authorProfiles.$inferSelect)[];
  bukuRows: (typeof bukuToko.$inferSelect)[];
  formatRows: (typeof formatBuku.$inferSelect)[];
  pesananRows: (typeof pesanan.$inferSelect)[];
  itemRows: (typeof pesananItem.$inferSelect)[];
  lisensiRows: (typeof lisensiDigital.$inferSelect)[];
  invoiceRows: (typeof invoice.$inferSelect)[];
  pembayaranRows: (typeof pembayaran.$inferSelect)[];
  rekeningRows: (typeof rekeningBank.$inferSelect)[];
  refundRows: (typeof refund.$inferSelect)[];
  refundItemRows: (typeof refundItem.$inferSelect)[];
  pengirimanRows: (typeof pengirimanUlang.$inferSelect)[];
  komplainRows: (typeof komplain.$inferSelect)[];
  proyekRows: (typeof proyekBuku.$inferSelect)[];
  tahapRows: (typeof tahapProduksi.$inferSelect)[];
  revisiRows: (typeof revisi.$inferSelect)[];
  riwayatRows: (typeof proyekRiwayat.$inferSelect)[];
  paketRows: (typeof paket.$inferSelect)[];
  addonRows: (typeof addon.$inferSelect)[];
  proyekAddonRows: (typeof proyekAddon.$inferSelect)[];
  isbnRows: (typeof isbnPengajuan.$inferSelect)[];
  ledgerRows: (typeof royaltiLedger.$inferSelect)[];
  payoutRows: (typeof payoutRoyalti.$inferSelect)[];
  notifRows: (typeof notifikasi.$inferSelect)[];
};

export async function loadAll(): Promise<AllRows> {
  const db = await getDb();
  return loadAllFrom(db);
}

export async function loadAllFrom(db: Db): Promise<AllRows> {
  const [
    userRows,
    profileRows,
    bukuRows,
    formatRows,
    pesananRows,
    itemRows,
    lisensiRows,
    invoiceRows,
    pembayaranRows,
    rekeningRows,
    refundRows,
    refundItemRows,
    pengirimanRows,
    komplainRows,
    proyekRows,
    tahapRows,
    revisiRows,
    riwayatRows,
    paketRows,
    addonRows,
    proyekAddonRows,
    isbnRows,
    ledgerRows,
    payoutRows,
    notifRows,
  ] = await Promise.all([
    db.select().from(users),
    db.select().from(authorProfiles),
    db.select().from(bukuToko),
    db.select().from(formatBuku),
    db.select().from(pesanan),
    db.select().from(pesananItem),
    db.select().from(lisensiDigital),
    db.select().from(invoice),
    db.select().from(pembayaran),
    db.select().from(rekeningBank),
    db.select().from(refund),
    db.select().from(refundItem),
    db.select().from(pengirimanUlang),
    db.select().from(komplain),
    db.select().from(proyekBuku),
    db.select().from(tahapProduksi),
    db.select().from(revisi),
    db.select().from(proyekRiwayat),
    db.select().from(paket),
    db.select().from(addon),
    db.select().from(proyekAddon),
    db.select().from(isbnPengajuan),
    db.select().from(royaltiLedger),
    db.select().from(payoutRoyalti),
    db.select().from(notifikasi),
  ]);

  return {
    userRows,
    profileRows,
    bukuRows,
    formatRows,
    pesananRows,
    itemRows,
    lisensiRows,
    invoiceRows,
    pembayaranRows,
    rekeningRows,
    refundRows,
    refundItemRows,
    pengirimanRows,
    komplainRows,
    proyekRows,
    tahapRows,
    revisiRows,
    riwayatRows,
    paketRows,
    addonRows,
    proyekAddonRows,
    isbnRows,
    ledgerRows,
    payoutRows,
    notifRows,
  };
}
