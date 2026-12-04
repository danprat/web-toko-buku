// Store klien: state diambil dari server (React Query), aksi memanggil server functions
// lalu invalidate. Keranjang tetap client-side (docs/06: tidak ada tabel keranjang).
// Persona demo & localStorage persistence dihapus — identitas dari session nyata.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import type {
  AdminOrder,
  IsbnRecord,
  OrderStatus,
  PayoutRecord,
  RefundRecord,
  VerificationItem,
} from "@/lib/admin-data";
import type { AppNotification } from "@/lib/domain/enums";
import type { AuthorProfile, AuthorProject, RoyaltyLedgerEntry } from "@/lib/author-data";
import type {
  Book,
  BookFormatName,
  DigitalLicense,
  PlatformSettingsLike,
  SessionUserLike,
} from "@/lib/store/settings-like";
import {
  getCatalog,
  getAuthorState,
  getAdminState,
  getReaderState,
  type PublicCatalog,
} from "@/functions/api/state";
import {
  advanceOrderStatus as _advanceOrderStatus,
  cancelOrder as _cancelOrder,
  confirmOrderReceived as _confirmOrderReceived,
  createOrder as _createOrder,
  createOrderRefund as _createOrderRefund,
  createOrderShipment as _createOrderShipment,
  createReplacementShipment as _createReplacementShipment,
  requestLicenseDownload as _requestLicenseDownload,
  extendOrderDeadline as _extendOrderDeadline,
  markOrderCompleted as _markOrderCompleted,
  requestQuotaReset as _requestQuotaReset,
  resetLicenseQuota as _resetLicenseQuota,
  submitOrderComplaint as _submitOrderComplaint,
  submitOrderPaymentProof as _submitOrderPaymentProof,
  toggleOrderItemPrinted as _toggleOrderItemPrinted,
  updateReplacementShipment as _updateReplacementShipment,
} from "@/functions/api/orders";
import {
  addThreadMessage as _addThreadMessage,
  approveProjectStage as _approveProjectStage,
  approveKurasi as _approveKurasi,
  cancelProject as _cancelProject,
  createProjectSubmission as _createProjectSubmission,
  createScopeChangeInvoice as _createScopeChangeInvoice,
  ensurePrepublishListing as _ensurePrepublishListing,
  markIsbnIssuedAndReady as _markIsbnIssuedAndReady,
  markIsbnSubmitted as _markIsbnSubmitted,
  rejectKurasiWithRefund as _rejectKurasiWithRefund,
  replaceProjectDraft as _replaceProjectDraft,
  requestProjectRevision as _requestProjectRevision,
  submitProjectPaymentProof as _submitProjectPaymentProof,
  submitScopeInvoiceProof as _submitScopeInvoiceProof,
  toggleKurasiCheck as _toggleKurasiCheck,
  updateAuthorProfile as _updateAuthorProfile,
  updateIsbnRecord as _updateIsbnRecord,
  uploadStageResult as _uploadStageResult,
} from "@/functions/api/projects";
import {
  rejectPayment as _rejectPayment,
  verifyPayment as _verifyPayment,
} from "@/functions/api/verifications";
import {
  addManualLedgerAdjustment as _addManualLedgerAdjustment,
  completeRefund as _completeRefund,
  generatePayoutsForPeriod as _generatePayoutsForPeriod,
  markPayoutPaid as _markPayoutPaid,
  markPayoutRolledOver as _markPayoutRolledOver,
  verifyAuthorBank as _verifyAuthorBank,
} from "@/functions/api/finance";
import { markNotificationRead as _markNotificationRead } from "@/functions/api/notifications";
import {
  deleteAddOn as _deleteAddOn,
  deleteBankAccount as _deleteBankAccount,
  deletePackage as _deletePackage,
  deleteQrisSetting as _deleteQrisSetting,
  publishProjectToStore as _publishProjectToStore,
  reorderPackages as _reorderPackages,
  saveBook as _saveBook,
  saveQrisSetting as _saveQrisSetting,
  uploadBookMaster as _uploadBookMaster,
  uploadBookCovers as _uploadBookCovers,
  saveCoverGallery as _saveCoverGallery,
  syncAddOns as _syncAddOns,
  syncBankAccounts as _syncBankAccounts,
  syncPackages as _syncPackages,
  updatePlatformSettings as _updatePlatformSettings,
  upsertAddOn as _upsertAddOn,
  upsertBankAccount as _upsertBankAccount,
  upsertPackage as _upsertPackage,
} from "@/functions/api/store-admin";

// Server functions di TanStack Start dipanggil dengan ({ data }) — bungkus sekali
// di sini supaya seluruh call site tetap memanggil fungsi dengan argumen biasa.
function withData<F extends (opts: { data: unknown }) => unknown>(
  fn: F,
): F extends (opts: { data: infer D }) => Promise<infer R> ? (data: D) => Promise<R> : never {
  return ((data: unknown) => fn({ data })) as never;
}

const createOrder = withData(_createOrder);
const extendOrderDeadline = withData(_extendOrderDeadline);
const cancelOrder = withData(_cancelOrder);
const submitOrderPaymentProof = withData(_submitOrderPaymentProof);
const confirmOrderReceived = withData(_confirmOrderReceived);
const submitOrderComplaint = withData(_submitOrderComplaint);
const requestLicenseDownload = withData(_requestLicenseDownload);
const requestQuotaReset = withData(_requestQuotaReset);
const toggleOrderItemPrinted = withData(_toggleOrderItemPrinted);
const advanceOrderStatus = withData(_advanceOrderStatus);
const createOrderShipment = withData(_createOrderShipment);
const markOrderCompleted = withData(_markOrderCompleted);
const createReplacementShipment = withData(_createReplacementShipment);
const updateReplacementShipment = withData(_updateReplacementShipment);
const createOrderRefund = withData(_createOrderRefund);
const resetLicenseQuota = withData(_resetLicenseQuota);
const addThreadMessage = withData(_addThreadMessage);
const approveProjectStage = withData(_approveProjectStage);
const approveKurasi = withData(_approveKurasi);
const cancelProject = withData(_cancelProject);
const createProjectSubmission = withData(_createProjectSubmission);
const createScopeChangeInvoice = withData(_createScopeChangeInvoice);
const ensurePrepublishListing = withData(_ensurePrepublishListing);
const markIsbnIssuedAndReady = withData(_markIsbnIssuedAndReady);
const markIsbnSubmitted = withData(_markIsbnSubmitted);
const rejectKurasiWithRefund = withData(_rejectKurasiWithRefund);
const replaceProjectDraft = withData(_replaceProjectDraft);
const requestProjectRevision = withData(_requestProjectRevision);
const submitProjectPaymentProof = withData(_submitProjectPaymentProof);
const submitScopeInvoiceProof = withData(_submitScopeInvoiceProof);
const toggleKurasiCheck = withData(_toggleKurasiCheck);
const updateAuthorProfile = withData(_updateAuthorProfile);
const updateIsbnRecord = withData(_updateIsbnRecord);
const uploadStageResult = withData(_uploadStageResult);
const rejectPayment = withData(_rejectPayment);
const verifyPayment = withData(_verifyPayment);
const addManualLedgerAdjustment = withData(_addManualLedgerAdjustment);
const completeRefund = withData(_completeRefund);
const generatePayoutsForPeriod = withData(_generatePayoutsForPeriod);
const markPayoutPaid = withData(_markPayoutPaid);
const markPayoutRolledOver = withData(_markPayoutRolledOver);
const verifyAuthorBank = withData(_verifyAuthorBank);
const markNotificationRead = withData(_markNotificationRead);
const publishProjectToStore = withData(_publishProjectToStore);
const saveBook = withData(_saveBook);
const uploadBookMaster = withData(_uploadBookMaster);
const uploadBookCovers = withData(_uploadBookCovers);
const saveCoverGallery = withData(_saveCoverGallery);
const syncAddOns = withData(_syncAddOns);
const upsertAddOn = withData(_upsertAddOn);
const deleteAddOn = withData(_deleteAddOn);
const syncBankAccounts = withData(_syncBankAccounts);
const upsertBankAccount = withData(_upsertBankAccount);
const deleteBankAccount = withData(_deleteBankAccount);
const saveQrisSetting = withData(_saveQrisSetting);
const syncPackages = withData(_syncPackages);
const upsertPackage = withData(_upsertPackage);
const reorderPackages = withData(_reorderPackages);
const deletePackage = withData(_deletePackage);
const updatePlatformSettings = withData(_updatePlatformSettings);

export type CartItem = {
  slug: string;
  format: BookFormatName;
  price: number;
  qty: number;
  physical: boolean;
};

export type ProofPayload = {
  senderName: string;
  senderBank: string;
  targetAccount: string;
  transferDate: string;
  senderNote: string;
  nominal: number;
};

export type AppState = {
  user: SessionUserLike | null;
  cart: CartItem[];
  books: Book[];
  salesCountBySlug: Record<string, number>;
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
  settings: PlatformSettingsLike;
};

type AppStoreContextValue = {
  state: AppState;
  ready: boolean;

  // Cart
  addToCart: (slug: string, format: BookFormatName) => { ok: boolean; message: string };
  updateCartQty: (slug: string, format: BookFormatName, delta: number) => void;
  removeFromCart: (slug: string, format: BookFormatName) => void;
  clearCart: () => void;
  setCart: (items: CartItem[]) => void;

  // Reader orders & library
  createOrder: (input: {
    address?: { full: string; kecamatan: string; kota: string; postal: string };
    recipientName?: string;
    recipientPhone?: string;
    courier?: string;
    shippingCost: number;
  }) => Promise<{ ok: boolean; message: string; order?: AdminOrder }>;
  extendOrderDeadline: (orderCode: string) => Promise<{ ok: boolean; message: string }>;
  cancelOrder: (orderCode: string) => Promise<{ ok: boolean; message: string }>;
  reorderFromOrder: (orderCode: string) => void;
  submitOrderPaymentProof: (
    orderCode: string,
    payload: ProofPayload,
    file: File,
  ) => Promise<{ ok: boolean; message: string }>;
  confirmOrderReceived: (orderCode: string) => Promise<{ ok: boolean; message: string }>;
  submitOrderComplaint: (
    orderCode: string,
    itemIds: string[],
    reason: string,
  ) => Promise<{ ok: boolean; message: string }>;
  downloadLicense: (
    licenseId: string,
  ) => Promise<{ ok: boolean; message?: string; quotaLeft: number }>;
  requestQuotaReset: (licenseId: string) => Promise<{ ok: boolean; message: string }>;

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
    draftFile: File;
    notes?: string | undefined;
  }) => Promise<{ ok: boolean; message: string; projectId?: string }>;
  replaceProjectDraft: (projectId: string, file: File) => Promise<{ ok: boolean; message: string }>;
  cancelProject: (projectId: string) => Promise<{ ok: boolean; message: string }>;
  submitProjectPaymentProof: (
    projectId: string,
    payload: ProofPayload,
    file: File,
  ) => Promise<{ ok: boolean; message: string }>;
  submitScopeInvoiceProof: (
    projectId: string,
    invoiceCode: string,
    payload: ProofPayload,
    file: File,
  ) => Promise<{ ok: boolean; message: string }>;
  approveProjectStage: (
    projectId: string,
    options?: { chosenCoverId?: string },
  ) => Promise<{ ok: boolean; message: string }>;
  requestProjectRevision: (
    projectId: string,
    text: string,
    file?: File,
  ) => Promise<{ ok: boolean; message: string }>;
  addThreadMessage: (
    projectId: string,
    role: "admin" | "penulis",
    text: string,
    file?: File,
  ) => Promise<{ ok: boolean; message: string }>;
  updateAuthorProfile: (profile: {
    namaLengkapKtp: string;
    nik: string;
    phone?: string;
    alamat: string;
    shippingAddress: { full: string; kecamatan: string; kota: string; postal: string };
    bankName: string;
    bankNumber: string;
    bankHolder: string;
  }) => Promise<{ ok: boolean; message: string }>;
  markNotificationRead: (id: string) => Promise<void>;

  // Admin verification
  verifyPayment: (verificationId: string) => Promise<{ ok: boolean; message: string }>;
  rejectPayment: (
    verificationId: string,
    reason: string,
  ) => Promise<{ ok: boolean; message: string; voided: boolean; attempt: number }>;

  // Admin projects & ISBN
  toggleKurasiCheck: (
    projectId: string,
    index: number,
    done: boolean,
  ) => Promise<{ ok: boolean; message: string }>;
  approveKurasi: (projectId: string) => Promise<{ ok: boolean; message: string }>;
  rejectKurasiWithRefund: (
    projectId: string,
    reason: string,
  ) => Promise<{ ok: boolean; message: string }>;
  uploadStageResult: (
    projectId: string,
    input: {
      file?: File | undefined;
      coverBFile?: File | undefined;
      fileName?: string | undefined;
      adminNote: string;
      coverOptions?:
        | {
            id: string;
            label: string;
            fileName: string;
            size: number | string;
            note?: string | undefined;
          }[]
        | undefined;
    },
  ) => Promise<{ ok: boolean; message: string }>;
  createScopeChangeInvoice: (
    projectId: string,
    input: {
      targetStage: "editing" | "layout_cover" | "proof_cetak";
      description: string;
      amount: number;
    },
  ) => Promise<{ ok: boolean; message: string }>;
  updateIsbnRecord: (
    projectCode: string,
    patch: Partial<IsbnRecord>,
  ) => Promise<{ ok: boolean; message: string }>;
  ensurePrepublishListing: (
    projectId: string,
  ) => Promise<{ ok: boolean; slug?: string; message: string }>;
  markIsbnSubmitted: (projectCode: string) => Promise<{ ok: boolean; message: string }>;
  markIsbnIssuedAndReady: (projectCode: string) => Promise<{ ok: boolean; message: string }>;

  // Admin store
  saveBook: (book: Book, isNew: boolean) => Promise<{ ok: boolean; message: string }>;
  uploadBookMaster: (
    slug: string,
    format: BookFormatName,
    file: File,
  ) => Promise<{ ok: boolean; message: string; key?: string }>;
  uploadBookCovers: (
    slug: string,
    files: File[],
  ) => Promise<{ ok: boolean; message: string; urls?: string[] }>;
  saveCoverGallery: (
    slug: string,
    gallery: string[],
    utama: string,
  ) => Promise<{ ok: boolean; message: string }>;
  publishProjectToStore: (
    projectId: string,
    book: Book,
  ) => Promise<{ ok: boolean; message: string }>;

  // Admin orders / POD
  toggleOrderItemPrinted: (
    orderCode: string,
    itemId: string,
    printed: boolean,
  ) => Promise<{ ok: boolean; message: string }>;
  advanceOrderStatus: (orderCode: string) => Promise<{ ok: boolean; message: string }>;
  createOrderShipment: (
    orderCode: string,
    courier: string,
  ) => Promise<{ ok: boolean; message: string; resi?: string }>;
  markOrderCompleted: (orderCode: string) => Promise<{ ok: boolean; message: string }>;
  createReplacementShipment: (
    orderCode: string,
    reason: string,
  ) => Promise<{ ok: boolean; message: string }>;
  updateReplacementShipment: (
    replacementCode: string,
    action: "dikemas" | "dikirim" | "selesai",
    courier?: string,
  ) => Promise<{ ok: boolean; message: string; resi?: string }>;
  createOrderRefund: (
    orderCode: string,
    input: { reason: string; amount: number; itemIds: string[] },
  ) => Promise<{ ok: boolean; message: string }>;
  resetLicenseQuota: (licenseId: string) => Promise<{ ok: boolean; message: string }>;

  // Admin finance & settings
  generatePayoutsForPeriod: (
    periodYYYYMM: string,
  ) => Promise<{ ok: boolean; message: string; created: number; rolledOver: number }>;
  markPayoutPaid: (payoutId: string, file?: File) => Promise<{ ok: boolean; message: string }>;
  markPayoutRolledOver: (
    payoutId: string,
    reason: string,
  ) => Promise<{ ok: boolean; message: string }>;
  completeRefund: (refundCode: string, file?: File) => Promise<{ ok: boolean; message: string }>;
  addManualLedgerAdjustment: (
    writer: string,
    amount: number,
    desc: string,
    userId?: string,
  ) => Promise<{ ok: boolean; message: string }>;
  verifyAuthorBank: (
    writer: string,
    verified: boolean,
    userId?: string,
  ) => Promise<{ ok: boolean; message: string }>;
  updateSettings: (
    patch: Partial<PlatformSettingsLike>,
  ) => Promise<{ ok: boolean; message: string }>;
  saveBankAccount: (input: {
    id?: string;
    bank: string;
    number: string;
    holder: string;
    active: boolean;
  }) => Promise<{ ok: boolean; message: string }>;
  deleteBankAccount: (id: string) => Promise<{ ok: boolean; message: string }>;
  saveQrisSetting: (input: {
    file?: File | null;
    payload?: string;
    merchantName: string;
    nmid?: string;
    active: boolean;
  }) => Promise<{ ok: boolean; message: string }>;
  deleteQrisSetting: () => Promise<{ ok: boolean; message: string }>;
  savePackage: (input: {
    originalCode?: string;
    code?: string;
    name: string;
    description: string;
    price: number;
    exemplarCopies: number;
    features: string[];
    includedAddOns: string[];
    royaltyCetak?: number;
    royaltyDigital?: number;
    popular: boolean;
    active: boolean;
  }) => Promise<{ ok: boolean; message: string }>;
  reorderPackages: (codes: string[]) => Promise<{ ok: boolean; message: string }>;
  deletePackage: (code: string) => Promise<{ ok: boolean; message: string }>;
  saveAddOn: (input: {
    id?: string;
    name: string;
    detail: string;
    price: number;
    active: boolean;
  }) => Promise<{ ok: boolean; message: string }>;
  deleteAddOn: (id: string) => Promise<{ ok: boolean; message: string }>;
};

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

const CART_STORAGE_KEY = "ruang-naskah:cart:v1";

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");
  const [cart, setCartState] = useState<CartItem[]>([]);
  const cartHydratedRef = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (i): i is CartItem =>
              Boolean(i) &&
              typeof i === "object" &&
              typeof (i as CartItem).slug === "string" &&
              typeof (i as CartItem).format === "string" &&
              typeof (i as CartItem).price === "number" &&
              typeof (i as CartItem).qty === "number" &&
              typeof (i as CartItem).physical === "boolean",
          );
          if (valid.length > 0) setCartState(valid);
        }
      }
    } catch {
      // abaikan storage tidak tersedia
    }
    cartHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!cartHydratedRef.current) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // abaikan kuota storage penuh
    }
  }, [cart]);

  const catalog = useQuery<PublicCatalog>({
    queryKey: ["catalog"],
    queryFn: () => getCatalog(),
  });
  const reader = useQuery<Awaited<ReturnType<typeof getReaderState>>>({
    queryKey: ["reader"],
    queryFn: () => getReaderState(),
  });
  const author = useQuery<Awaited<ReturnType<typeof getAuthorState>>>({
    queryKey: ["author"],
    queryFn: () => getAuthorState(),
  });
  const admin = useQuery<Awaited<ReturnType<typeof getAdminState>>>({
    queryKey: ["admin"],
    queryFn: () => getAdminState(),
  });

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries();
  }, [queryClient]);

  const settings: PlatformSettingsLike = useMemo(() => {
    const cat = catalog.data;
    const adminSettings = admin.data && "settings" in admin.data ? admin.data.settings : undefined;
    if (isAdminRoute && adminSettings) return adminSettings;
    return {
      packages: cat?.packages ?? [],
      addOns: cat?.addOns ?? [],
      bankAccounts: cat?.bankAccounts ?? [],
      qris: cat?.qris ?? null,
      defaultRoyaltyCetak: cat?.defaultRoyaltyCetak ?? 10,
      defaultRoyaltyDigital: cat?.defaultRoyaltyDigital ?? 40,
      minPayout: cat?.minPayout ?? 100000,
      taxRate: cat?.taxRate ?? 0,
      invoiceExpiryDays: cat?.invoiceExpiryDays ?? 3,
      orderExpiryHours: cat?.orderExpiryHours ?? 48,
      couriers: cat?.couriers ?? { JNE: true, SiCepat: true, "J&T": true, AnterAja: false },
      leadTimeCetak: cat?.leadTimeCetak ?? "3–5 hari kerja",
      maxDownloadDigital: cat?.maxDownloadDigital ?? 3,
      brandName: cat?.brandName ?? "Ruang Naskah",
      supportContact: cat?.supportContact ?? "halo@ruangnaskah.id",
      legalText: cat?.legalText ?? "",
      faqText: cat?.faqText ?? "",
    };
  }, [catalog.data, admin.data, isAdminRoute]);

  const state = useMemo<AppState>(() => {
    const readerData =
      reader.data && "user" in reader.data && reader.data.user ? reader.data : null;
    const authorData =
      author.data && "user" in author.data && author.data.user ? author.data : null;
    const adminData = admin.data && "user" in admin.data && admin.data.user ? admin.data : null;
    return {
      user: readerData?.user ?? adminData?.user ?? authorData?.user ?? null,
      cart,
      books: isAdminRoute && adminData ? adminData.books : (catalog.data?.books ?? []),
      salesCountBySlug: catalog.data?.salesCountBySlug ?? {},
      projects: isAdminRoute ? (adminData?.projects ?? []) : (authorData?.projects ?? []),
      orders: isAdminRoute ? (adminData?.orders ?? []) : (readerData?.orders ?? []),
      verifications: adminData?.verifications ?? [],
      licenses: isAdminRoute ? (adminData?.licenses ?? []) : (readerData?.licenses ?? []),
      isbnRecords: adminData?.isbnRecords ?? [],
      royaltyLedger: isAdminRoute ? (adminData?.ledger ?? []) : (authorData?.ledger ?? []),
      payouts: isAdminRoute ? (adminData?.payouts ?? []) : (authorData?.payouts ?? []),
      refunds: adminData?.refunds ?? [],
      authorProfiles: isAdminRoute
        ? (adminData?.authorProfiles ?? [])
        : authorData?.profile
          ? [authorData.profile]
          : [],
      notifications: isAdminRoute
        ? (adminData?.notifications ?? [])
        : (authorData?.notifications ?? readerData?.notifications ?? []),
      settings,
    };
  }, [catalog.data, reader.data, author.data, admin.data, cart, settings, isAdminRoute]);

  const ready = catalog.isSuccess;

  // ---------- keranjang (client-side) ----------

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
          (lic) => lic.slug === slug && lic.format === format && lic.active,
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

      setCartState((prev) => {
        const existing = prev.find((item) => item.slug === slug && item.format === format);
        if (existing) {
          return prev.map((item) =>
            item.slug === slug && item.format === format
              ? { ...item, qty: Math.min(9, item.qty + 1), price: unitPrice }
              : item,
          );
        }
        return [...prev, { slug, format, price: unitPrice, qty: 1, physical }];
      });

      return { ok: true, message: `${book.title} (${format}) ditambahkan ke keranjang.` };
    },
    [state.books, state.cart, state.licenses],
  );

  const updateCartQty = useCallback((slug: string, format: BookFormatName, delta: number) => {
    setCartState((prev) =>
      prev.map((item) =>
        item.slug === slug && item.format === format && item.physical
          ? { ...item, qty: Math.max(1, Math.min(9, item.qty + delta)) }
          : item,
      ),
    );
  }, []);

  const removeFromCart = useCallback((slug: string, format: BookFormatName) => {
    setCartState((prev) => prev.filter((item) => !(item.slug === slug && item.format === format)));
  }, []);

  const clearCart = useCallback(() => setCartState([]), []);
  const setCart = useCallback((items: CartItem[]) => setCartState(items), []);

  const reorderFromOrder = useCallback(
    (orderCode: string) => {
      const order = state.orders.find((o) => o.code.toUpperCase() === orderCode.toUpperCase());
      if (!order) return;
      setCartState(
        order.items.map((item) => ({
          slug: item.slug,
          format: item.format,
          price: item.price,
          qty: item.qty,
          physical: item.jenis === "fisik",
        })),
      );
    },
    [state.orders],
  );

  // ---------- aksi server (pembaca) ----------

  const createOrderAction = useCallback(
    async (input: {
      address?: { full: string; kecamatan: string; kota: string; postal: string };
      recipientName?: string;
      recipientPhone?: string;
      courier?: string;
      shippingCost: number;
    }) => {
      const result = await createOrder({
        items: state.cart.map((i) => ({ slug: i.slug, format: i.format, qty: i.qty })),
        ...(input.address ? { address: input.address } : {}),
        ...(input.recipientName ? { recipientName: input.recipientName } : {}),
        ...(input.recipientPhone ? { recipientPhone: input.recipientPhone } : {}),
        ...(input.courier ? { courier: input.courier } : {}),
        shippingCost: input.shippingCost,
      });
      if (result.ok) {
        setCartState([]);
        await invalidate();
      }
      return {
        ok: result.ok,
        message: result.message ?? "",
        ...(result.order ? { order: result.order } : {}),
      };
    },
    [state.cart, invalidate],
  );

  const extendOrderDeadlineAction = useCallback(
    async (orderCode: string) => {
      const result = await extendOrderDeadline({ orderCode });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const cancelOrderAction = useCallback(
    async (orderCode: string) => {
      const result = await cancelOrder({ orderCode });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const submitOrderPaymentProofAction = useCallback(
    async (orderCode: string, payload: ProofPayload, file: File) => {
      const fd = new FormData();
      fd.set("orderCode", orderCode);
      fd.set("file", file);
      fd.set("senderName", payload.senderName);
      fd.set("senderBank", payload.senderBank);
      fd.set("targetAccount", payload.targetAccount);
      fd.set("transferDate", payload.transferDate);
      fd.set("senderNote", payload.senderNote);
      fd.set("nominal", String(payload.nominal));
      const result = await submitOrderPaymentProof(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const confirmOrderReceivedAction = useCallback(
    async (orderCode: string) => {
      const result = await confirmOrderReceived({ orderCode });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const submitOrderComplaintAction = useCallback(
    async (orderCode: string, itemIds: string[], reason: string) => {
      const result = await submitOrderComplaint({ orderCode, itemIds, reason });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const downloadLicenseAction = useCallback(
    async (licenseId: string): Promise<{ ok: boolean; message?: string; quotaLeft: number }> => {
      const result = await requestLicenseDownload({ licenseId });
      if (!result.ok || !result.url) {
        return { ok: false, message: result.message ?? "Gagal mengunduh.", quotaLeft: 0 };
      }
      // Navigasi ke tautan token: file di-streaming Worker dari R2 (tanpa base64/Blob).
      window.location.assign(result.url);
      await invalidate();
      return { ok: true, quotaLeft: result.quotaLeft ?? 0 };
    },
    [invalidate],
  );

  const requestQuotaResetAction = useCallback(
    async (licenseId: string) => {
      const result = await requestQuotaReset({ licenseId });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  // ---------- aksi penulis ----------

  const createProjectAction = useCallback(
    async (input: Parameters<AppStoreContextValue["createProjectSubmission"]>[0]) => {
      const fd = new FormData();
      fd.set("packageName", input.packageName);
      fd.set("addOns", JSON.stringify(input.addOns));
      fd.set("title", input.title);
      fd.set("penName", input.penName);
      fd.set("category", input.category);
      fd.set("synopsis", input.synopsis);
      fd.set("targetReader", input.targetReader);
      if (input.estimatedPages) fd.set("estimatedPages", String(input.estimatedPages));
      if (input.estimatedWords) fd.set("estimatedWords", String(input.estimatedWords));
      if (input.notes) fd.set("notes", input.notes);
      fd.set("draft", input.draftFile);
      const result = await createProjectSubmission(fd);
      await invalidate();
      return {
        ok: result.ok,
        message: result.message ?? "",
        ...(result.projectId ? { projectId: result.projectId } : {}),
      };
    },
    [invalidate],
  );

  const replaceProjectDraftAction = useCallback(
    async (projectId: string, file: File) => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("file", file);
      const result = await replaceProjectDraft(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const cancelProjectAction = useCallback(
    async (projectId: string) => {
      const result = await cancelProject({ projectId });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const submitProjectPaymentProofAction = useCallback(
    async (projectId: string, payload: ProofPayload, file: File) => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("file", file);
      fd.set("senderName", payload.senderName);
      fd.set("senderBank", payload.senderBank);
      fd.set("targetAccount", payload.targetAccount);
      fd.set("transferDate", payload.transferDate);
      fd.set("senderNote", payload.senderNote);
      fd.set("nominal", String(payload.nominal));
      const result = await submitProjectPaymentProof(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const submitScopeInvoiceProofAction = useCallback(
    async (projectId: string, invoiceCode: string, payload: ProofPayload, file: File) => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("invoiceCode", invoiceCode);
      fd.set("file", file);
      fd.set("senderName", payload.senderName);
      fd.set("senderBank", payload.senderBank);
      fd.set("targetAccount", payload.targetAccount);
      fd.set("transferDate", payload.transferDate);
      fd.set("senderNote", payload.senderNote);
      fd.set("nominal", String(payload.nominal));
      const result = await submitScopeInvoiceProof(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const approveProjectStageAction = useCallback(
    async (projectId: string, options?: { chosenCoverId?: string }) => {
      const result = await approveProjectStage({
        projectId,
        ...(options?.chosenCoverId ? { chosenCoverId: options.chosenCoverId } : {}),
      });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const requestProjectRevisionAction = useCallback(
    async (projectId: string, text: string, file?: File) => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("text", text);
      if (file) fd.set("file", file);
      const result = await requestProjectRevision(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const addThreadMessageAction = useCallback(
    async (projectId: string, role: "admin" | "penulis", text: string, file?: File) => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("text", text);
      if (file) fd.set("file", file);
      const result = await addThreadMessage(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const updateAuthorProfileAction = useCallback(
    async (profile: Parameters<AppStoreContextValue["updateAuthorProfile"]>[0]) => {
      const result = await updateAuthorProfile(profile);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const markNotificationReadAction = useCallback(
    async (id: string) => {
      await markNotificationRead({ id });
      await invalidate();
    },
    [invalidate],
  );

  // ---------- aksi admin ----------

  const verifyPaymentAction = useCallback(
    async (verificationId: string) => {
      const result = await verifyPayment({ verificationId });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const rejectPaymentAction = useCallback(
    async (verificationId: string, reason: string) => {
      const result = await rejectPayment({ verificationId, reason });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const toggleKurasiCheckAction = useCallback(
    async (projectId: string, index: number, done: boolean) => {
      const result = await toggleKurasiCheck({ projectId, index, done });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const approveKurasiAction = useCallback(
    async (projectId: string) => {
      const result = await approveKurasi({ projectId });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const rejectKurasiWithRefundAction = useCallback(
    async (projectId: string, reason: string) => {
      const result = await rejectKurasiWithRefund({ projectId, reason });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const uploadStageResultAction = useCallback(
    async (
      projectId: string,
      input: {
        file?: File | undefined;
        coverBFile?: File | undefined;
        fileName?: string | undefined;
        adminNote: string;
        coverOptions?:
          | {
              id: string;
              label: string;
              fileName: string;
              size: number | string;
              note?: string | undefined;
            }[]
          | undefined;
      },
    ) => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("adminNote", input.adminNote);
      fd.set("coverOptions", JSON.stringify(input.coverOptions ?? []));
      if (input.file) fd.set("file", input.file);
      if (input.coverBFile) fd.set("coverBFile", input.coverBFile);
      if (input.fileName) fd.set("fileName", input.fileName);
      const result = await uploadStageResult(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const createScopeChangeInvoiceAction = useCallback(
    async (
      projectId: string,
      input: {
        targetStage: "editing" | "layout_cover" | "proof_cetak";
        description: string;
        amount: number;
      },
    ) => {
      const result = await createScopeChangeInvoice({ projectId, ...input });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const updateIsbnRecordAction = useCallback(
    async (projectCode: string, patch: Partial<IsbnRecord>) => {
      const result = await updateIsbnRecord({
        projectCode,
        ...(patch.isbnCetak !== undefined ? { isbnCetak: patch.isbnCetak } : {}),
        ...(patch.isbnDigital !== undefined ? { isbnDigital: patch.isbnDigital } : {}),
        ...(patch.legal?.depositEksemplar !== undefined
          ? { depositEksemplar: patch.legal.depositEksemplar }
          : {}),
        ...(patch.legal?.haki !== undefined ? { haki: patch.legal.haki } : {}),
      });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const ensurePrepublishListingAction = useCallback(
    async (projectId: string) => {
      const result = await ensurePrepublishListing({ projectId });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const markIsbnSubmittedAction = useCallback(
    async (projectCode: string) => {
      const result = await markIsbnSubmitted({ projectCode });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const markIsbnIssuedAndReadyAction = useCallback(
    async (projectCode: string) => {
      const result = await markIsbnIssuedAndReady({ projectCode });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const saveBookAction = useCallback(
    async (book: Book, isNew: boolean) => {
      const result = await saveBook({ isNew, book });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const uploadBookMasterAction = useCallback(
    async (slug: string, format: BookFormatName, file: File) => {
      const fd = new FormData();
      fd.set("slug", slug);
      fd.set("format", format);
      fd.set("file", file);
      const result = await uploadBookMaster(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const uploadBookCoversAction = useCallback(
    async (slug: string, files: File[]) => {
      const fd = new FormData();
      fd.set("slug", slug);
      for (const f of files) fd.append("files", f);
      const result = await uploadBookCovers(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const saveCoverGalleryAction = useCallback(
    async (slug: string, gallery: string[], utama: string) => {
      const result = await saveCoverGallery({ slug, gallery, utama });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const publishProjectToStoreAction = useCallback(
    async (projectId: string, book: Book) => {
      const result = await publishProjectToStore({
        isNew: false,
        book: { ...book, proyekId: book.proyekId ?? projectId },
      });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const toggleOrderItemPrintedAction = useCallback(
    async (orderCode: string, itemId: string, printed: boolean) => {
      const result = await toggleOrderItemPrinted({ orderCode, itemId, printed });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const advanceOrderStatusAction = useCallback(
    async (orderCode: string) => {
      const result = await advanceOrderStatus({ orderCode });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const createOrderShipmentAction = useCallback(
    async (orderCode: string, courier: string) => {
      const result = await createOrderShipment({ orderCode, courier });
      await invalidate();
      return {
        ok: result.ok,
        message: result.message ?? "",
        ...(result.resi ? { resi: result.resi } : {}),
      };
    },
    [invalidate],
  );

  const markOrderCompletedAction = useCallback(
    async (orderCode: string) => {
      const result = await markOrderCompleted({ orderCode });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const createReplacementShipmentAction = useCallback(
    async (orderCode: string, reason: string) => {
      const result = await createReplacementShipment({ orderCode, reason });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const updateReplacementShipmentAction = useCallback(
    async (
      replacementCode: string,
      action: "dikemas" | "dikirim" | "selesai",
      courier?: string,
    ) => {
      const result = await updateReplacementShipment({
        replacementCode,
        action,
        ...(courier ? { courier } : {}),
      });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const createOrderRefundAction = useCallback(
    async (orderCode: string, input: { reason: string; amount: number; itemIds: string[] }) => {
      const result = await createOrderRefund({ orderCode, ...input });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const resetLicenseQuotaAction = useCallback(
    async (licenseId: string) => {
      const result = await resetLicenseQuota({ licenseId });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const generatePayoutsAction = useCallback(
    async (periodYYYYMM: string) => {
      const result = await generatePayoutsForPeriod({ period: periodYYYYMM });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const markPayoutPaidAction = useCallback(
    async (payoutId: string, file?: File) => {
      const fd = new FormData();
      fd.set("payoutId", payoutId);
      if (file) fd.set("file", file);
      const result = await markPayoutPaid(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const markPayoutRolledOverAction = useCallback(
    async (payoutId: string, reason: string) => {
      const result = await markPayoutRolledOver({ payoutId, reason });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const completeRefundAction = useCallback(
    async (refundCode: string, file?: File) => {
      const fd = new FormData();
      fd.set("refundCode", refundCode);
      if (file) fd.set("file", file);
      const result = await completeRefund(fd);
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const addManualLedgerAdjustmentAction = useCallback(
    async (writer: string, amount: number, desc: string, userId?: string) => {
      const result = await addManualLedgerAdjustment({
        writerName: writer,
        ...(userId ? { userId } : {}),
        amount,
        desc,
      });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const verifyAuthorBankAction = useCallback(
    async (writer: string, verified: boolean, userId?: string) => {
      const result = await verifyAuthorBank({
        writerName: writer,
        ...(userId ? { userId } : {}),
        verified,
      });
      await invalidate();
      return result;
    },
    [invalidate],
  );

  const updateSettingsAction = useCallback(
    async (patch: Partial<PlatformSettingsLike>) => {
      const { packages, addOns, bankAccounts, qris: _qris, ...scalars } = patch;
      if (Object.keys(scalars).length > 0) {
        const res = await updatePlatformSettings(scalars as Record<string, unknown>);
        if (!res.ok) return { ok: false as const, message: res.message };
      }
      if (packages) {
        const res = await syncPackages(packages);
        if (!res.ok) return { ok: false as const, message: res.message };
      }
      if (addOns) {
        const res = await syncAddOns(addOns);
        if (!res.ok) return { ok: false as const, message: res.message };
      }
      if (bankAccounts) {
        const res = await syncBankAccounts(bankAccounts);
        if (!res.ok) return { ok: false as const, message: res.message };
      }
      await invalidate();
      return { ok: true as const, message: "Pengaturan tersimpan." };
    },
    [invalidate],
  );

  const saveBankAccountAction = useCallback(
    async (input: {
      id?: string;
      bank: string;
      number: string;
      holder: string;
      active: boolean;
    }) => {
      const res = await upsertBankAccount(input);
      if (res.ok) await invalidate();
      return res;
    },
    [invalidate],
  );

  const deleteBankAccountAction = useCallback(
    async (id: string) => {
      const res = await deleteBankAccount({ id });
      if (res.ok) await invalidate();
      return res;
    },
    [invalidate],
  );

  const saveQrisSettingAction = useCallback(
    async (input: {
      file?: File | null;
      payload?: string;
      merchantName: string;
      nmid?: string;
      active: boolean;
    }) => {
      const fd = new FormData();
      if (input.file) fd.set("file", input.file);
      if (input.payload) fd.set("payload", input.payload);
      fd.set("merchantName", input.merchantName);
      fd.set("nmid", input.nmid ?? "");
      fd.set("active", String(input.active));
      const res = await saveQrisSetting(fd);
      if (res.ok) await invalidate();
      return { ok: res.ok, message: res.message };
    },
    [invalidate],
  );

  const deleteQrisSettingAction = useCallback(async () => {
    const res = await _deleteQrisSetting();
    if (res.ok) await invalidate();
    return res;
  }, [invalidate]);

  const savePackageAction = useCallback(
    async (input: {
      originalCode?: string;
      code?: string;
      name: string;
      description: string;
      price: number;
      exemplarCopies: number;
      features: string[];
      includedAddOns: string[];
      royaltyCetak?: number;
      royaltyDigital?: number;
      popular: boolean;
      active: boolean;
    }) => {
      const res = await upsertPackage(input);
      if (res.ok) await invalidate();
      return res;
    },
    [invalidate],
  );

  const reorderPackagesAction = useCallback(
    async (codes: string[]) => {
      const res = await reorderPackages({ codes });
      if (res.ok) await invalidate();
      return res;
    },
    [invalidate],
  );

  const deletePackageAction = useCallback(
    async (code: string) => {
      const res = await deletePackage({ code });
      if (res.ok) await invalidate();
      return res;
    },
    [invalidate],
  );

  const saveAddOnAction = useCallback(
    async (input: {
      id?: string;
      name: string;
      detail: string;
      price: number;
      active: boolean;
    }) => {
      const res = await upsertAddOn(input);
      if (res.ok) await invalidate();
      return res;
    },
    [invalidate],
  );

  const deleteAddOnAction = useCallback(
    async (id: string) => {
      const res = await deleteAddOn({ id });
      if (res.ok) await invalidate();
      return res;
    },
    [invalidate],
  );

  const value = useMemo<AppStoreContextValue>(
    () => ({
      state,
      ready,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      setCart,
      createOrder: createOrderAction,
      extendOrderDeadline: extendOrderDeadlineAction,
      cancelOrder: cancelOrderAction,
      reorderFromOrder,
      submitOrderPaymentProof: submitOrderPaymentProofAction,
      confirmOrderReceived: confirmOrderReceivedAction,
      submitOrderComplaint: submitOrderComplaintAction,
      downloadLicense: downloadLicenseAction,
      requestQuotaReset: requestQuotaResetAction,
      createProjectSubmission: createProjectAction,
      replaceProjectDraft: replaceProjectDraftAction,
      cancelProject: cancelProjectAction,
      submitProjectPaymentProof: submitProjectPaymentProofAction,
      submitScopeInvoiceProof: submitScopeInvoiceProofAction,
      approveProjectStage: approveProjectStageAction,
      requestProjectRevision: requestProjectRevisionAction,
      addThreadMessage: addThreadMessageAction,
      updateAuthorProfile: updateAuthorProfileAction,
      markNotificationRead: markNotificationReadAction,
      verifyPayment: verifyPaymentAction,
      rejectPayment: rejectPaymentAction,
      toggleKurasiCheck: toggleKurasiCheckAction,
      approveKurasi: approveKurasiAction,
      rejectKurasiWithRefund: rejectKurasiWithRefundAction,
      uploadStageResult: uploadStageResultAction,
      createScopeChangeInvoice: createScopeChangeInvoiceAction,
      updateIsbnRecord: updateIsbnRecordAction,
      ensurePrepublishListing: ensurePrepublishListingAction,
      markIsbnSubmitted: markIsbnSubmittedAction,
      markIsbnIssuedAndReady: markIsbnIssuedAndReadyAction,
      saveBook: saveBookAction,
      uploadBookMaster: uploadBookMasterAction,
      uploadBookCovers: uploadBookCoversAction,
      saveCoverGallery: saveCoverGalleryAction,
      publishProjectToStore: publishProjectToStoreAction,
      toggleOrderItemPrinted: toggleOrderItemPrintedAction,
      advanceOrderStatus: advanceOrderStatusAction,
      createOrderShipment: createOrderShipmentAction,
      markOrderCompleted: markOrderCompletedAction,
      createReplacementShipment: createReplacementShipmentAction,
      updateReplacementShipment: updateReplacementShipmentAction,
      createOrderRefund: createOrderRefundAction,
      resetLicenseQuota: resetLicenseQuotaAction,
      generatePayoutsForPeriod: generatePayoutsAction,
      markPayoutPaid: markPayoutPaidAction,
      markPayoutRolledOver: markPayoutRolledOverAction,
      completeRefund: completeRefundAction,
      addManualLedgerAdjustment: addManualLedgerAdjustmentAction,
      verifyAuthorBank: verifyAuthorBankAction,
      updateSettings: updateSettingsAction,
      saveBankAccount: saveBankAccountAction,
      deleteBankAccount: deleteBankAccountAction,
      saveQrisSetting: saveQrisSettingAction,
      deleteQrisSetting: deleteQrisSettingAction,
      savePackage: savePackageAction,
      reorderPackages: reorderPackagesAction,
      deletePackage: deletePackageAction,
      saveAddOn: saveAddOnAction,
      deleteAddOn: deleteAddOnAction,
    }),
    [
      state,
      ready,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      setCart,
      reorderFromOrder,
      createOrderAction,
      extendOrderDeadlineAction,
      cancelOrderAction,
      submitOrderPaymentProofAction,
      confirmOrderReceivedAction,
      submitOrderComplaintAction,
      downloadLicenseAction,
      requestQuotaResetAction,
      createProjectAction,
      replaceProjectDraftAction,
      cancelProjectAction,
      submitProjectPaymentProofAction,
      submitScopeInvoiceProofAction,
      approveProjectStageAction,
      requestProjectRevisionAction,
      addThreadMessageAction,
      updateAuthorProfileAction,
      markNotificationReadAction,
      verifyPaymentAction,
      rejectPaymentAction,
      toggleKurasiCheckAction,
      approveKurasiAction,
      rejectKurasiWithRefundAction,
      uploadStageResultAction,
      createScopeChangeInvoiceAction,
      updateIsbnRecordAction,
      ensurePrepublishListingAction,
      markIsbnSubmittedAction,
      markIsbnIssuedAndReadyAction,
      saveBookAction,
      uploadBookMasterAction,
      uploadBookCoversAction,
      saveCoverGalleryAction,
      publishProjectToStoreAction,
      toggleOrderItemPrintedAction,
      advanceOrderStatusAction,
      createOrderShipmentAction,
      markOrderCompletedAction,
      createReplacementShipmentAction,
      updateReplacementShipmentAction,
      createOrderRefundAction,
      resetLicenseQuotaAction,
      generatePayoutsAction,
      markPayoutPaidAction,
      markPayoutRolledOverAction,
      completeRefundAction,
      addManualLedgerAdjustmentAction,
      verifyAuthorBankAction,
      updateSettingsAction,
      saveBankAccountAction,
      deleteBankAccountAction,
      saveQrisSettingAction,
      deleteQrisSettingAction,
      savePackageAction,
      reorderPackagesAction,
      deletePackageAction,
      saveAddOnAction,
      deleteAddOnAction,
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

export type { OrderStatus };
