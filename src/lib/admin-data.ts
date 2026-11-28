export type VerificationKind = "Jasa" | "Order" | "Tambahan";

export type VerificationItem = {
  id: string;
  uploadedAt: string;
  ageHours: number;
  jenis: VerificationKind;
  invoiceCode: string;
  pihak: string;
  expected: number;
  reported: number;
  sender: { name: string; bank: string };
  transferDate: string;
  senderNote: string;
  targetAccount: string;
  rejectCount: number;
  proof: string;
  /** Kode order (UPPERCASE) atau ID proyek (prj-...) */
  reference: string;
};

export const verificationQueue: VerificationItem[] = [
  {
    id: "ver-004",
    uploadedAt: "21 Nov 09:41",
    ageHours: 1,
    jenis: "Order",
    invoiceCode: "INV-ORD-20261121-004",
    pihak: "Dewi Anggraini",
    expected: 162000,
    reported: 162000,
    sender: { name: "Dewi Anggraini", bank: "BCA" },
    transferDate: "2026-11-21",
    senderNote: "",
    targetAccount: "BCA 3820 1188 42",
    rejectCount: 0,
    proof: "/bukti/bukti-transfer-1.svg",
    reference: "ORD-20261121-004",
  },
  {
    id: "ver-002",
    uploadedAt: "20 Nov 06:05",
    ageHours: 27,
    jenis: "Jasa",
    invoiceCode: "INV-JASA-202611-021",
    pihak: "Gilang Ramadhan",
    expected: 2040000,
    reported: 2040000,
    sender: { name: "Gilang Ramadhan", bank: "BNI" },
    transferDate: "2026-11-19",
    senderNote: "Transfer paket Mandiri + add-on HAKI.",
    targetAccount: "BNI 088 3992 118",
    rejectCount: 0,
    proof: "/bukti/bukti-transfer-2.svg",
    reference: "prj-2026-020",
  },
  {
    id: "ver-003",
    uploadedAt: "20 Nov 07:30",
    ageHours: 26,
    jenis: "Order",
    invoiceCode: "INV-ORD-20261120-003",
    pihak: "Budi Santoso",
    expected: 173000,
    reported: 160000,
    sender: { name: "Budi Santoso", bank: "Mandiri" },
    transferDate: "2026-11-20",
    senderNote: "",
    targetAccount: "BCA 3820 1188 42",
    rejectCount: 1,
    proof: "/bukti/bukti-transfer-3.svg",
    reference: "ORD-20261120-003",
  },
];

export type OrderStatus =
  | "menunggu_pembayaran"
  | "menunggu_verifikasi"
  | "dibayar"
  | "diproses_cetak"
  | "dikemas"
  | "dikirim"
  | "selesai"
  | "dibatalkan"
  | "direfund_sebagian"
  | "direfund";

export const orderStatusLabel: Record<OrderStatus, string> = {
  menunggu_pembayaran: "Menunggu Pembayaran",
  menunggu_verifikasi: "Menunggu Verifikasi",
  dibayar: "Dibayar",
  diproses_cetak: "Diproses Cetak",
  dikemas: "Dikemas",
  dikirim: "Dikirim",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  direfund_sebagian: "Refund Sebagian",
  direfund: "Refund",
};

export type OrderItem = {
  id: string;
  slug: string;
  title: string;
  format: "Cetak" | "PDF" | "EPUB";
  jenis: "fisik" | "digital";
  qty: number;
  price: number;
  printed?: boolean;
  refunded?: boolean;
  license?: { id?: string; status: string; quotaLeft: number };
};

export type ReplacementShipment = {
  id: string;
  createdAt: string;
  reason: string;
  status: "diproses_cetak" | "dikemas" | "dikirim" | "selesai";
  courier?: string;
  resi?: string;
  trackingUrl?: string;
};

export type OrderComplaint = {
  id: string;
  createdAt: string;
  reason: string;
  itemIds: string[];
  resolution?: "kirim_ulang" | "refund";
  status: "terbuka" | "ditangani";
};

export type AdminOrder = {
  code: string;
  date: string;
  jenis: "pembaca" | "eksemplar_penulis";
  proyekId?: string | undefined;
  buyer: { name: string; email: string; phone: string };
  address?: { full: string; kecamatan: string; kota: string; postal: string } | undefined;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  courier?: string | undefined;
  resi?: string | undefined;
  trackingUrl?: string | undefined;
  deadlineAt?: number | undefined;
  extendedCount?: number | undefined;
  rejectCount?: number | undefined;
  lastRejectReason?: string | undefined;
  payment?:
    | {
        invoice: string;
        reported: number;
        uploadedAt: string;
        targetAccount?: string | undefined;
      }
    | undefined;
  refund?:
    | { code?: string | undefined; amount: number; reason: string; status: "Diproses" | "Selesai" }
    | undefined;
  replacements?: ReplacementShipment[] | undefined;
  complaints?: OrderComplaint[] | undefined;
};

export const adminOrders: AdminOrder[] = [
  {
    code: "ORD-20261121-004",
    date: "2026-11-21",
    jenis: "pembaca",
    buyer: { name: "Dewi Anggraini", email: "dewi.a@mail.com", phone: "0813-9922-1144" },
    address: {
      full: "Jl. Kenanga No. 12 RT 03/RW 05",
      kecamatan: "Cibinong",
      kota: "Kab. Bogor",
      postal: "16911",
    },
    items: [
      {
        id: "item-004-1",
        slug: "kota-di-balik-hujan",
        title: "Kota di Balik Hujan",
        format: "Cetak",
        jenis: "fisik",
        qty: 1,
        price: 96000,
      },
      {
        id: "item-004-2",
        slug: "fiksi-fajar",
        title: "Fiksi Fajar",
        format: "EPUB",
        jenis: "digital",
        qty: 1,
        price: 45000,
        license: { status: "Menunggu pembayaran", quotaLeft: 0 },
      },
    ],
    subtotal: 141000,
    shipping: 21000,
    total: 162000,
    status: "menunggu_verifikasi",
    courier: "JNE Reguler",
    rejectCount: 0,
    extendedCount: 0,
    payment: {
      invoice: "INV-ORD-20261121-004",
      reported: 162000,
      uploadedAt: "21 Nov 09:41",
      targetAccount: "BCA 3820 1188 42",
    },
  },
  {
    code: "ORD-20261120-003",
    date: "2026-11-20",
    jenis: "pembaca",
    buyer: { name: "Budi Santoso", email: "budi.s@mail.com", phone: "0812-7788-9012" },
    address: {
      full: "Perum Griya Asri Blok C2 No. 9",
      kecamatan: "Lowokwaru",
      kota: "Kota Malang",
      postal: "65141",
    },
    items: [
      {
        id: "item-003-1",
        slug: "kebun-terakhir",
        title: "Kebun Terakhir",
        format: "Cetak",
        jenis: "fisik",
        qty: 2,
        price: 78000,
      },
    ],
    subtotal: 156000,
    shipping: 17000,
    total: 173000,
    status: "menunggu_verifikasi",
    courier: "SiCepat REG",
    rejectCount: 1,
    lastRejectReason: "Nominal pada bukti sebelumnya kurang Rp13.000.",
    extendedCount: 0,
    payment: {
      invoice: "INV-ORD-20261120-003",
      reported: 160000,
      uploadedAt: "20 Nov 07:30",
      targetAccount: "BCA 3820 1188 42",
    },
  },
  {
    code: "ORD-20261116-007",
    date: "2026-11-16",
    jenis: "pembaca",
    buyer: { name: "Maya Putri", email: "maya.putri@mail.com", phone: "0856-3344-5566" },
    address: {
      full: "Jl. Diponegoro No. 45",
      kecamatan: "Semarang Tengah",
      kota: "Kota Semarang",
      postal: "50144",
    },
    items: [
      {
        id: "item-007-1",
        slug: "peta-bintang",
        title: "Peta Bintang",
        format: "Cetak",
        jenis: "fisik",
        qty: 1,
        price: 69000,
        printed: false,
      },
      {
        id: "item-007-2",
        slug: "kebun-terakhir",
        title: "Kebun Terakhir",
        format: "PDF",
        jenis: "digital",
        qty: 1,
        price: 42000,
        license: { id: "LIC-003", status: "Aktif", quotaLeft: 3 },
      },
    ],
    subtotal: 111000,
    shipping: 21000,
    total: 132000,
    status: "diproses_cetak",
    courier: "JNE Reguler",
    payment: {
      invoice: "INV-ORD-20261116-007",
      reported: 132000,
      uploadedAt: "16 Nov 13:20",
      targetAccount: "BCA 3820 1188 42",
    },
  },
  {
    code: "ORD-20261119-002",
    date: "2026-11-19",
    jenis: "pembaca",
    buyer: { name: "Sari Wulandari", email: "sari.w@mail.com", phone: "0819-2211-3344" },
    address: {
      full: "Apartemen Cempaka Unit 8B, Jl. Asia Afrika No. 8",
      kecamatan: "Gelora",
      kota: "Jakarta Pusat",
      postal: "10270",
    },
    items: [
      {
        id: "item-002-1",
        slug: "peta-bintang",
        title: "Peta Bintang",
        format: "Cetak",
        jenis: "fisik",
        qty: 1,
        price: 69000,
        printed: true,
      },
    ],
    subtotal: 69000,
    shipping: 26000,
    total: 95000,
    status: "dikirim",
    courier: "J&T Express",
    resi: "JT8812001122",
    trackingUrl: "https://www.jtexpress.id/tracking?resi=JT8812001122",
    payment: {
      invoice: "INV-ORD-20261119-002",
      reported: 95000,
      uploadedAt: "19 Nov 09:15",
      targetAccount: "BNI 088 3992 118",
    },
  },
  {
    code: "ORD-20261117-006",
    date: "2026-11-17",
    jenis: "pembaca",
    buyer: { name: "Dewi Anggraini", email: "dewi.a@mail.com", phone: "0813-9922-1144" },
    address: {
      full: "Jl. Kenanga No. 12 RT 03/RW 05",
      kecamatan: "Cibinong",
      kota: "Kab. Bogor",
      postal: "16911",
    },
    items: [
      {
        id: "item-006-1",
        slug: "peta-bintang",
        title: "Peta Bintang",
        format: "Cetak",
        jenis: "fisik",
        qty: 1,
        price: 69000,
        printed: true,
      },
    ],
    subtotal: 69000,
    shipping: 21000,
    total: 90000,
    status: "dikirim",
    courier: "JNE Reguler",
    resi: "JNE 8812002277",
    trackingUrl: "https://www.jne.co.id/tracking?resi=8812002277",
    payment: {
      invoice: "INV-ORD-20261117-006",
      reported: 90000,
      uploadedAt: "17 Nov 08:40",
      targetAccount: "BCA 3820 1188 42",
    },
  },
  {
    code: "ORD-20261118-001",
    date: "2026-11-18",
    jenis: "pembaca",
    buyer: { name: "Dewi Anggraini", email: "dewi.a@mail.com", phone: "0813-9922-1144" },
    items: [
      {
        id: "item-001-1",
        slug: "kota-di-balik-hujan",
        title: "Kota di Balik Hujan",
        format: "PDF",
        jenis: "digital",
        qty: 1,
        price: 54000,
        license: { id: "LIC-001", status: "Aktif", quotaLeft: 2 },
      },
      {
        id: "item-001-2",
        slug: "fiksi-fajar",
        title: "Fiksi Fajar",
        format: "EPUB",
        jenis: "digital",
        qty: 1,
        price: 45000,
        license: { id: "LIC-002", status: "Aktif", quotaLeft: 0 },
      },
    ],
    subtotal: 99000,
    shipping: 0,
    total: 99000,
    status: "selesai",
    payment: {
      invoice: "INV-ORD-20261118-001",
      reported: 99000,
      uploadedAt: "18 Nov 10:30",
      targetAccount: "BCA 3820 1188 42",
    },
  },
  {
    code: "ORD-20261114-008",
    date: "2026-11-14",
    jenis: "pembaca",
    buyer: { name: "Rendra Kusuma", email: "rendra.k@mail.com", phone: "0811-5566-7788" },
    address: {
      full: "Jl. Raya Bogor Km 26, Komplek Puri Indah A-3",
      kecamatan: "Cimanggis",
      kota: "Kota Depok",
      postal: "16452",
    },
    items: [
      {
        id: "item-008-1",
        slug: "fiksi-fajar",
        title: "Fiksi Fajar",
        format: "Cetak",
        jenis: "fisik",
        qty: 1,
        price: 89000,
        printed: true,
        refunded: true,
      },
    ],
    subtotal: 89000,
    shipping: 21000,
    total: 110000,
    status: "direfund",
    refund: {
      code: "REF-2026-008",
      amount: 110000,
      reason: "Buku rusak saat pengiriman — setuju refund penuh.",
      status: "Selesai",
    },
    courier: "SiCepat REG",
    resi: "0055118822",
  },
  {
    code: "EX-20261102-001",
    date: "2026-11-02",
    jenis: "eksemplar_penulis",
    proyekId: "prj-2026-006",
    buyer: { name: "Nadia Pramesti", email: "nadia.pramesti@mail.com", phone: "0812-3456-7890" },
    address: {
      full: "Jl. Cempaka Putih No. 21",
      kecamatan: "Cempaka Putih",
      kota: "Jakarta Pusat",
      postal: "10130",
    },
    items: [
      {
        id: "item-ex-1",
        slug: "kota-di-balik-hujan",
        title: "Kota di Balik Hujan",
        format: "Cetak",
        jenis: "fisik",
        qty: 5,
        price: 0,
        printed: true,
      },
    ],
    subtotal: 0,
    shipping: 0,
    total: 0,
    status: "dikirim",
    courier: "JNE Reguler",
    resi: "JNE 8812003456",
    trackingUrl: "https://www.jne.co.id/tracking?resi=8812003456",
  },
];

export const getAdminOrder = (code: string) =>
  adminOrders.find((order) => order.code.toUpperCase() === code.toUpperCase());

export type IsbnStatus = "Belum diajukan" | "Diajukan" | "Terbit";

export type IsbnRecord = {
  projectId: string;
  projectCode: string;
  title: string;
  writer: string;
  productSlug?: string | undefined;
  submittedAt: string;
  status: IsbnStatus;
  isbnCetak: string;
  isbnDigital: string;
  legal: { depositEksemplar: boolean; haki: boolean };
};

export const isbnQueue: IsbnRecord[] = [
  {
    projectId: "prj-2026-009",
    projectCode: "PRJ-2026-009",
    title: "Arah Angin",
    writer: "Mira Sasmita",
    productSlug: "arah-angin",
    submittedAt: "2026-11-04",
    status: "Diajukan",
    isbnCetak: "",
    isbnDigital: "",
    legal: { depositEksemplar: false, haki: false },
  },
  {
    projectId: "prj-2026-006",
    projectCode: "PRJ-2026-006",
    title: "Kota di Balik Hujan",
    writer: "Nadia Pramesti",
    productSlug: "kota-di-balik-hujan",
    submittedAt: "2026-10-29",
    status: "Terbit",
    isbnCetak: "978-623-8811-02-4",
    isbnDigital: "978-623-8811-03-1",
    legal: { depositEksemplar: true, haki: true },
  },
];

export type PayoutStatus = "Menunggu transfer" | "Dibayar" | "Rolled over";

export type PayoutRecord = {
  id: string;
  userId?: string;
  period: string;
  writer: string;
  balance: number;
  tax: number;
  net: number;
  bank: string;
  status: PayoutStatus;
  paidAt?: string;
  proofFile?: string;
  proofKey?: string;
  rolloverReason?: string;
};

export const initialPayouts: PayoutRecord[] = [
  {
    id: "PAY-202611-NADIA",
    period: "2026-11",
    writer: "Nadia Pramesti",
    balance: 132000,
    tax: 0,
    net: 132000,
    bank: "BCA 8801 2233 45 a.n. Nadia Pramesti",
    status: "Menunggu transfer",
  },
  {
    id: "PAY-202611-MIRA",
    period: "2026-11",
    writer: "Mira Sasmita",
    balance: 168000,
    tax: 0,
    net: 168000,
    bank: "BNI 044 8812 336 a.n. Mira Sasmita",
    status: "Menunggu transfer",
  },
  {
    id: "PAY-202611-DIMAS",
    period: "2026-11",
    writer: "Dimas Wicaksono",
    balance: 125000,
    tax: 0,
    net: 125000,
    bank: "BCA 119 0022 77 a.n. Dimas Wicaksono",
    status: "Menunggu transfer",
  },
  {
    id: "PAY-202610-NADIA",
    period: "2026-10",
    writer: "Nadia Pramesti",
    balance: 120000,
    tax: 0,
    net: 120000,
    bank: "BCA 8801 2233 45 a.n. Nadia Pramesti",
    status: "Dibayar",
    paidAt: "2026-11-05",
    proofFile: "bukti-payout-okt-nadia.pdf",
  },
];

export type RefundRecord = {
  code: string;
  entityType: "order" | "jasa";
  entity: string;
  orderCode?: string;
  projectId?: string;
  recipientBank?: string;
  amount: number;
  reason: string;
  status: "Diproses" | "Selesai";
  proofFile?: string;
  date: string;
};

export const initialRefundRecords: RefundRecord[] = [
  {
    code: "REF-2026-008",
    entityType: "order",
    entity: "Order ORD-20261114-008 — Rendra Kusuma",
    orderCode: "ORD-20261114-008",
    amount: 110000,
    reason: "Buku rusak saat pengiriman — setuju refund penuh.",
    status: "Selesai",
    proofFile: "bukti-refund-008.pdf",
    date: "2026-11-18",
  },
  {
    code: "REF-2026-007",
    entityType: "jasa",
    entity: "Jasa PRJ-2026-012 — naskah ditolak kurasi",
    amount: 1490000,
    reason: "Naskah masih berbentuk kerangka dan belum memenuhi kriteria penerbit.",
    status: "Selesai",
    proofFile: "bukti-refund-007.pdf",
    date: "2026-11-09",
  },
];
