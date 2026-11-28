// Modul RPC state bundles — SATU-SATUNYA file state yang diimpor client.
// Aturan plugin: file ini hanya boleh mengekspor createServerFn + type.

import { createServerFn } from "@tanstack/react-start";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type {
  AdminOrder,
  IsbnRecord,
  PayoutRecord,
  RefundRecord,
  VerificationItem,
} from "@/lib/admin-data";
import type { AppNotification } from "@/lib/domain/enums";
import type { AuthorProfile, AuthorProject, RoyaltyLedgerEntry } from "@/lib/author-data";
import type {
  BankAccount,
  Book,
  DigitalLicense,
  PublishingAddOn,
  PublishingPackage,
  QrisConfig,
} from "@/lib/publishing-data";
import type { SessionUser } from "../../server/auth";
import { getCurrentUser } from "../../server/auth";
import { getDb } from "../../server/db";
import { bukuToko, formatBuku, pesanan, pesananItem, proyekBuku } from "../../server/schema";
import { getSettings, type PlatformSettingsComposed } from "../../server/settings";
import { composeAuthorProfile, composeBook } from "../../server/views";
import {
  composeIsbnFrom,
  composeLedgerFrom,
  composeLicensesFrom,
  composeNotificationsFrom,
  composeOrdersFrom,
  composePayoutsFrom,
  composeProjectsFrom,
  composeRefundsFrom,
  composeVerificationsFrom,
  loadAll,
} from "../../server/api/internal";

export type PublicCatalog = {
  books: Book[];
  salesCountBySlug: Record<string, number>;
  packages: PublishingPackage[];
  addOns: PublishingAddOn[];
  bankAccounts: BankAccount[];
  qris: QrisConfig | null;
  couriers: Record<string, boolean>;
  leadTimeCetak: string;
  brandName: string;
  supportContact: string;
  legalText: string;
  faqText: string;
  defaultRoyaltyCetak: number;
  defaultRoyaltyDigital: number;
  minPayout: number;
  taxRate: number;
  invoiceExpiryDays: number;
  orderExpiryHours: number;
  maxDownloadDigital: number;
};

export const getCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicCatalog> => {
    const db = await getDb();
    const [bukuRows, formatRows, proyekRows, paidOrderRows, paidItemRows, settings] =
      await Promise.all([
        db
          .select()
          .from(bukuToko)
          .where(inArray(bukuToko.status, ["terbit", "pra_terbit"])),
        db.select().from(formatBuku),
        db.select({ id: proyekBuku.id, kode: proyekBuku.kode }).from(proyekBuku),
        db
          .select({ id: pesanan.id, jenis: pesanan.jenis, status: pesanan.status })
          .from(pesanan)
          .where(eq(pesanan.jenis, "toko")),
        db
          .select({
            pesananId: pesananItem.pesananId,
            slugSnapshot: pesananItem.slugSnapshot,
            qty: pesananItem.qty,
            refunded: pesananItem.refunded,
          })
          .from(pesananItem),
        getSettings(db),
      ]);

    const proyekKodeById = new Map(proyekRows.map((p) => [p.id, p.kode]));
    const formatsByBuku = new Map<string, typeof formatRows>();
    for (const f of formatRows) {
      const list = formatsByBuku.get(f.bukuTokoId) ?? [];
      list.push(f);
      formatsByBuku.set(f.bukuTokoId, list);
    }
    const books = bukuRows
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((b) =>
        composeBook(b, formatsByBuku.get(b.id) ?? [], {
          proyekKode: b.proyekId ? (proyekKodeById.get(b.proyekId) ?? null) : null,
        }),
      );

    const validOrderIds = new Set(
      paidOrderRows
        .filter(
          (o) =>
            !["menunggu_pembayaran", "menunggu_verifikasi", "dibatalkan", "direfund"].includes(
              o.status,
            ),
        )
        .map((o) => o.id),
    );
    const salesCountBySlug: Record<string, number> = {};
    for (const item of paidItemRows) {
      if (!item.refunded && validOrderIds.has(item.pesananId)) {
        salesCountBySlug[item.slugSnapshot] = (salesCountBySlug[item.slugSnapshot] ?? 0) + item.qty;
      }
    }

    return {
      books,
      salesCountBySlug,
      packages: settings.packages.filter((p) => p.active !== false),
      addOns: settings.addOns.filter((a) => a.active !== false),
      bankAccounts: settings.bankAccounts.filter((b) => b.active),
      qris: settings.qris && settings.qris.active && settings.qris.imageUrl ? settings.qris : null,
      couriers: settings.couriers,
      leadTimeCetak: settings.leadTimeCetak,
      brandName: settings.brandName,
      supportContact: settings.supportContact,
      legalText: settings.legalText,
      faqText: settings.faqText,
      defaultRoyaltyCetak: settings.defaultRoyaltyCetak,
      defaultRoyaltyDigital: settings.defaultRoyaltyDigital,
      minPayout: settings.minPayout,
      taxRate: settings.taxRate,
      invoiceExpiryDays: settings.invoiceExpiryDays,
      orderExpiryHours: settings.orderExpiryHours,
      maxDownloadDigital: settings.maxDownloadDigital,
    };
  },
);

export const getPublicBookBySlug = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ slug: z.string() }).parse(input))
  .handler(async ({ data }): Promise<Book | null> => {
    const db = await getDb();
    const [buku] = await db
      .select()
      .from(bukuToko)
      .where(and(eq(bukuToko.slug, data.slug), inArray(bukuToko.status, ["terbit", "pra_terbit"])))
      .limit(1);
    if (!buku) return null;
    const formats = await db.select().from(formatBuku).where(eq(formatBuku.bukuTokoId, buku.id));
    let proyekKode: string | null = null;
    if (buku.proyekId) {
      const [proyekRow] = await db
        .select({ kode: proyekBuku.kode })
        .from(proyekBuku)
        .where(eq(proyekBuku.id, buku.proyekId))
        .limit(1);
      proyekKode = proyekRow?.kode ?? null;
    }
    return composeBook(buku, formats, { proyekKode });
  });

export type ReaderState = {
  user: SessionUser;
  orders: AdminOrder[];
  licenses: DigitalLicense[];
  notifications: AppNotification[];
};

export const getReaderState = createServerFn({ method: "GET" }).handler(
  async (): Promise<ReaderState | { user: null }> => {
    const user = await getCurrentUser();
    if (!user) return { user: null };
    const rows = await loadAll();
    return {
      user,
      orders: composeOrdersFrom(rows, ({ buyer }) => buyer.id === user.id),
      licenses: composeLicensesFrom(rows, (_l, owner) => owner.id === user.id),
      notifications: composeNotificationsFrom(rows, user.id),
    };
  },
);

// ---------- bundle penulis ----------

export type AuthorState = {
  user: SessionUser;
  projects: AuthorProject[];
  ledger: RoyaltyLedgerEntry[];
  payouts: PayoutRecord[];
  profile: AuthorProfile;
  notifications: AppNotification[];
};

export const getAuthorState = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthorState | { user: null }> => {
    const user = await getCurrentUser();
    if (!user) return { user: null };
    const rows = await loadAll();
    return {
      user,
      projects: composeProjectsFrom(rows, ({ writer }) => writer.id === user.id),
      ledger: composeLedgerFrom(rows, (l) => l.userId === user.id),
      payouts: composePayoutsFrom(rows, (p) => p.userId === user.id),
      profile: composeAuthorProfile(
        rows.userRows.find((u) => u.id === user.id)!,
        rows.profileRows.find((p) => p.userId === user.id) ?? null,
      ),
      notifications: composeNotificationsFrom(rows, user.id),
    };
  },
);

// ---------- bundle admin ----------

export type AdminState = {
  user: SessionUser;
  books: Book[];
  orders: AdminOrder[];
  verifications: VerificationItem[];
  projects: AuthorProject[];
  licenses: DigitalLicense[];
  isbnRecords: IsbnRecord[];
  ledger: RoyaltyLedgerEntry[];
  payouts: PayoutRecord[];
  refunds: RefundRecord[];
  authorProfiles: AuthorProfile[];
  notifications: AppNotification[];
  settings: PlatformSettingsComposed;
};

export const getAdminState = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminState | { user: null }> => {
    const user = await getCurrentUser();
    if (!user || !user.isAdmin) return { user: null };
    const rows = await loadAll();
    const settings = await getSettings(await getDb());
    const proyekKodeById = new Map(rows.proyekRows.map((p) => [p.id, p.kode]));
    const formatsByBuku = new Map<string, typeof rows.formatRows>();
    for (const f of rows.formatRows) {
      const list = formatsByBuku.get(f.bukuTokoId) ?? [];
      list.push(f);
      formatsByBuku.set(f.bukuTokoId, list);
    }
    const books = [...rows.bukuRows]
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((b) =>
        composeBook(b, formatsByBuku.get(b.id) ?? [], {
          proyekKode: b.proyekId ? (proyekKodeById.get(b.proyekId) ?? null) : null,
          includeMasterKeys: true,
        }),
      );
    return {
      user,
      books,
      orders: composeOrdersFrom(rows),
      verifications: composeVerificationsFrom(rows),
      projects: composeProjectsFrom(rows),
      licenses: composeLicensesFrom(rows),
      isbnRecords: composeIsbnFrom(rows),
      ledger: composeLedgerFrom(rows),
      payouts: composePayoutsFrom(rows),
      refunds: composeRefundsFrom(rows),
      authorProfiles: rows.userRows
        .filter((u) => u.isAuthor || u.role === "penulis")
        .map((u) =>
          composeAuthorProfile(u, rows.profileRows.find((p) => p.userId === u.id) ?? null),
        ),
      notifications: composeNotificationsFrom(rows, user.id),
      settings,
    };
  },
);
