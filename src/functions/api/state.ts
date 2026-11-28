// Modul RPC state bundles — SATU-SATUNYA file state yang diimpor client.
// Aturan plugin: file ini hanya boleh mengekspor createServerFn + type.

import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import type { AdminOrder, IsbnRecord, PayoutRecord, RefundRecord, VerificationItem } from "@/lib/admin-data";
import type { AppNotification } from "@/lib/domain/enums";
import type { AuthorProfile, AuthorProject, RoyaltyLedgerEntry } from "@/lib/author-data";
import type { BankAccount, Book, DigitalLicense, PublishingAddOn, PublishingPackage } from "@/lib/publishing-data";
import type { SessionUser } from "../../server/auth";
import { getCurrentUser } from "../../server/auth";
import { getDb } from "../../server/db";
import { authorProfiles } from "../../server/schema";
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
import { loadAllFrom } from "../../server/api/load";

export type PublicCatalog = {
  books: Book[];
  packages: PublishingPackage[];
  addOns: PublishingAddOn[];
  bankAccounts: BankAccount[];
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

export const getCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<PublicCatalog> => {
  const db = await getDb();
  const rows = await loadAllFrom(db);
  const settings = await getSettings(db);
  const formatsByBuku = new Map<string, typeof rows.formatRows>();
  for (const f of rows.formatRows) {
    const list = formatsByBuku.get(f.bukuTokoId) ?? [];
    list.push(f);
    formatsByBuku.set(f.bukuTokoId, list);
  }
  const books = rows.bukuRows
    .filter((b) => b.status === "terbit" || b.status === "pra_terbit")
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((b) => composeBook(b, formatsByBuku.get(b.id) ?? []));
  return {
    books,
    packages: settings.packages,
    addOns: settings.addOns,
    bankAccounts: settings.bankAccounts.filter((b) => b.active),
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
});

export type ReaderState = {
  user: SessionUser;
  orders: AdminOrder[];
  licenses: DigitalLicense[];
  notifications: AppNotification[];
};

export const getReaderState = createServerFn({ method: "GET" }).handler(async (): Promise<ReaderState | { user: null }> => {
  const user = await getCurrentUser();
  if (!user) return { user: null };
  const rows = await loadAll();
  return {
    user,
    orders: composeOrdersFrom(rows, ({ buyer }) => buyer.id === user.id),
    licenses: composeLicensesFrom(rows, (_l, owner) => owner.id === user.id),
    notifications: composeNotificationsFrom(rows, user.id),
  };
});

// ---------- bundle penulis ----------

export type AuthorState = {
  user: SessionUser;
  projects: AuthorProject[];
  ledger: RoyaltyLedgerEntry[];
  payouts: PayoutRecord[];
  profile: AuthorProfile;
  notifications: AppNotification[];
};

export const getAuthorState = createServerFn({ method: "GET" }).handler(async (): Promise<AuthorState | { user: null }> => {
  const user = await getCurrentUser();
  if (!user) return { user: null };
  const rows = await loadAll();
  return {
    user,
    projects: composeProjectsFrom(rows, ({ writer }) => writer.id === user.id),
    ledger: composeLedgerFrom(rows, (_l, writer) => writer === user.nama),
    payouts: composePayoutsFrom(rows, (_p, writer) => writer === user.nama),
    profile: composeAuthorProfile(
      rows.userRows.find((u) => u.id === user.id)!,
      rows.profileRows.find((p) => p.userId === user.id) ?? null,
    ),
    notifications: composeNotificationsFrom(rows, user.id),
  };
});

// ---------- bundle admin ----------

export type AdminState = {
  user: SessionUser;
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

export const getAdminState = createServerFn({ method: "GET" }).handler(async (): Promise<AdminState | { user: null }> => {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) return { user: null };
  const rows = await loadAll();
  const settings = await getSettings(await getDb());
  return {
    user,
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
});
