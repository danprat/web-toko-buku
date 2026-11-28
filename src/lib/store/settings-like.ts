// Barrel tipe view untuk store klien — tanpa import dari src/server (aman untuk bundle client).

export type {
  BankAccount,
  Book,
  BookFormat,
  BookFormatName,
  BookStatus,
  DigitalLicense,
  PublishingAddOn,
  PublishingPackage,
  QrisConfig,
  ShippingRate,
} from "@/lib/publishing-data";

import type {
  BankAccount,
  PublishingAddOn,
  PublishingPackage,
  QrisConfig,
} from "@/lib/publishing-data";

export type SessionUserLike = {
  id: string;
  nama: string;
  email: string;
  phone: string | null;
  role: "pembaca" | "penulis" | "admin";
  isAuthor: boolean;
  isAdmin: boolean;
};

export type PlatformSettingsLike = {
  packages: PublishingPackage[];
  addOns: PublishingAddOn[];
  bankAccounts: BankAccount[];
  qris: QrisConfig | null;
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
};
