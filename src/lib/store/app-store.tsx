import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  adminOrders as seedOrders,
  initialPayouts,
  initialRefundRecords,
  isbnQueue as seedIsbnQueue,
  verificationQueue as seedVerifications,
  type AdminOrder,
  type IsbnRecord,
  type OrderStatus,
  type PayoutRecord,
  type RefundRecord,
  type VerificationItem,
} from "@/lib/admin-data";
import {
  authorProjects as seedProjects,
  initialAuthorProfiles,
  initialRoyaltyLedger,
  type AuthorProfile,
  type AuthorProject,
  type CoverOption,
  type RoyaltyLedgerEntry,
  type RoyaltyLedgerType,
} from "@/lib/author-data";
import {
  bankAccounts as seedBankAccounts,
  books as seedBooks,
  initialDigitalLicenses,
  publishingAddOns as seedAddOns,
  publishingPackages as seedPackages,
  type BankAccount,
  type Book,
  type BookFormatName,
  type DigitalLicense,
  type PublishingAddOn,
  type PublishingPackage,
} from "@/lib/publishing-data";
import {
  buildProjectStages,
  calculatePayoutNet,
  calculateRoyaltyAmount,
  canTransitionOrder,
  canTransitionProject,
  checkPerpusnasReadiness,
  generateTrackingUrl,
  getLowestActivePrice,
  isEntryWithinPeriodCutoff,
  slugify,
} from "@/lib/domain/state-machine";

export type CartItem = {
  slug: string;
  format: BookFormatName;
  price: number;
  qty: number;
  physical: boolean;
};

export type AppNotification = {
  id: string;
  audience: "penulis" | "pembaca" | "admin";
  recipientName?: string;
  title: string;
  detail: string;
  to: string;
  unread: boolean;
  createdAt: string;
};

export type PlatformSettings = {
  packages: PublishingPackage[];
  addOns: PublishingAddOn[];
  bankAccounts: BankAccount[];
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

export type DemoPersona = {
  name: string;
  email: string;
  phone: string;
  isAuthor: boolean;
  isAdmin: boolean;
};

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    name: "Dewi Anggraini",
    email: "dewi.a@mail.com",
    phone: "0813-9922-1144",
    isAuthor: true,
    isAdmin: false,
  },
  {
    name: "Nadia Pramesti",
    email: "nadia.pramesti@mail.com",
    phone: "0812-3456-7890",
    isAuthor: true,
    isAdmin: false,
  },
  {
    name: "Admin Ruang Naskah",
    email: "admin@ruangnaskah.id",
    phone: "0811-0000-1111",
    isAuthor: true,
    isAdmin: true,
  },
];

export type AppState = {
  activeReaderName: string;
  activeAuthorName: string;
  cart: CartItem[];
  books: Book[];
  projects: AuthorProject[];
  orders: AdminOrder[];
  verifications: VerificationItem[];
  licenses: DigitalLicense[];
  isbnRecords: IsbnRecord[];
  royaltyLedger: RoyaltyLedgerEntry[];
  payouts: PayoutRecord[];
  refunds: RefundRecord[];
  authorProfiles: AuthorProfile[];
  notifications: AppNotification[];
  settings: PlatformSettings;
  todayIso: string;
};

const STORAGE_KEY = "ruang-naskah:app-state:v3";

function createInitialSettings(): PlatformSettings {
  return {
    packages: seedPackages.map((p) => ({
      ...p,
      features: [...p.features],
      includedAddOns: [...p.includedAddOns],
    })),
    addOns: seedAddOns.map((a) => ({ ...a })),
    bankAccounts: seedBankAccounts.map((b) => ({ ...b })),
    defaultRoyaltyCetak: 10,
    defaultRoyaltyDigital: 40,
    minPayout: 100000,
    taxRate: 0,
    invoiceExpiryDays: 3,
    orderExpiryHours: 48,
    couriers: {
      JNE: true,
      SiCepat: true,
      "J&T": true,
      AnterAja: false,
    },
    leadTimeCetak: "3–5 hari kerja",
    maxDownloadDigital: 3,
    brandName: "Ruang Naskah",
    supportContact: "halo@ruangnaskah.id",
    legalText:
      "Hak cipta naskah tetap milik penulis. Buku cetak diproduksi dengan sistem print-on-demand — dicetak setelah pesanan terverifikasi. Lisensi digital ber-watermark tidak dapat dipindahkan antar-akun.",
    faqText:
      "Apakah naskah saya tetap milik saya? — Ya. Berapa lama produksi? — Editing 14 hari, layout & cover 10 hari, proof 5 hari (SLA, bukan janji). Bagaimana royalti dihitung? — % dari harga jual per format, payout bulanan.",
  };
}

const initialNotifications: AppNotification[] = [
  {
    id: "notif-1",
    audience: "penulis",
    recipientName: "Nadia Pramesti",
    title: "Rumah Angin menunggu persetujuan Anda",
    detail: "Hasil editing round 2 siap ditinjau — tim produksi menunggu keputusan Anda.",
    to: "/penulis/proyek/prj-2026-014",
    unread: true,
    createdAt: "20 Nov 14:30",
  },
  {
    id: "notif-2",
    audience: "penulis",
    recipientName: "Nadia Pramesti",
    title: "ISBN Kota di Balik Hujan tercatat",
    detail: "ISBN cetak 978-623-8811-02-4 · digital 978-623-8811-03-1 — buku terbit 30 Okt.",
    to: "/penulis/proyek/prj-2026-006",
    unread: false,
    createdAt: "29 Okt 11:00",
  },
  {
    id: "notif-3",
    audience: "penulis",
    recipientName: "Nadia Pramesti",
    title: "Eksemplar cetak dalam perjalanan",
    detail: "5 eksemplar dikirim via JNE 8812003456.",
    to: "/penulis",
    unread: false,
    createdAt: "02 Nov 09:00",
  },
];

export function createInitialState(): AppState {
  return {
    activeReaderName: "Dewi Anggraini",
    activeAuthorName: "Nadia Pramesti",
    cart: [
      {
        slug: "kota-di-balik-hujan",
        format: "Cetak",
        price: 96000,
        qty: 1,
        physical: true,
      },
      {
        slug: "fiksi-fajar",
        format: "EPUB",
        price: 45000,
        qty: 1,
        physical: false,
      },
    ],
    books: seedBooks.map((b) => ({ ...b, formats: b.formats.map((f) => ({ ...f })) })),
    projects: seedProjects.map((p) => ({
      ...p,
      stages: buildProjectStages(p),
      thread: p.thread.map((m) => ({ ...m })),
      history: p.history.map((h) => ({ ...h })),
      files: p.files.map((f) => ({ ...f })),
      ...(p.kurasiChecklist ? { kurasiChecklist: p.kurasiChecklist.map((c) => ({ ...c })) } : {}),
    })),
    orders: seedOrders.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) })),
    verifications: seedVerifications.map((v) => ({ ...v, sender: { ...v.sender } })),
    licenses: initialDigitalLicenses.map((l) => ({ ...l })),
    isbnRecords: seedIsbnQueue.map((r) => ({ ...r, legal: { ...r.legal } })),
    royaltyLedger: initialRoyaltyLedger.map((r) => ({ ...r })),
    payouts: initialPayouts.map((p) => ({ ...p })),
    refunds: initialRefundRecords.map((r) => ({ ...r })),
    authorProfiles: initialAuthorProfiles.map((p) => ({
      ...p,
      shippingAddress: { ...p.shippingAddress },
    })),
    notifications: initialNotifications.map((n) => ({ ...n })),
    settings: createInitialSettings(),
    todayIso: "2026-11-22",
  };
}

export type ProofPayload = {
  fileName: string;
  senderName: string;
  senderBank: string;
  targetAccount: string;
  transferDate: string;
  senderNote: string;
  nominal: number;
};

type AppStoreContextValue = {
  state: AppState;
  resetDemoData: () => void;
  setActiveReaderName: (name: string) => void;
  setActiveAuthorName: (name: string) => void;

  // Cart
  addToCart: (slug: string, format: BookFormatName) => { ok: boolean; message: string };
  updateCartQty: (slug: string, format: BookFormatName, delta: number) => void;
  removeFromCart: (slug: string, format: BookFormatName) => void;
  clearCart: () => void;

  // Reader orders & library
  createOrder: (input: {
    address?: { full: string; kecamatan: string; kota: string; postal: string };
    recipientName?: string;
    recipientPhone?: string;
    courier?: string;
    shippingCost: number;
  }) => AdminOrder;
  extendOrderDeadline: (orderCode: string) => { ok: boolean; message: string };
  cancelOrder: (orderCode: string) => void;
  reorderFromOrder: (orderCode: string) => void;
  submitOrderPaymentProof: (orderCode: string, payload: ProofPayload) => void;
  confirmOrderReceived: (orderCode: string) => void;
  submitOrderComplaint: (orderCode: string, itemIds: string[], reason: string) => void;
  downloadLicense: (licenseId: string) => { ok: boolean; quotaLeft: number };
  requestQuotaReset: (licenseId: string) => void;

  // Author publishing
  createProjectSubmission: (input: {
    packageName: string;
    addOns: string[];
    title: string;
    penName: string;
    category: string;
    synopsis: string;
    targetReader: string;
    estimatedPages?: number | undefined;
    estimatedWords?: number | undefined;
    draftFileName: string;
    draftFileSize?: string | undefined;
    notes?: string | undefined;
  }) => AuthorProject;
  replaceProjectDraft: (projectId: string, fileName: string, fileSize: string) => void;
  cancelProject: (projectId: string) => void;
  submitProjectPaymentProof: (projectId: string, payload: ProofPayload) => void;
  submitScopeInvoiceProof: (projectId: string, invoiceCode: string, payload: ProofPayload) => void;
  approveProjectStage: (projectId: string, options?: { chosenCoverId?: string }) => void;
  requestProjectRevision: (
    projectId: string,
    text: string,
    file?: { name: string; size: string },
  ) => void;
  addThreadMessage: (
    projectId: string,
    role: "admin" | "penulis",
    text: string,
    file?: { name: string; size: string },
  ) => void;
  updateAuthorProfile: (profile: AuthorProfile) => void;
  markNotificationRead: (id: string) => void;

  // Admin verification
  verifyPayment: (verificationId: string) => void;
  rejectPayment: (verificationId: string, reason: string) => { voided: boolean; attempt: number };

  // Admin projects & ISBN
  toggleKurasiCheck: (projectId: string, index: number, done: boolean) => void;
  approveKurasi: (projectId: string) => void;
  rejectKurasiWithRefund: (projectId: string, reason: string) => void;
  uploadStageResult: (
    projectId: string,
    input: {
      fileName: string;
      size: string;
      adminNote: string;
      coverOptions?: CoverOption[] | undefined;
    },
  ) => void;
  createScopeChangeInvoice: (
    projectId: string,
    input: {
      targetStage: "editing" | "layout_cover" | "proof_cetak";
      description: string;
      amount: number;
    },
  ) => void;
  updateIsbnRecord: (projectCode: string, patch: Partial<IsbnRecord>) => void;
  ensurePrepublishListing: (projectId: string) => { ok: boolean; slug?: string; message: string };
  markIsbnSubmitted: (projectCode: string) => { ok: boolean; message: string };
  markIsbnIssuedAndReady: (projectCode: string) => { ok: boolean; message: string };

  // Admin store
  saveBook: (book: Book, isNew: boolean) => void;
  publishProjectToStore: (projectId: string, book: Book) => { ok: boolean; message: string };

  // Admin orders / POD
  toggleOrderItemPrinted: (orderCode: string, itemId: string, printed: boolean) => void;
  advanceOrderStatus: (orderCode: string) => void;
  createOrderShipment: (orderCode: string, courier: string) => { resi: string };
  markOrderCompleted: (orderCode: string) => void;
  createReplacementShipment: (orderCode: string, reason: string) => void;
  createOrderRefund: (
    orderCode: string,
    input: { reason: string; amount: number; itemIds: string[] },
  ) => void;
  resetLicenseQuota: (licenseId: string) => void;

  // Admin finance & settings
  generatePayoutsForPeriod: (periodYYYYMM: string) => { created: number; rolledOver: number };
  markPayoutPaid: (payoutId: string, proofFile: string) => void;
  markPayoutRolledOver: (payoutId: string, reason: string) => void;
  completeRefund: (refundCode: string, proofFile: string) => void;
  addManualLedgerAdjustment: (writer: string, amount: number, desc: string) => void;
  verifyAuthorBank: (writerName: string, verified: boolean) => void;
  updateSettings: (patch: Partial<PlatformSettings>) => void;
};

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

function nowTimeLabel() {
  const now = new Date();
  return `${now.getDate()} Nov ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        if (parsed && Array.isArray(parsed.books) && Array.isArray(parsed.orders)) {
          setState(parsed);
        }
      }
    } catch {
      // Abaikan storage korup, tetap pakai seed awal
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Abaikan quota storage
    }
  }, [state, hydrated]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // noop
    }
  }, []);

  const setActiveReaderName = useCallback((name: string) => {
    setState((prev) => ({ ...prev, activeReaderName: name }));
  }, []);

  const setActiveAuthorName = useCallback((name: string) => {
    setState((prev) => ({ ...prev, activeAuthorName: name }));
  }, []);

  const addToCart = useCallback(
    (slug: string, format: BookFormatName): { ok: boolean; message: string } => {
      const book = state.books.find((b) => b.slug === slug);
      if (!book) return { ok: false, message: "Buku tidak ditemukan." };
      if (book.status !== "terbit") {
        return {
          ok: false,
          message:
            book.status === "pra_terbit"
              ? "Buku masih dalam proses pengajuan ISBN (Perpusnas RI) dan belum tersedia untuk dibeli."
              : "Buku belum tersedia untuk dibeli.",
        };
      }
      const fmt = book.formats.find((f) => f.name === format && f.active);
      if (!fmt) return { ok: false, message: "Format buku tidak tersedia." };

      const physical = format === "Cetak";
      if (!physical) {
        const alreadyLicensed = state.licenses.some(
          (lic) =>
            lic.ownerName === state.activeReaderName &&
            lic.slug === slug &&
            lic.format === format &&
            lic.active,
        );
        if (alreadyLicensed) {
          return {
            ok: false,
            message: `Anda sudah memiliki lisensi aktif ${book.title} (${format}) di Library Digital.`,
          };
        }
        const alreadyInCart = state.cart.some((i) => i.slug === slug && i.format === format);
        if (alreadyInCart) {
          return {
            ok: false,
            message: `${book.title} (${format}) sudah ada di keranjang (lisensi digital 1× per akun).`,
          };
        }
      }

      const unitPrice =
        fmt.discountPrice && fmt.discountPrice > 0 && fmt.discountPrice < fmt.price
          ? fmt.discountPrice
          : fmt.price;

      setState((prev) => {
        const existing = prev.cart.find((item) => item.slug === slug && item.format === format);
        if (existing) {
          return {
            ...prev,
            cart: prev.cart.map((item) =>
              item.slug === slug && item.format === format
                ? { ...item, qty: Math.min(9, item.qty + 1), price: unitPrice }
                : item,
            ),
          };
        }
        return {
          ...prev,
          cart: [...prev.cart, { slug, format, price: unitPrice, qty: 1, physical }],
        };
      });

      return { ok: true, message: `${book.title} (${format}) ditambahkan ke keranjang.` };
    },
    [state.books, state.cart, state.licenses, state.activeReaderName],
  );

  const updateCartQty = useCallback((slug: string, format: BookFormatName, delta: number) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((item) =>
        item.slug === slug && item.format === format && item.physical
          ? { ...item, qty: Math.max(1, Math.min(9, item.qty + delta)) }
          : item,
      ),
    }));
  }, []);

  const removeFromCart = useCallback((slug: string, format: BookFormatName) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((item) => !(item.slug === slug && item.format === format)),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  const createOrder = useCallback(
    (input: {
      address?: { full: string; kecamatan: string; kota: string; postal: string };
      recipientName?: string;
      recipientPhone?: string;
      courier?: string;
      shippingCost: number;
    }): AdminOrder => {
      const seq = String(state.orders.length + 1).padStart(3, "0");
      const code = `ORD-20261122-${seq}`;
      const invoice = `INV-${code}`;
      const persona =
        DEMO_PERSONAS.find((p) => p.name === state.activeReaderName) ?? DEMO_PERSONAS[0]!;
      const items = state.cart.map((ci, idx) => {
        const book = state.books.find((b) => b.slug === ci.slug);
        return {
          id: `item-${seq}-${idx + 1}`,
          slug: ci.slug,
          title: book?.title ?? ci.slug,
          format: ci.format,
          jenis: (ci.physical ? "fisik" : "digital") as "fisik" | "digital",
          qty: ci.qty,
          price: ci.price,
          ...(!ci.physical ? { license: { status: "Menunggu pembayaran", quotaLeft: 0 } } : {}),
        };
      });
      const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
      const hasPhysical = items.some((i) => i.jenis === "fisik");
      const shipping = hasPhysical ? input.shippingCost : 0;
      const newOrder: AdminOrder = {
        code,
        date: state.todayIso,
        jenis: "pembaca",
        buyer: {
          name: input.recipientName || persona.name,
          email: persona.email,
          phone: input.recipientPhone || persona.phone,
        },
        ...(hasPhysical && input.address ? { address: input.address } : {}),
        items,
        subtotal,
        shipping,
        total: subtotal + shipping,
        status: "menunggu_pembayaran",
        ...(hasPhysical && input.courier ? { courier: input.courier } : {}),
        deadlineAt: Date.now() + state.settings.orderExpiryHours * 3600_000,
        extendedCount: 0,
        rejectCount: 0,
        payment: { invoice, reported: 0, uploadedAt: "" },
      };

      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        cart: [],
      }));

      return newOrder;
    },
    [
      state.orders.length,
      state.cart,
      state.books,
      state.activeReaderName,
      state.todayIso,
      state.settings.orderExpiryHours,
    ],
  );

  const extendOrderDeadline = useCallback(
    (orderCode: string): { ok: boolean; message: string } => {
      const target = state.orders.find((o) => o.code.toUpperCase() === orderCode.toUpperCase());
      if (!target) return { ok: false, message: "Pesanan tidak ditemukan." };
      if ((target.extendedCount ?? 0) >= 1) {
        return {
          ok: false,
          message: "Batas perpanjangan maksimal 1× sudah digunakan. Silakan buat ulang pesanan.",
        };
      }
      if ((target.rejectCount ?? 0) > 0) {
        return {
          ok: false,
          message: "Pesanan dengan riwayat penolakan bukti tidak dapat diperpanjang manual.",
        };
      }
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.code === target.code
            ? {
                ...o,
                deadlineAt: Date.now() + prev.settings.orderExpiryHours * 3600_000,
                extendedCount: (o.extendedCount ?? 0) + 1,
              }
            : o,
        ),
      }));
      return {
        ok: true,
        message: `Batas waktu diperpanjang ${state.settings.orderExpiryHours} jam (1/1 kesempatan).`,
      };
    },
    [state.orders, state.settings.orderExpiryHours],
  );

  const cancelOrder = useCallback((orderCode: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.code.toUpperCase() === orderCode.toUpperCase() &&
        canTransitionOrder(o.status, "dibatalkan")
          ? { ...o, status: "dibatalkan" }
          : o,
      ),
    }));
  }, []);

  const reorderFromOrder = useCallback((orderCode: string) => {
    setState((prev) => {
      const order = prev.orders.find((o) => o.code.toUpperCase() === orderCode.toUpperCase());
      if (!order) return prev;
      const nextCart: CartItem[] = order.items.map((item) => ({
        slug: item.slug,
        format: item.format,
        price: item.price,
        qty: item.qty,
        physical: item.jenis === "fisik",
      }));
      return { ...prev, cart: nextCart };
    });
  }, []);

  const submitOrderPaymentProof = useCallback((orderCode: string, payload: ProofPayload) => {
    setState((prev) => {
      const order = prev.orders.find((o) => o.code.toUpperCase() === orderCode.toUpperCase());
      if (!order) return prev;
      const uploadedAt = nowTimeLabel();
      const invoiceCode = order.payment?.invoice ?? `INV-${order.code}`;
      const newVer: VerificationItem = {
        id: `ver-${Date.now()}`,
        uploadedAt,
        ageHours: 0,
        jenis: "Order",
        invoiceCode,
        pihak: order.buyer.name,
        expected: order.total,
        reported: payload.nominal,
        sender: { name: payload.senderName, bank: payload.senderBank },
        transferDate: payload.transferDate,
        senderNote: payload.senderNote,
        targetAccount: payload.targetAccount,
        rejectCount: order.rejectCount ?? 0,
        proof: "/bukti/bukti-transfer-1.svg",
        reference: order.code,
      };
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.code === order.code
            ? {
                ...o,
                status: "menunggu_verifikasi",
                payment: {
                  invoice: invoiceCode,
                  reported: payload.nominal,
                  uploadedAt,
                  targetAccount: payload.targetAccount,
                },
              }
            : o,
        ),
        verifications: [newVer, ...prev.verifications.filter((v) => v.invoiceCode !== invoiceCode)],
      };
    });
  }, []);

  const confirmOrderReceived = useCallback((orderCode: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.code.toUpperCase() === orderCode.toUpperCase() && canTransitionOrder(o.status, "selesai")
          ? { ...o, status: "selesai" }
          : o,
      ),
    }));
  }, []);

  const submitOrderComplaint = useCallback(
    (orderCode: string, itemIds: string[], reason: string) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.code.toUpperCase() === orderCode.toUpperCase()
            ? {
                ...o,
                complaints: [
                  ...(o.complaints ?? []),
                  {
                    id: `CMP-${Date.now()}`,
                    createdAt: nowTimeLabel(),
                    reason,
                    itemIds,
                    status: "terbuka",
                  },
                ],
              }
            : o,
        ),
      }));
    },
    [],
  );

  const downloadLicense = useCallback(
    (licenseId: string): { ok: boolean; quotaLeft: number } => {
      const target = state.licenses.find((l) => l.id === licenseId && l.active);
      if (!target || target.quotaLeft <= 0) return { ok: false, quotaLeft: 0 };
      const nextQuota = Math.max(0, target.quotaLeft - 1);
      setState((prev) => ({
        ...prev,
        licenses: prev.licenses.map((l) =>
          l.id === licenseId ? { ...l, quotaLeft: nextQuota } : l,
        ),
        orders: prev.orders.map((o) =>
          o.code === target.orderCode
            ? {
                ...o,
                items: o.items.map((item) =>
                  item.license?.id === licenseId
                    ? { ...item, license: { ...item.license, quotaLeft: nextQuota } }
                    : item,
                ),
              }
            : o,
        ),
      }));
      return { ok: true, quotaLeft: nextQuota };
    },
    [state.licenses],
  );

  const requestQuotaReset = useCallback((licenseId: string) => {
    setState((prev) => ({
      ...prev,
      licenses: prev.licenses.map((l) => (l.id === licenseId ? { ...l, resetRequested: true } : l)),
    }));
  }, []);

  const createProjectSubmission = useCallback(
    (input: {
      packageName: string;
      addOns: string[];
      title: string;
      penName: string;
      category: string;
      synopsis: string;
      targetReader: string;
      estimatedPages?: number | undefined;
      estimatedWords?: number | undefined;
      draftFileName: string;
      draftFileSize?: string | undefined;
      notes?: string | undefined;
    }): AuthorProject => {
      const seq = String(24 + state.projects.length).padStart(3, "0");
      const id = `prj-2026-${seq}`;
      const code = `PRJ-2026-${seq}`;
      const invoiceCode = `INV-JASA-202611-${seq}`;
      const pkg = state.settings.packages.find((p) => p.name === input.packageName);
      const included = new Set(pkg?.includedAddOns ?? []);
      const billableAddOns = input.addOns.filter((name) => !included.has(name));
      const addOnSum = state.settings.addOns
        .filter((a) => billableAddOns.includes(a.name))
        .reduce((s, a) => s + a.price, 0);
      const amount = (pkg?.price ?? 0) + addOnSum;

      const profile =
        state.authorProfiles.find((p) => p.name === state.activeAuthorName) ??
        state.authorProfiles[0]!;
      const dueDate = new Date("2026-11-22");
      dueDate.setDate(dueDate.getDate() + state.settings.invoiceExpiryDays);
      const dueAt = dueDate.toISOString().slice(0, 10);

      const project: AuthorProject = {
        id,
        code,
        title: input.title.trim(),
        category: input.category,
        synopsis: input.synopsis.trim(),
        targetReader: input.targetReader.trim(),
        ...(input.estimatedPages ? { estimatedPages: input.estimatedPages } : {}),
        ...(input.estimatedWords ? { estimatedWords: input.estimatedWords } : {}),
        writer: {
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          nik: profile.nik,
          address: profile.addressKtp,
        },
        packageName: input.packageName,
        addOns: billableAddOns,
        status: "draft",
        invoice: {
          code: invoiceCode,
          amount,
          dueAt,
          paid: false,
          rejectCount: 0,
        },
        stages: [],
        estimation: `Transfer sebelum ${dueAt} — produksi dimulai setelah transfer terverifikasi.`,
        thread: input.notes?.trim()
          ? [
              {
                id: `msg-${Date.now()}`,
                role: "penulis",
                time: nowTimeLabel(),
                text: `Catatan pengajuan: ${input.notes.trim()}`,
              },
            ]
          : [],
        history: [],
        files: [
          {
            name: input.draftFileName,
            version: "Draft penulis",
            size: input.draftFileSize ?? "1,2 MB",
          },
        ],
        royaltyRate: {
          cetak: state.settings.defaultRoyaltyCetak,
          digital: state.settings.defaultRoyaltyDigital,
        },
      };
      project.stages = buildProjectStages(project);

      setState((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
      }));
      return project;
    },
    [state.projects.length, state.settings, state.authorProfiles, state.activeAuthorName],
  );

  const replaceProjectDraft = useCallback(
    (projectId: string, fileName: string, fileSize: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId || !["draft", "menunggu_verifikasi"].includes(p.status)) {
            return p;
          }
          return {
            ...p,
            files: [
              { name: fileName, version: "Draft penulis (diperbarui)", size: fileSize },
              ...p.files.filter((f) => !f.version.startsWith("Draft penulis")),
            ],
          };
        }),
      }));
    },
    [],
  );

  const cancelProject = useCallback((projectId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId || !canTransitionProject(p.status, "dibatalkan")) return p;
        const next: AuthorProject = {
          ...p,
          status: "dibatalkan",
          estimation: "Pengajuan dibatalkan sebelum verifikasi pembayaran.",
        };
        return { ...next, stages: buildProjectStages(next) };
      }),
      verifications: prev.verifications.filter((v) => v.reference !== projectId),
    }));
  }, []);

  const submitProjectPaymentProof = useCallback((projectId: string, payload: ProofPayload) => {
    setState((prev) => {
      const project = prev.projects.find((p) => p.id === projectId);
      if (!project) return prev;
      const uploadedAt = nowTimeLabel();
      const newVer: VerificationItem = {
        id: `ver-${Date.now()}`,
        uploadedAt,
        ageHours: 0,
        jenis: "Jasa",
        invoiceCode: project.invoice.code,
        pihak: project.writer.name,
        expected: project.invoice.amount,
        reported: payload.nominal,
        sender: { name: payload.senderName, bank: payload.senderBank },
        transferDate: payload.transferDate,
        senderNote: payload.senderNote,
        targetAccount: payload.targetAccount,
        rejectCount: project.invoice.rejectCount,
        proof: "/bukti/bukti-transfer-2.svg",
        reference: project.id,
      };
      return {
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const next: AuthorProject = {
            ...p,
            status: "menunggu_verifikasi",
            proofUploadedAt: uploadedAt,
            invoice: { ...p.invoice, targetAccount: payload.targetAccount },
            estimation: "Verifikasi pembayaran maks. 24 jam — produksi mulai setelah lunas.",
          };
          return { ...next, stages: buildProjectStages(next) };
        }),
        verifications: [
          newVer,
          ...prev.verifications.filter((v) => v.invoiceCode !== project.invoice.code),
        ],
      };
    });
  }, []);

  const submitScopeInvoiceProof = useCallback(
    (projectId: string, invoiceCode: string, payload: ProofPayload) => {
      setState((prev) => {
        const project = prev.projects.find((p) => p.id === projectId);
        const inv = project?.scopeInvoices?.find((i) => i.code === invoiceCode);
        if (!project || !inv) return prev;
        const newVer: VerificationItem = {
          id: `ver-${Date.now()}`,
          uploadedAt: nowTimeLabel(),
          ageHours: 0,
          jenis: "Tambahan",
          invoiceCode: inv.code,
          pihak: project.writer.name,
          expected: inv.amount,
          reported: payload.nominal,
          sender: { name: payload.senderName, bank: payload.senderBank },
          transferDate: payload.transferDate,
          senderNote: payload.senderNote,
          targetAccount: payload.targetAccount,
          rejectCount: inv.rejectCount,
          proof: "/bukti/bukti-transfer-2.svg",
          reference: project.id,
        };
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  scopeInvoices: p.scopeInvoices?.map((s) =>
                    s.code === invoiceCode ? { ...s, status: "menunggu_verifikasi" } : s,
                  ),
                }
              : p,
          ),
          verifications: [
            newVer,
            ...prev.verifications.filter((v) => v.invoiceCode !== invoiceCode),
          ],
        };
      });
    },
    [],
  );

  const approveProjectStage = useCallback(
    (projectId: string, options?: { chosenCoverId?: string }) => {
      setState((prev) => {
        const project = prev.projects.find((p) => p.id === projectId);
        if (!project) return prev;

        const nextStatusMap: Partial<Record<AuthorProject["status"], AuthorProject["status"]>> = {
          editing: "layout_cover",
          layout_cover: "proof_cetak",
          proof_cetak: "isbn",
        };
        const nextStatus = nextStatusMap[project.status];
        if (!nextStatus || !canTransitionProject(project.status, nextStatus)) return prev;

        const chosenCover = project.activeResult?.coverOptions?.find(
          (c) => c.id === options?.chosenCoverId,
        );
        const summaryNote =
          project.status === "layout_cover" && chosenCover
            ? `Cover "${chosenCover.label}" (${chosenCover.fileName}) disetujui penulis.`
            : `${project.activeResult?.name ?? project.status} disetujui penulis.`;

        const updatedProject: AuthorProject = {
          ...project,
          status: nextStatus,
          stageStatus: "proses",
          activeRound: 1,
          activeResult: undefined,
          ...(chosenCover ? { chosenCoverId: chosenCover.id } : {}),
          ...(project.status === "proof_cetak" && project.activeResult
            ? { printReadyFile: project.activeResult.fileName }
            : {}),
          estimation:
            nextStatus === "layout_cover"
              ? "Tim produksi mulai mengerjakan layout interior & alternatif cover (SLA 10 hari)."
              : nextStatus === "proof_cetak"
                ? "Tim produksi menyusun proof cetak final (SLA 5 hari)."
                : "File siap-cetak terkunci sebagai file produksi POD. Pengajuan e-ISBN ke Perpusnas dimulai (estimasi 2–4 minggu).",
          history: [
            ...project.history,
            {
              stage:
                project.status === "editing"
                  ? "Editing"
                  : project.status === "layout_cover"
                    ? "Layout & Cover"
                    : "Proof Cetak",
              round: `Round ${project.activeRound ?? 1} (Disetujui)`,
              summary: summaryNote,
              resultFile: chosenCover?.fileName ?? project.activeResult?.fileName,
            },
          ],
          thread: [],
        };
        updatedProject.stages = buildProjectStages(updatedProject);

        const shouldAddIsbn =
          nextStatus === "isbn" && !prev.isbnRecords.some((r) => r.projectCode === project.code);

        // Auto-generate halaman produk pra-terbit (/buku/<slug>) sebagai syarat link Perpusnas RI
        let nextBooks = prev.books;
        let prepubSlug = project.slug;
        if (nextStatus === "isbn") {
          const existingBook = prev.books.find(
            (b) => b.proyekId === project.id || (project.slug && b.slug === project.slug),
          );
          if (existingBook) {
            prepubSlug = existingBook.slug;
          } else {
            const baseSlug = slugify(project.title) || project.id;
            const slugTaken = prev.books.some((b) => b.slug === baseSlug);
            prepubSlug = slugTaken ? `${baseSlug}-${project.code.slice(-3)}` : baseSlug;
            const prepubBook: Book = {
              slug: prepubSlug,
              proyekId: project.id,
              title: project.title,
              author: project.writer.name,
              publisher: prev.settings.brandName,
              category: project.category || "Fiksi",
              price: 0,
              format: [],
              plannedFormats: ["Cetak", "PDF", "EPUB"],
              cover: "/covers/fiksi-fajar.png",
              synopsis: project.synopsis,
              description: project.synopsis,
              pages: project.estimatedPages ?? 200,
              dimensions: "13 × 19 cm",
              status: "pra_terbit",
              royaltyRate: {
                cetak: project.royaltyRate?.cetak ?? prev.settings.defaultRoyaltyCetak,
                digital: project.royaltyRate?.digital ?? prev.settings.defaultRoyaltyDigital,
              },
              formats: [
                {
                  name: "Cetak",
                  price: 0,
                  weightGram: 320,
                  isbn: "",
                  masterFile: updatedProject.printReadyFile ?? "",
                  active: false,
                },
                { name: "PDF", price: 0, isbn: "", masterFile: "", active: false },
                { name: "EPUB", price: 0, isbn: "", masterFile: "", active: false },
              ],
            };
            nextBooks = [prepubBook, ...prev.books];
          }
          updatedProject.slug = prepubSlug;
          updatedProject.storeLink = `/buku/${prepubSlug}`;
        }

        return {
          ...prev,
          books: nextBooks,
          projects: prev.projects.map((p) => (p.id === projectId ? updatedProject : p)),
          isbnRecords: shouldAddIsbn
            ? [
                {
                  projectId: project.id,
                  projectCode: project.code,
                  title: project.title,
                  writer: project.writer.name,
                  productSlug: prepubSlug,
                  submittedAt: "—",
                  status: "Belum diajukan",
                  isbnCetak: "",
                  isbnDigital: "",
                  legal: {
                    depositEksemplar: false,
                    haki: project.addOns.includes("Pendaftaran HAKI"),
                  },
                },
                ...prev.isbnRecords,
              ]
            : prev.isbnRecords,
          notifications: [
            {
              id: `notif-${Date.now()}`,
              audience: "penulis",
              recipientName: project.writer.name,
              title:
                nextStatus === "isbn"
                  ? `${project.title} masuk tahap ISBN`
                  : `${project.title} lanjut ke ${nextStatus === "layout_cover" ? "Layout & Cover" : "Proof Cetak"}`,
              detail: updatedProject.estimation ?? "",
              to: `/penulis/proyek/${project.id}`,
              unread: true,
              createdAt: nowTimeLabel(),
            },
            ...prev.notifications,
          ],
        };
      });
    },
    [],
  );

  const requestProjectRevision = useCallback(
    (projectId: string, text: string, file?: { name: string; size: string }) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const nextRound = (p.activeRound ?? 1) + 1;
          const next: AuthorProject = {
            ...p,
            stageStatus: "revisi",
            activeRound: nextRound,
            activeResult: undefined,
            estimation: `Revisi Round ${nextRound} dikirim ke admin — unlimited selama tahap aktif.`,
            thread: [
              ...p.thread,
              {
                id: `msg-${Date.now()}`,
                role: "penulis",
                time: nowTimeLabel(),
                text: `[Pengajuan Revisi Round ${nextRound}] ${text.trim()}`,
                ...(file ? { file } : {}),
              },
            ],
            history: p.activeResult
              ? [
                  ...p.history,
                  {
                    stage:
                      p.status === "editing"
                        ? "Editing"
                        : p.status === "layout_cover"
                          ? "Layout & Cover"
                          : "Proof Cetak",
                    round: `Round ${p.activeRound ?? 1}`,
                    summary: `Penulis mengajukan revisi: "${text.trim()}"`,
                    resultFile: p.activeResult.fileName,
                  },
                ]
              : p.history,
          };
          return { ...next, stages: buildProjectStages(next) };
        }),
      }));
    },
    [],
  );

  const addThreadMessage = useCallback(
    (
      projectId: string,
      role: "admin" | "penulis",
      text: string,
      file?: { name: string; size: string },
    ) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                thread: [
                  ...p.thread,
                  {
                    id: `msg-${Date.now()}`,
                    role,
                    time: nowTimeLabel(),
                    text: text.trim(),
                    ...(file ? { file } : {}),
                  },
                ],
              }
            : p,
        ),
      }));
    },
    [],
  );

  const updateAuthorProfile = useCallback((profile: AuthorProfile) => {
    setState((prev) => {
      const existing = prev.authorProfiles.find((p) => p.name === profile.name);
      const bankChanged =
        !existing ||
        existing.bankName !== profile.bankName ||
        existing.bankNumber !== profile.bankNumber ||
        existing.bankHolder !== profile.bankHolder;
      const updated: AuthorProfile = {
        ...profile,
        bankVerified: bankChanged ? false : profile.bankVerified,
        ...(bankChanged
          ? { pendingReviewNote: "Perubahan rekening menunggu verifikasi admin sebelum payout." }
          : {}),
      };
      return {
        ...prev,
        authorProfiles: existing
          ? prev.authorProfiles.map((p) => (p.name === profile.name ? updated : p))
          : [...prev.authorProfiles, updated],
      };
    });
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    }));
  }, []);

  const verifyPayment = useCallback((verificationId: string) => {
    setState((prev) => {
      const ver = prev.verifications.find((v) => v.id === verificationId);
      if (!ver) return prev;
      const remainingVerifications = prev.verifications.filter((v) => v.id !== verificationId);

      if (ver.jenis === "Jasa") {
        const nextProjects = prev.projects.map((p) => {
          if (p.id !== ver.reference) return p;
          const next: AuthorProject = {
            ...p,
            status: "kurasi",
            stageStatus: "proses",
            invoice: { ...p.invoice, paid: true, lastRejectReason: undefined },
            kurasiChecklist: p.kurasiChecklist ?? [
              { item: "Kelengkapan naskah (bukan proposal/kerangka)", done: false },
              { item: "Cek plagiarisme (hasil dicatat)", done: false },
              { item: "Kesesuaian dengan kriteria penerbit", done: false },
              { item: "Estimasi kelengkapan data penulis untuk kontrak", done: false },
            ],
            estimation: "Pembayaran lunas — naskah sedang dinilai di tahap Kurasi (SLA 3 hari).",
          };
          return { ...next, stages: buildProjectStages(next) };
        });
        const target = nextProjects.find((p) => p.id === ver.reference);
        return {
          ...prev,
          verifications: remainingVerifications,
          projects: nextProjects,
          notifications: target
            ? [
                {
                  id: `notif-${Date.now()}`,
                  audience: "penulis",
                  recipientName: target.writer.name,
                  title: `Pembayaran ${target.title} terverifikasi`,
                  detail: "Naskah masuk tahap kurasi (SLA 3 hari kerja).",
                  to: `/penulis/proyek/${target.id}`,
                  unread: true,
                  createdAt: nowTimeLabel(),
                },
                ...prev.notifications,
              ]
            : prev.notifications,
        };
      }

      if (ver.jenis === "Tambahan") {
        const nextProjects = prev.projects.map((p) => {
          if (p.id !== ver.reference) return p;
          const inv = p.scopeInvoices?.find((s) => s.code === ver.invoiceCode);
          if (!inv) return p;
          const next: AuthorProject = {
            ...p,
            status: inv.targetStage,
            stageStatus: "revisi",
            activeRound: (p.activeRound ?? 1) + 1,
            activeResult: undefined,
            scopeInvoices: p.scopeInvoices?.map((s) =>
              s.code === inv.code ? { ...s, status: "lunas" } : s,
            ),
            estimation: `Perubahan scope (${inv.description}) terverifikasi — tahap dibuka kembali.`,
          };
          return { ...next, stages: buildProjectStages(next) };
        });
        return {
          ...prev,
          verifications: remainingVerifications,
          projects: nextProjects,
        };
      }

      // Order toko terverifikasi -> dibayar / selesai (jika digital-only) + aktivasi lisensi + akumulasi royalti!
      const order = prev.orders.find((o) => o.code.toUpperCase() === ver.reference.toUpperCase());
      if (!order) {
        return { ...prev, verifications: remainingVerifications };
      }

      const hasPhysical = order.items.some((i) => i.jenis === "fisik");
      const nextStatus: OrderStatus = hasPhysical ? "dibayar" : "selesai";
      const newLicenses: DigitalLicense[] = [];
      const newLedgerEntries: RoyaltyLedgerEntry[] = [];

      const nextItems = order.items.map((item, idx) => {
        const book = prev.books.find((b) => b.slug === item.slug);
        if (book) {
          const rate = item.jenis === "fisik" ? book.royaltyRate.cetak : book.royaltyRate.digital;
          const royalty = calculateRoyaltyAmount(item.price, item.qty, rate);
          if (royalty > 0) {
            newLedgerEntries.push({
              id: `RL-${Date.now()}-${idx}`,
              date: prev.todayIso,
              writer: book.author,
              desc: `Penjualan ${item.qty}× ${item.format} — ${item.title} (${order.code})`,
              type: item.jenis === "fisik" ? "penjualan_cetak" : "penjualan_digital",
              amount: royalty,
              orderCode: order.code,
            });
          }
        }

        if (item.jenis === "digital") {
          const licId = `LIC-${Date.now()}-${idx}`;
          newLicenses.push({
            id: licId,
            orderCode: order.code,
            ownerName: order.buyer.name,
            ownerEmail: order.buyer.email,
            slug: item.slug,
            title: item.title,
            author: book?.author ?? "Penulis Ruang Naskah",
            cover: book?.cover ?? "/covers/kota-hujan.png",
            format: item.format as "PDF" | "EPUB",
            quotaLeft: prev.settings.maxDownloadDigital,
            maxQuota: prev.settings.maxDownloadDigital,
            active: true,
            licensedAt: "22 Nov 2026",
          });
          return {
            ...item,
            license: {
              id: licId,
              status: "Aktif",
              quotaLeft: prev.settings.maxDownloadDigital,
            },
          };
        }
        return item;
      });

      return {
        ...prev,
        verifications: remainingVerifications,
        orders: prev.orders.map((o) =>
          o.code === order.code ? { ...o, status: nextStatus, items: nextItems } : o,
        ),
        licenses: [...newLicenses, ...prev.licenses],
        royaltyLedger: [...prev.royaltyLedger, ...newLedgerEntries],
      };
    });
  }, []);

  const rejectPayment = useCallback(
    (verificationId: string, reason: string): { voided: boolean; attempt: number } => {
      const ver = state.verifications.find((v) => v.id === verificationId);
      if (!ver) return { voided: false, attempt: 1 };
      const attempt = ver.rejectCount + 1;
      const voided = attempt >= 2;

      setState((prev) => {
        const remainingVerifications = prev.verifications.filter((v) => v.id !== verificationId);

        if (ver.jenis === "Jasa") {
          return {
            ...prev,
            verifications: remainingVerifications,
            projects: prev.projects.map((p) => {
              if (p.id !== ver.reference) return p;
              const nextStatus: AuthorProject["status"] = voided ? "dibatalkan" : "draft";
              const next: AuthorProject = {
                ...p,
                status: nextStatus,
                invoice: {
                  ...p.invoice,
                  rejectCount: attempt,
                  lastRejectReason: reason.trim(),
                },
                estimation: voided
                  ? "Bukti ditolak 2× — invoice void. Silakan buat pengajuan baru."
                  : `Bukti ditolak (${attempt}/2): "${reason.trim()}" — batas waktu diperpanjang +24 jam untuk upload ulang.`,
              };
              return { ...next, stages: buildProjectStages(next) };
            }),
          };
        }

        if (ver.jenis === "Tambahan") {
          return {
            ...prev,
            verifications: remainingVerifications,
            projects: prev.projects.map((p) =>
              p.id === ver.reference
                ? {
                    ...p,
                    scopeInvoices: p.scopeInvoices?.map((s) =>
                      s.code === ver.invoiceCode
                        ? {
                            ...s,
                            status: voided ? "dibatalkan" : "menunggu_pembayaran",
                            rejectCount: attempt,
                            lastRejectReason: reason.trim(),
                          }
                        : s,
                    ),
                  }
                : p,
            ),
          };
        }

        return {
          ...prev,
          verifications: remainingVerifications,
          orders: prev.orders.map((o) =>
            o.code.toUpperCase() === ver.reference.toUpperCase()
              ? {
                  ...o,
                  status: voided ? "dibatalkan" : "menunggu_pembayaran",
                  rejectCount: attempt,
                  lastRejectReason: reason.trim(),
                  // Grace extension +24 jam saat reject ke-1
                  ...(!voided ? { deadlineAt: Date.now() + 24 * 3600_000 } : {}),
                }
              : o,
          ),
        };
      });

      return { voided, attempt };
    },
    [state.verifications],
  );

  const toggleKurasiCheck = useCallback((projectId: string, index: number, done: boolean) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId && p.kurasiChecklist
          ? {
              ...p,
              kurasiChecklist: p.kurasiChecklist.map((item, i) =>
                i === index ? { ...item, done } : item,
              ),
            }
          : p,
      ),
    }));
  }, []);

  const approveKurasi = useCallback((projectId: string) => {
    setState((prev) => {
      const target = prev.projects.find((p) => p.id === projectId);
      if (!target || !canTransitionProject(target.status, "editing")) return prev;
      return {
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const next: AuthorProject = {
            ...p,
            status: "editing",
            stageStatus: "proses",
            activeRound: 1,
            estimation: "Naskah diterima kurasi — tim mulai tahap Editing (SLA 14 hari).",
          };
          return { ...next, stages: buildProjectStages(next) };
        }),
        notifications: [
          {
            id: `notif-${Date.now()}`,
            audience: "penulis",
            recipientName: target.writer.name,
            title: `Naskah "${target.title}" lolos kurasi`,
            detail: "Produksi dimulai dari tahap Editing (SLA 14 hari kerja).",
            to: `/penulis/proyek/${target.id}`,
            unread: true,
            createdAt: nowTimeLabel(),
          },
          ...prev.notifications,
        ],
      };
    });
  }, []);

  const rejectKurasiWithRefund = useCallback((projectId: string, reason: string) => {
    setState((prev) => {
      const target = prev.projects.find((p) => p.id === projectId);
      if (!target || !canTransitionProject(target.status, "ditolak_refund")) return prev;
      const refundCode = `REF-2026-${String(prev.refunds.length + 9).padStart(3, "0")}`;
      const profile = prev.authorProfiles.find((a) => a.name === target.writer.name);
      const bankLabel = profile?.bankNumber
        ? `${profile.bankName} ${profile.bankNumber} a.n. ${profile.bankHolder}`
        : "Belum melengkapi rekening";

      const newRefund: RefundRecord = {
        code: refundCode,
        entityType: "jasa",
        entity: `Jasa ${target.code} (${target.title}) — ${target.writer.name}`,
        projectId: target.id,
        recipientBank: bankLabel,
        amount: target.invoice.amount,
        reason: reason.trim(),
        status: "Diproses",
        date: prev.todayIso,
      };

      return {
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const next: AuthorProject = {
            ...p,
            status: "ditolak_refund",
            rejection: {
              reason: reason.trim(),
              refundCode,
              refundStatus: "Diproses",
            },
            estimation: `Naskah ditolak di kurasi — refund penuh (${refundCode}) sedang diproses.`,
          };
          return { ...next, stages: buildProjectStages(next) };
        }),
        refunds: [newRefund, ...prev.refunds],
        notifications: [
          {
            id: `notif-${Date.now()}`,
            audience: "penulis",
            recipientName: target.writer.name,
            title: `Naskah "${target.title}" tidak lolos kurasi`,
            detail: `Refund penuh ${refundCode} sedang diproses. Alasan: ${reason.trim()}`,
            to: `/penulis/proyek/${target.id}`,
            unread: true,
            createdAt: nowTimeLabel(),
          },
          ...prev.notifications,
        ],
      };
    });
  }, []);

  const uploadStageResult = useCallback(
    (
      projectId: string,
      input: {
        fileName: string;
        size: string;
        adminNote: string;
        coverOptions?: CoverOption[] | undefined;
      },
    ) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        if (!target) return prev;
        const round = target.activeRound ?? 1;
        const stageName =
          target.status === "editing"
            ? "Naskah hasil editing"
            : target.status === "layout_cover"
              ? "Layout & alternatif cover"
              : "Proof cetak final";

        return {
          ...prev,
          projects: prev.projects.map((p) => {
            if (p.id !== projectId) return p;
            const next: AuthorProject = {
              ...p,
              stageStatus: "menunggu_approval",
              activeResult: {
                name: `${stageName} — round ${round}`,
                fileName: input.fileName,
                size: input.size,
                uploadedAt: nowTimeLabel(),
                adminNote: input.adminNote.trim(),
                ...(input.coverOptions?.length ? { coverOptions: input.coverOptions } : {}),
              },
              estimation: `Hasil round ${round} telah diupload — menunggu persetujuan penulis.`,
              files: [
                ...p.files,
                {
                  name: input.fileName,
                  version: `${stageName} r${round}`,
                  size: input.size,
                },
              ],
            };
            return { ...next, stages: buildProjectStages(next) };
          }),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              audience: "penulis",
              recipientName: target.writer.name,
              title: `${target.title} menunggu persetujuan Anda`,
              detail: `${stageName} (round ${round}) siap ditinjau.`,
              to: `/penulis/proyek/${target.id}`,
              unread: true,
              createdAt: nowTimeLabel(),
            },
            ...prev.notifications,
          ],
        };
      });
    },
    [],
  );

  const createScopeChangeInvoice = useCallback(
    (
      projectId: string,
      input: {
        targetStage: "editing" | "layout_cover" | "proof_cetak";
        description: string;
        amount: number;
      },
    ) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        if (!target) return prev;
        const code = `INV-ADD-${target.code.slice(-3)}-${(target.scopeInvoices?.length ?? 0) + 1}`;
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  scopeInvoices: [
                    ...(p.scopeInvoices ?? []),
                    {
                      code,
                      targetStage: input.targetStage,
                      description: input.description.trim(),
                      amount: input.amount,
                      status: "menunggu_pembayaran",
                      dueAt: "2026-11-25",
                      rejectCount: 0,
                    },
                  ],
                }
              : p,
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              audience: "penulis",
              recipientName: target.writer.name,
              title: `Invoice tambahan ${code} untuk ${target.title}`,
              detail: `${input.description.trim()} — bayar agar tahap terkait dibuka kembali.`,
              to: `/penulis/proyek/${target.id}`,
              unread: true,
              createdAt: nowTimeLabel(),
            },
            ...prev.notifications,
          ],
        };
      });
    },
    [],
  );

  const updateIsbnRecord = useCallback((projectCode: string, patch: Partial<IsbnRecord>) => {
    setState((prev) => ({
      ...prev,
      isbnRecords: prev.isbnRecords.map((row) =>
        row.projectCode === projectCode ? { ...row, ...patch } : row,
      ),
      projects: prev.projects.map((p) =>
        p.code === projectCode
          ? {
              ...p,
              ...(patch.isbnCetak !== undefined ? { isbnCetak: patch.isbnCetak } : {}),
              ...(patch.isbnDigital !== undefined ? { isbnDigital: patch.isbnDigital } : {}),
            }
          : p,
      ),
    }));
  }, []);

  const ensurePrepublishListing = useCallback(
    (projectId: string): { ok: boolean; slug?: string; message: string } => {
      const project = state.projects.find((p) => p.id.toLowerCase() === projectId.toLowerCase());
      if (!project) return { ok: false, message: "Proyek tidak ditemukan." };

      const existing = state.books.find(
        (b) => b.proyekId === project.id || (project.slug && b.slug === project.slug),
      );
      if (existing) {
        setState((prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.slug === existing.slug && b.status === "draft" ? { ...b, status: "pra_terbit" } : b,
          ),
          projects: prev.projects.map((p) =>
            p.id === project.id
              ? { ...p, slug: existing.slug, storeLink: `/buku/${existing.slug}` }
              : p,
          ),
          isbnRecords: prev.isbnRecords.map((r) =>
            r.projectId === project.id ? { ...r, productSlug: existing.slug } : r,
          ),
        }));
        return {
          ok: true,
          slug: existing.slug,
          message: `Halaman pra-terbit /buku/${existing.slug} aktif untuk pengajuan Perpusnas RI.`,
        };
      }

      const baseSlug = slugify(project.title) || project.id;
      const slugTaken = state.books.some((b) => b.slug === baseSlug);
      const createdSlug = slugTaken ? `${baseSlug}-${project.code.slice(-3)}` : baseSlug;

      const prepubBook: Book = {
        slug: createdSlug,
        proyekId: project.id,
        title: project.title,
        author: project.writer.name,
        publisher: state.settings.brandName,
        category: project.category || "Fiksi",
        price: 0,
        format: [],
        plannedFormats: ["Cetak", "PDF", "EPUB"],
        cover: "/covers/fiksi-fajar.png",
        synopsis: project.synopsis,
        description: project.synopsis,
        pages: project.estimatedPages ?? 200,
        dimensions: "13 × 19 cm",
        status: "pra_terbit",
        royaltyRate: {
          cetak: project.royaltyRate?.cetak ?? state.settings.defaultRoyaltyCetak,
          digital: project.royaltyRate?.digital ?? state.settings.defaultRoyaltyDigital,
        },
        formats: [
          {
            name: "Cetak",
            price: 0,
            weightGram: 320,
            isbn: project.isbnCetak ?? "",
            masterFile: project.printReadyFile ?? "",
            active: false,
          },
          { name: "PDF", price: 0, isbn: project.isbnDigital ?? "", masterFile: "", active: false },
          {
            name: "EPUB",
            price: 0,
            isbn: project.isbnDigital ?? "",
            masterFile: "",
            active: false,
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        books: [prepubBook, ...prev.books],
        projects: prev.projects.map((p) =>
          p.id === project.id ? { ...p, slug: createdSlug, storeLink: `/buku/${createdSlug}` } : p,
        ),
        isbnRecords: prev.isbnRecords.map((r) =>
          r.projectId === project.id ? { ...r, productSlug: createdSlug } : r,
        ),
      }));

      return {
        ok: true,
        slug: createdSlug,
        message: `Halaman pra-terbit /buku/${createdSlug} dibuat — siap disalin ke portal Perpusnas RI.`,
      };
    },
    [state.projects, state.books, state.settings],
  );

  const markIsbnSubmitted = useCallback(
    (projectCode: string): { ok: boolean; message: string } => {
      const record = state.isbnRecords.find((r) => r.projectCode === projectCode);
      if (!record) return { ok: false, message: "Data ISBN tidak ditemukan." };
      const linkedBook = state.books.find(
        (b) =>
          (record.productSlug && b.slug === record.productSlug) || b.proyekId === record.projectId,
      );
      const readiness = checkPerpusnasReadiness(linkedBook, state.settings.brandName);
      if (!readiness.ok) {
        return {
          ok: false,
          message: `Lengkapi syarat link produk Perpusnas dulu: ${readiness.missing.join(", ")}.`,
        };
      }
      setState((prev) => ({
        ...prev,
        isbnRecords: prev.isbnRecords.map((row) =>
          row.projectCode === projectCode
            ? {
                ...row,
                status: "Diajukan",
                submittedAt: prev.todayIso,
                productSlug: linkedBook?.slug ?? row.productSlug,
              }
            : row,
        ),
      }));
      return {
        ok: true,
        message: `Pengajuan ISBN ditandai Diajukan dengan tautan /buku/${linkedBook?.slug}.`,
      };
    },
    [state.isbnRecords, state.books, state.settings.brandName],
  );

  const markIsbnIssuedAndReady = useCallback(
    (projectCode: string): { ok: boolean; message: string } => {
      const record = state.isbnRecords.find((r) => r.projectCode === projectCode);
      if (!record) return { ok: false, message: "Data ISBN tidak ditemukan." };
      if (!record.isbnCetak.trim() && !record.isbnDigital.trim()) {
        return {
          ok: false,
          message: "Isi minimal satu nomor ISBN (cetak atau digital) sebelum menandai terbit.",
        };
      }
      setState((prev) => {
        const nextProjects = prev.projects.map((p) => {
          if (p.code !== projectCode) return p;
          const next: AuthorProject = {
            ...p,
            status: canTransitionProject(p.status, "siap_terbit") ? "siap_terbit" : p.status,
            isbnCetak: record.isbnCetak.trim() || undefined,
            isbnDigital: record.isbnDigital.trim() || undefined,
            estimation:
              "ISBN terbit — admin menyiapkan harga, rate royalti, listing toko, dan eksemplar penulis.",
          };
          return { ...next, stages: buildProjectStages(next) };
        });
        const project = nextProjects.find((p) => p.code === projectCode);
        return {
          ...prev,
          isbnRecords: prev.isbnRecords.map((r) =>
            r.projectCode === projectCode ? { ...r, status: "Terbit" } : r,
          ),
          projects: nextProjects,
          notifications: project
            ? [
                {
                  id: `notif-${Date.now()}`,
                  audience: "penulis",
                  recipientName: project.writer.name,
                  title: `ISBN "${project.title}" telah terbit`,
                  detail: `Cetak: ${record.isbnCetak || "—"} · Digital: ${record.isbnDigital || "—"}. Buku memasuki tahap Siap Terbit.`,
                  to: `/penulis/proyek/${project.id}`,
                  unread: true,
                  createdAt: nowTimeLabel(),
                },
                ...prev.notifications,
              ]
            : prev.notifications,
        };
      });
      return { ok: true, message: "ISBN tercatat dan proyek maju ke tahap Siap Terbit." };
    },
    [state.isbnRecords],
  );

  const saveBook = useCallback((book: Book, isNew: boolean) => {
    const normalized: Book = {
      ...book,
      price: getLowestActivePrice(book),
      format: book.formats.filter((f) => f.active).map((f) => f.name),
    };
    setState((prev) => ({
      ...prev,
      books: isNew
        ? [normalized, ...prev.books]
        : prev.books.map((b) => (b.slug === normalized.slug ? normalized : b)),
    }));
  }, []);

  const publishProjectToStore = useCallback(
    (projectId: string, book: Book): { ok: boolean; message: string } => {
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) return { ok: false, message: "Proyek tidak ditemukan." };
      const activeFormats = book.formats.filter((f) => f.active);
      if (activeFormats.length === 0) {
        return { ok: false, message: "Aktifkan minimal satu format buku sebelum menerbitkan." };
      }

      const profile = state.authorProfiles.find((a) => a.name === project.writer.name);
      const pkg = state.settings.packages.find((p) => p.name === project.packageName);
      const copies = pkg?.exemplarCopies ?? 5;
      const existingBook = state.books.find(
        (b) => b.proyekId === project.id || (project.slug && b.slug === project.slug),
      );
      // Pertahankan slug yang sudah terdaftar di Perpusnas RI agar link tidak pernah patah!
      const slug = existingBook?.slug ?? project.slug ?? (book.slug || slugify(book.title));

      const publishedBook: Book = {
        ...book,
        slug,
        proyekId: project.id,
        publisher: book.publisher || state.settings.brandName,
        status: "terbit",
        publishedAt: state.todayIso,
        format: activeFormats.map((f) => f.name),
        price: getLowestActivePrice(book),
      };

      const exemplarCode = `EX-20261122-${String(state.orders.length + 1).padStart(3, "0")}`;
      const exemplarOrder: AdminOrder = {
        code: exemplarCode,
        date: state.todayIso,
        jenis: "eksemplar_penulis",
        proyekId: project.id,
        buyer: {
          name: project.writer.name,
          email: project.writer.email,
          phone: project.writer.phone,
        },
        address: profile?.shippingAddress ?? {
          full: project.writer.address,
          kecamatan: "Menteng",
          kota: "Jakarta Pusat",
          postal: "10310",
        },
        items: [
          {
            id: `item-${exemplarCode}`,
            slug,
            title: publishedBook.title,
            format: "Cetak",
            jenis: "fisik",
            qty: copies,
            price: 0,
            printed: false,
          },
        ],
        subtotal: 0,
        shipping: 0,
        total: 0,
        status: "dibayar",
      };

      setState((prev) => {
        const exists = prev.books.some((b) => b.slug === slug || b.proyekId === project.id);
        return {
          ...prev,
          books: exists
            ? prev.books.map((b) =>
                b.slug === slug || b.proyekId === project.id ? publishedBook : b,
              )
            : [publishedBook, ...prev.books],
          isbnRecords: prev.isbnRecords.map((r) =>
            r.projectId === project.id ? { ...r, productSlug: slug } : r,
          ),
          orders: [exemplarOrder, ...prev.orders],
          projects: prev.projects.map((p) => {
            if (p.id !== projectId) return p;
            const next: AuthorProject = {
              ...p,
              slug,
              status: "terbit",
              stageStatus: "disetujui",
              storeLink: `/buku/${slug}`,
              royaltyRate: publishedBook.royaltyRate,
              estimation: `Buku live di toko sejak ${prev.todayIso}. Pesanan eksemplar penulis (${copies} eks — ${exemplarCode}) masuk antrean cetak POD.`,
            };
            return { ...next, stages: buildProjectStages(next) };
          }),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              audience: "penulis",
              recipientName: project.writer.name,
              title: `Selamat! "${publishedBook.title}" resmi terbit`,
              detail: `Live di toko. ${copies} eksemplar cetak Anda (${exemplarCode}) masuk antrean POD.`,
              to: `/buku/${slug}`,
              unread: true,
              createdAt: nowTimeLabel(),
            },
            ...prev.notifications,
          ],
        };
      });

      return {
        ok: true,
        message: `"${publishedBook.title}" resmi terbit! Pesanan internal ${exemplarCode} (${copies} eksemplar penulis) otomatis dibuat.`,
      };
    },
    [
      state.projects,
      state.books,
      state.authorProfiles,
      state.settings.packages,
      state.settings.brandName,
      state.orders.length,
      state.todayIso,
    ],
  );

  const toggleOrderItemPrinted = useCallback(
    (orderCode: string, itemId: string, printed: boolean) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.code !== orderCode) return o;
          const nextItems = o.items.map((i) => (i.id === itemId ? { ...i, printed } : i));
          const nextStatus =
            o.status === "dibayar" && printed ? ("diproses_cetak" as OrderStatus) : o.status;
          return { ...o, status: nextStatus, items: nextItems };
        }),
      }));
    },
    [],
  );

  const advanceOrderStatus = useCallback((orderCode: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.code !== orderCode) return o;
        if (o.status === "dibayar") return { ...o, status: "diproses_cetak" };
        if (o.status === "diproses_cetak") {
          return {
            ...o,
            status: "dikemas",
            items: o.items.map((i) => (i.jenis === "fisik" ? { ...i, printed: true } : i)),
          };
        }
        return o;
      }),
    }));
  }, []);

  const createOrderShipment = useCallback(
    (orderCode: string, courier: string): { resi: string } => {
      const prefix = courier.toLowerCase().includes("jne")
        ? "JNE"
        : courier.toLowerCase().includes("j&t")
          ? "JT"
          : courier.toLowerCase().includes("sicepat")
            ? "SCP"
            : "ANT";
      const resi = `${prefix}${String(Date.now()).slice(-8)}`;
      const trackingUrl = generateTrackingUrl(courier, resi);

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.code === orderCode ? { ...o, status: "dikirim", courier, resi, trackingUrl } : o,
        ),
      }));

      return { resi };
    },
    [],
  );

  const markOrderCompleted = useCallback((orderCode: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.code === orderCode && canTransitionOrder(o.status, "selesai")
          ? { ...o, status: "selesai" }
          : o,
      ),
    }));
  }, []);

  const createReplacementShipment = useCallback((orderCode: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.code !== orderCode) return o;
        const repId = `REP-${o.code.slice(-3)}-${(o.replacements?.length ?? 0) + 1}`;
        return {
          ...o,
          replacements: [
            ...(o.replacements ?? []),
            {
              id: repId,
              createdAt: nowTimeLabel(),
              reason: reason.trim() || "Kirim ulang POD baru (buku rusak/gagal antar)",
              status: "diproses_cetak",
            },
          ],
          complaints: o.complaints?.map((c) =>
            c.status === "terbuka" ? { ...c, status: "ditangani", resolution: "kirim_ulang" } : c,
          ),
        };
      }),
    }));
  }, []);

  const createOrderRefund = useCallback(
    (orderCode: string, input: { reason: string; amount: number; itemIds: string[] }) => {
      setState((prev) => {
        const order = prev.orders.find((o) => o.code === orderCode);
        if (!order || order.jenis === "eksemplar_penulis") return prev;

        const targetIds = new Set(
          input.itemIds.length > 0 ? input.itemIds : order.items.map((i) => i.id),
        );
        const allItemsRefunded = order.items.every((i) => i.refunded || targetIds.has(i.id));
        const nextStatus: OrderStatus = allItemsRefunded ? "direfund" : "direfund_sebagian";
        const refundCode = `REF-2026-${String(prev.refunds.length + 9).padStart(3, "0")}`;

        const revokedLicenseIds = new Set<string>();
        const stornoEntries: RoyaltyLedgerEntry[] = [];

        const nextItems = order.items.map((item, idx) => {
          if (!targetIds.has(item.id) || item.refunded) return item;
          if (item.license?.id) revokedLicenseIds.add(item.license.id);
          const book = prev.books.find((b) => b.slug === item.slug);
          if (book) {
            const rate = item.jenis === "fisik" ? book.royaltyRate.cetak : book.royaltyRate.digital;
            const stornoAmt = calculateRoyaltyAmount(item.price, item.qty, rate);
            if (stornoAmt > 0) {
              stornoEntries.push({
                id: `RL-ST-${Date.now()}-${idx}`,
                date: prev.todayIso,
                writer: book.author,
                desc: `Storno ${item.qty}× ${item.format} — ${item.title} (${order.code} direfund)`,
                type: "storno",
                amount: -stornoAmt,
                orderCode: order.code,
              });
            }
          }
          return {
            ...item,
            refunded: true,
            ...(item.license
              ? { license: { ...item.license, status: "Nonaktif (direfund)", quotaLeft: 0 } }
              : {}),
          };
        });

        const newRefund: RefundRecord = {
          code: refundCode,
          entityType: "order",
          entity: `Order ${order.code} — ${order.buyer.name}${allItemsRefunded ? "" : " (sebagian)"}`,
          orderCode: order.code,
          amount: input.amount,
          reason: input.reason.trim(),
          status: "Diproses",
          date: prev.todayIso,
        };

        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.code === orderCode
              ? {
                  ...o,
                  status: nextStatus,
                  items: nextItems,
                  refund: {
                    code: refundCode,
                    amount: (o.refund?.amount ?? 0) + input.amount,
                    reason: input.reason.trim(),
                    status: "Diproses",
                  },
                  complaints: o.complaints?.map((c) =>
                    c.status === "terbuka"
                      ? { ...c, status: "ditangani", resolution: "refund" }
                      : c,
                  ),
                }
              : o,
          ),
          licenses: prev.licenses.map((l) =>
            revokedLicenseIds.has(l.id) ? { ...l, active: false, quotaLeft: 0 } : l,
          ),
          royaltyLedger: [...prev.royaltyLedger, ...stornoEntries],
          refunds: [newRefund, ...prev.refunds],
        };
      });
    },
    [],
  );

  const resetLicenseQuota = useCallback((licenseId: string) => {
    setState((prev) => {
      const target = prev.licenses.find((l) => l.id === licenseId);
      if (!target) return prev;
      const maxQ = prev.settings.maxDownloadDigital;
      return {
        ...prev,
        licenses: prev.licenses.map((l) =>
          l.id === licenseId ? { ...l, quotaLeft: maxQ, maxQuota: maxQ, resetRequested: false } : l,
        ),
        orders: prev.orders.map((o) =>
          o.code === target.orderCode
            ? {
                ...o,
                items: o.items.map((item) =>
                  item.license?.id === licenseId
                    ? { ...item, license: { ...item.license, quotaLeft: maxQ } }
                    : item,
                ),
              }
            : o,
        ),
      };
    });
  }, []);

  const generatePayoutsForPeriod = useCallback(
    (periodYYYYMM: string): { created: number; rolledOver: number } => {
      const writers = Array.from(new Set(state.royaltyLedger.map((r) => r.writer)));
      let created = 0;
      let rolledOver = 0;
      const newRecords: PayoutRecord[] = [];

      for (const writer of writers) {
        const alreadyExists = state.payouts.some(
          (p) => p.period === periodYYYYMM && p.writer === writer,
        );
        if (alreadyExists) continue;

        const balance = state.royaltyLedger
          .filter((e) => e.writer === writer && isEntryWithinPeriodCutoff(e.date, periodYYYYMM))
          .reduce((s, e) => s + e.amount, 0);

        const profile = state.authorProfiles.find((a) => a.name === writer);
        const bankLabel = profile?.bankNumber
          ? `${profile.bankName} ${profile.bankNumber} a.n. ${profile.bankHolder}`
          : "Rekening belum lengkap";

        if (balance < state.settings.minPayout || !profile?.bankVerified || !profile.bankNumber) {
          if (balance > 0) {
            rolledOver += 1;
            newRecords.push({
              id: `PAY-${periodYYYYMM.replace("-", "")}-${slugify(writer).toUpperCase()}`,
              period: periodYYYYMM,
              writer,
              balance,
              tax: 0,
              net: balance,
              bank: bankLabel,
              status: "Rolled over",
              rolloverReason:
                balance < state.settings.minPayout
                  ? `Saldo di bawah minimum payout (${state.settings.minPayout.toLocaleString("id-ID")}).`
                  : "Rekening penulis belum lengkap / belum terverifikasi admin.",
            });
          }
          continue;
        }

        const { gross, tax, net } = calculatePayoutNet(balance, state.settings.taxRate);
        created += 1;
        newRecords.push({
          id: `PAY-${periodYYYYMM.replace("-", "")}-${slugify(writer).toUpperCase()}`,
          period: periodYYYYMM,
          writer,
          balance: gross,
          tax,
          net,
          bank: bankLabel,
          status: "Menunggu transfer",
        });
      }

      if (newRecords.length > 0) {
        setState((prev) => ({ ...prev, payouts: [...newRecords, ...prev.payouts] }));
      }
      return { created, rolledOver };
    },
    [state.royaltyLedger, state.payouts, state.authorProfiles, state.settings],
  );

  const markPayoutPaid = useCallback((payoutId: string, proofFile: string) => {
    setState((prev) => {
      const target = prev.payouts.find((p) => p.id === payoutId);
      if (!target || target.status !== "Menunggu transfer") return prev;
      const ledgerEntry: RoyaltyLedgerEntry = {
        id: `RL-PAY-${Date.now()}`,
        date: prev.todayIso,
        writer: target.writer,
        desc: `Payout periode ${target.period}${target.tax > 0 ? ` (pajak Rp${target.tax.toLocaleString("id-ID")})` : ""}`,
        type: "payout",
        amount: -target.balance,
        payoutId: target.id,
      };
      return {
        ...prev,
        payouts: prev.payouts.map((p) =>
          p.id === payoutId ? { ...p, status: "Dibayar", paidAt: prev.todayIso, proofFile } : p,
        ),
        royaltyLedger: [...prev.royaltyLedger, ledgerEntry],
      };
    });
  }, []);

  const markPayoutRolledOver = useCallback((payoutId: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      payouts: prev.payouts.map((p) =>
        p.id === payoutId ? { ...p, status: "Rolled over", rolloverReason: reason.trim() } : p,
      ),
    }));
  }, []);

  const completeRefund = useCallback((refundCode: string, proofFile: string) => {
    setState((prev) => {
      const target = prev.refunds.find((r) => r.code === refundCode);
      if (!target) return prev;
      return {
        ...prev,
        refunds: prev.refunds.map((r) =>
          r.code === refundCode ? { ...r, status: "Selesai", proofFile } : r,
        ),
        orders: target.orderCode
          ? prev.orders.map((o) =>
              o.code === target.orderCode && o.refund
                ? { ...o, refund: { ...o.refund, status: "Selesai" } }
                : o,
            )
          : prev.orders,
        projects: target.projectId
          ? prev.projects.map((p) =>
              p.id === target.projectId && p.rejection
                ? { ...p, rejection: { ...p.rejection, refundStatus: "Selesai (bukti terkirim)" } }
                : p,
            )
          : prev.projects,
      };
    });
  }, []);

  const addManualLedgerAdjustment = useCallback((writer: string, amount: number, desc: string) => {
    setState((prev) => ({
      ...prev,
      royaltyLedger: [
        ...prev.royaltyLedger,
        {
          id: `RL-ADJ-${Date.now()}`,
          date: prev.todayIso,
          writer,
          desc: desc.trim(),
          type: "penyesuaian" as RoyaltyLedgerType,
          amount,
        },
      ],
    }));
  }, []);

  const verifyAuthorBank = useCallback((writerName: string, verified: boolean) => {
    setState((prev) => ({
      ...prev,
      authorProfiles: prev.authorProfiles.map((a) =>
        a.name === writerName
          ? {
              ...a,
              bankVerified: verified,
              pendingReviewNote: verified ? undefined : a.pendingReviewNote,
            }
          : a,
      ),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<PlatformSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      state,
      resetDemoData,
      setActiveReaderName,
      setActiveAuthorName,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      createOrder,
      extendOrderDeadline,
      cancelOrder,
      reorderFromOrder,
      submitOrderPaymentProof,
      confirmOrderReceived,
      submitOrderComplaint,
      downloadLicense,
      requestQuotaReset,
      createProjectSubmission,
      replaceProjectDraft,
      cancelProject,
      submitProjectPaymentProof,
      submitScopeInvoiceProof,
      approveProjectStage,
      requestProjectRevision,
      addThreadMessage,
      updateAuthorProfile,
      markNotificationRead,
      verifyPayment,
      rejectPayment,
      toggleKurasiCheck,
      approveKurasi,
      rejectKurasiWithRefund,
      uploadStageResult,
      createScopeChangeInvoice,
      updateIsbnRecord,
      ensurePrepublishListing,
      markIsbnSubmitted,
      markIsbnIssuedAndReady,
      saveBook,
      publishProjectToStore,
      toggleOrderItemPrinted,
      advanceOrderStatus,
      createOrderShipment,
      markOrderCompleted,
      createReplacementShipment,
      createOrderRefund,
      resetLicenseQuota,
      generatePayoutsForPeriod,
      markPayoutPaid,
      markPayoutRolledOver,
      completeRefund,
      addManualLedgerAdjustment,
      verifyAuthorBank,
      updateSettings,
    }),
    [
      state,
      resetDemoData,
      setActiveReaderName,
      setActiveAuthorName,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      createOrder,
      extendOrderDeadline,
      cancelOrder,
      reorderFromOrder,
      submitOrderPaymentProof,
      confirmOrderReceived,
      submitOrderComplaint,
      downloadLicense,
      requestQuotaReset,
      createProjectSubmission,
      replaceProjectDraft,
      cancelProject,
      submitProjectPaymentProof,
      submitScopeInvoiceProof,
      approveProjectStage,
      requestProjectRevision,
      addThreadMessage,
      updateAuthorProfile,
      markNotificationRead,
      verifyPayment,
      rejectPayment,
      toggleKurasiCheck,
      approveKurasi,
      rejectKurasiWithRefund,
      uploadStageResult,
      createScopeChangeInvoice,
      updateIsbnRecord,
      ensurePrepublishListing,
      markIsbnSubmitted,
      markIsbnIssuedAndReady,
      saveBook,
      publishProjectToStore,
      toggleOrderItemPrinted,
      advanceOrderStatus,
      createOrderShipment,
      markOrderCompleted,
      createReplacementShipment,
      createOrderRefund,
      resetLicenseQuota,
      generatePayoutsForPeriod,
      markPayoutPaid,
      markPayoutRolledOver,
      completeRefund,
      addManualLedgerAdjustment,
      verifyAuthorBank,
      updateSettings,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error("useAppStore harus dipanggil di dalam AppStoreProvider.");
  }
  return ctx;
}
