export type VerificationItem = {
  id: string;
  uploadedAt: string;
  ageHours: number;
  jenis: "Jasa" | "Order";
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
    reference: "ord-20261121-004",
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
    reference: "ord-20261120-003",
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
  direfund: "Refund",
};

export type OrderItem = {
  title: string;
  format: string;
  jenis: "fisik" | "digital";
  qty: number;
  price: number;
  license?: { status: string; quotaLeft: number };
};

export type AdminOrder = {
  code: string;
  date: string;
  jenis?: "pembaca" | "eksemplar_penulis";
  buyer: { name: string; email: string; phone: string };
  address?: { full: string; kecamatan: string; kota: string; postal: string };
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  courier?: string;
  resi?: string;
  trackingUrl?: string;
  payment?: { invoice: string; reported: number; uploadedAt: string };
  refund?: { amount: number; reason: string; status: string };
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
      { title: "Kota di Balik Hujan", format: "Cetak", jenis: "fisik", qty: 1, price: 96000 },
      {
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
    payment: { invoice: "INV-ORD-20261121-004", reported: 162000, uploadedAt: "21 Nov 09:41" },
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
    items: [{ title: "Kebun Terakhir", format: "Cetak", jenis: "fisik", qty: 2, price: 78000 }],
    subtotal: 156000,
    shipping: 17000,
    total: 173000,
    status: "menunggu_verifikasi",
    payment: { invoice: "INV-ORD-20261120-003", reported: 160000, uploadedAt: "20 Nov 07:30" },
  },
  {
    code: "ORD-20261116-007",
    date: "2026-11-16",
    jenis: "pembaca",
    buyer: { name: "Maya Putri", email: "maya.putri@mail.com", phone: "0856-3344-5566" },
    address: {
      full: "Jl. Diponegoro No. 45",
      kecamatan: "Kedungdukur",
      kota: "Kota Semarang",
      postal: "50144",
    },
    items: [
      { title: "Peta Bintang", format: "Cetak", jenis: "fisik", qty: 1, price: 69000 },
      {
        title: "Kebun Terakhir",
        format: "PDF",
        jenis: "digital",
        qty: 1,
        price: 42000,
        license: { status: "Aktif", quotaLeft: 3 },
      },
    ],
    subtotal: 111000,
    shipping: 21000,
    total: 132000,
    status: "diproses_cetak",
    payment: { invoice: "INV-ORD-20261116-007", reported: 132000, uploadedAt: "16 Nov 13:20" },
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
    items: [{ title: "Peta Bintang", format: "Cetak", jenis: "fisik", qty: 1, price: 69000 }],
    subtotal: 69000,
    shipping: 26000,
    total: 95000,
    status: "dikirim",
    courier: "J&T Express",
    resi: "JT8812001122",
    trackingUrl: "https://www.jtexpress.id/tracking?resi=JT8812001122",
    payment: { invoice: "INV-ORD-20261119-002", reported: 95000, uploadedAt: "19 Nov 09:15" },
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
    items: [{ title: "Peta Bintang", format: "Cetak", jenis: "fisik", qty: 1, price: 69000 }],
    subtotal: 69000,
    shipping: 21000,
    total: 90000,
    status: "dikirim",
    courier: "JNE Reguler",
    resi: "JNE 8812002277",
    trackingUrl: "https://www.jne.co.id/tracking?resi=8812002277",
    payment: { invoice: "INV-ORD-20261117-006", reported: 90000, uploadedAt: "17 Nov 08:40" },
  },
  {
    code: "ORD-20261118-001",
    date: "2026-11-18",
    jenis: "pembaca",
    buyer: { name: "Dewi Anggraini", email: "dewi.a@mail.com", phone: "0813-9922-1144" },
    items: [
      {
        title: "Kota di Balik Hujan",
        format: "PDF",
        jenis: "digital",
        qty: 1,
        price: 54000,
        license: { status: "Aktif", quotaLeft: 2 },
      },
      {
        title: "Fiksi Fajar",
        format: "EPUB",
        jenis: "digital",
        qty: 1,
        price: 45000,
        license: { status: "Aktif", quotaLeft: 0 },
      },
    ],
    subtotal: 99000,
    shipping: 0,
    total: 99000,
    status: "selesai",
    payment: { invoice: "INV-ORD-20261118-001", reported: 99000, uploadedAt: "18 Nov 10:30" },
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
    items: [{ title: "Fiksi Fajar", format: "Cetak", jenis: "fisik", qty: 1, price: 89000 }],
    subtotal: 89000,
    shipping: 21000,
    total: 110000,
    status: "direfund",
    refund: {
      amount: 110000,
      reason: "Buku rusak saat pengiriman — setuju refund penuh.",
      status: "Bukti terkirim",
    },
    courier: "SiCepat REG",
    resi: "0055118822",
  },
  {
    code: "EX-20261102-001",
    date: "2026-11-02",
    jenis: "eksemplar_penulis",
    buyer: { name: "Nadia Pramesti", email: "nadia.pramesti@mail.com", phone: "0812-3456-7890" },
    address: {
      full: "Jl. Cempaka Putih No. 21",
      kecamatan: "Cempaka Putih",
      kota: "Jakarta Pusat",
      postal: "10130",
    },
    items: [
      {
        title: "Kota di Balik Hujan",
        format: "Cetak",
        jenis: "fisik",
        qty: 5,
        price: 0,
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

export const getAdminOrder = (code: string) => adminOrders.find((order) => order.code === code);

export const isbnQueue = [
  {
    projectCode: "PRJ-2026-009",
    title: "Arah Angin",
    writer: "Mira Sasmita",
    submittedAt: "2026-11-04",
    status: "Diajukan" as const,
    isbnCetak: "",
    isbnDigital: "",
    legal: { depositEksemplar: true, haki: false },
  },
  {
    projectCode: "PRJ-2026-006",
    title: "Kota di Balik Hujan",
    writer: "Nadia Pramesti",
    submittedAt: "2026-10-29",
    status: "Terbit" as const,
    isbnCetak: "978-623-8811-02-4",
    isbnDigital: "978-623-8811-03-1",
    legal: { depositEksemplar: true, haki: true },
  },
];

export const payoutProposals = [
  {
    writer: "Nadia Pramesti",
    balance: 132000,
    bank: "BCA 8801 2233 45 a.n. Nadia Pramesti",
    net: 132000,
    status: "Menunggu transfer" as const,
  },
  {
    writer: "Mira Sasmita",
    balance: 168000,
    bank: "BNI 044 8812 336 a.n. Mira Sasmita",
    net: 168000,
    status: "Menunggu transfer" as const,
  },
  {
    writer: "Dimas Wicaksono",
    balance: 125000,
    bank: "BCA 119 0022 77 a.n. Dimas Wicaksono",
    net: 125000,
    status: "Menunggu transfer" as const,
  },
];

export const refundRecords = [
  {
    code: "REF-2026-008",
    entity: "Order ORD-20261114-008 — Rendra Kusuma",
    orderCode: "ORD-20261114-008" as string | undefined,
    amount: 110000,
    status: "Bukti terkirim",
    date: "2026-11-18",
  },
  {
    code: "REF-2026-007",
    entity: "Jasa PRJ-2026-012 — naskah ditolak kurasi",
    orderCode: undefined,
    amount: 1490000,
    status: "Dibayar",
    date: "2026-11-09",
  },
];

export const salesDaily = [
  { day: "8 Nov", cetak: 1, digital: 0 },
  { day: "9 Nov", cetak: 0, digital: 1 },
  { day: "10 Nov", cetak: 1, digital: 0 },
  { day: "11 Nov", cetak: 1, digital: 0 },
  { day: "12 Nov", cetak: 0, digital: 1 },
  { day: "13 Nov", cetak: 0, digital: 0 },
  { day: "14 Nov", cetak: 1, digital: 0 },
  { day: "15 Nov", cetak: 0, digital: 0 },
  { day: "16 Nov", cetak: 0, digital: 1 },
  { day: "17 Nov", cetak: 0, digital: 0 },
  { day: "18 Nov", cetak: 1, digital: 1 },
  { day: "19 Nov", cetak: 0, digital: 0 },
  { day: "20 Nov", cetak: 1, digital: 0 },
  { day: "21 Nov", cetak: 0, digital: 0 },
];

export const recentActivities = [
  {
    time: "09:41",
    event: "Bukti transfer INV-ORD-20261121-004 diupload (Dewi Anggraini)",
    kind: "verifikasi",
    link: "/admin/verifikasi",
  },
  {
    time: "08:55",
    event: "Hasil editing r2 PRJ-2026-014 menunggu persetujuan penulis",
    kind: "proyek",
    link: "/admin/proyek/prj-2026-014",
  },
  {
    time: "08:12",
    event: "Bukti transfer jasa INV-JASA-202611-021 diupload (Gilang Ramadhan)",
    kind: "verifikasi",
    link: "/admin/verifikasi",
  },
  {
    time: "kemarin",
    event: "Bukti transfer INV-ORD-20261120-003 nominal kurang — pernah ditolak 1×",
    kind: "verifikasi",
    link: "/admin/verifikasi",
  },
  {
    time: "kemarin",
    event: "Kuota download habis (lisensi #88 — Fiksi Fajar EPUB)",
    kind: "reset",
    link: "/admin/pesanan",
  },
];

export const adminQueues = {
  verifikasi: verificationQueue.length,
  proyek: 2,
  pesanan: 1,
  royaltiToPay: payoutProposals.reduce((sum, item) => sum + item.net, 0),
  bukuTerbit: 4,
};
