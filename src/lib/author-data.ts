export type TahapState = "selesai" | "aktif" | "menunggu";

export type Tahap = {
  label: string;
  state: TahapState;
  meta?: string;
};

export type ThreadMessage = {
  id: string;
  role: "admin" | "penulis";
  time: string;
  text: string;
  file?: { name: string; size: string; key?: string | undefined };
};

export type ProjectStatus =
  | "draft"
  | "menunggu_verifikasi"
  | "kurasi"
  | "ditolak_refund"
  | "editing"
  | "layout_cover"
  | "proof_cetak"
  | "isbn"
  | "siap_terbit"
  | "terbit"
  | "dibatalkan";

export type StageWorkStatus = "proses" | "menunggu_approval" | "revisi" | "disetujui";

export const projectStatusLabel: Record<ProjectStatus, string> = {
  draft: "Menunggu Pembayaran",
  menunggu_verifikasi: "Menunggu Verifikasi",
  kurasi: "Kurasi Naskah",
  ditolak_refund: "Ditolak — Refund",
  editing: "Editing",
  layout_cover: "Layout & Cover",
  proof_cetak: "Proof Cetak",
  isbn: "ISBN",
  siap_terbit: "Siap Terbit",
  terbit: "Terbit",
  dibatalkan: "Dibatalkan",
};

export type CoverOption = {
  id: string;
  label: string;
  fileName: string;
  fileKey?: string | undefined;
  size: string;
  previewUrl?: string | undefined;
  note?: string | undefined;
};

export type StageResult = {
  name: string;
  fileName: string;
  fileKey?: string | undefined;
  size: string;
  uploadedAt: string;
  adminNote: string;
  coverOptions?: CoverOption[] | undefined;
};

export type ScopeChangeInvoice = {
  code: string;
  targetStage: "editing" | "layout_cover" | "proof_cetak";
  description: string;
  amount: number;
  status: "menunggu_pembayaran" | "menunggu_verifikasi" | "lunas" | "dibatalkan";
  dueAt: string;
  rejectCount: number;
  lastRejectReason?: string | undefined;
};

export type AuthorProfile = {
  userId?: string;
  name: string;
  email: string;
  phone: string;
  nik: string;
  addressKtp: string;
  shippingAddress: {
    full: string;
    kecamatan: string;
    kota: string;
    postal: string;
  };
  bankName: string;
  bankNumber: string;
  bankHolder: string;
  bankVerified: boolean;
  pendingReviewNote?: string | undefined;
};

export type AuthorProject = {
  id: string;
  code: string;
  title: string;
  slug?: string | undefined;
  category: string;
  synopsis: string;
  targetReader?: string | undefined;
  estimatedPages?: number | undefined;
  estimatedWords?: number | undefined;
  writer: {
    userId?: string | undefined;
    name: string;
    penName?: string | undefined;
    email: string;
    phone: string;
    nik: string;
    address: string;
  };
  packageName: string;
  addOns: string[];
  status: ProjectStatus;
  stageStatus?: StageWorkStatus | undefined;
  invoice: {
    code: string;
    amount: number;
    dueAt: string;
    paid: boolean;
    rejectCount: number;
    lastRejectReason?: string | undefined;
    targetAccount?: string | undefined;
  };
  scopeInvoices?: ScopeChangeInvoice[] | undefined;
  proofUploadedAt?: string | undefined;
  stages: Tahap[];
  estimation?: string | undefined;
  activeRound?: number | undefined;
  activeResult?: StageResult | undefined;
  chosenCoverId?: string | undefined;
  printReadyFile?: string | undefined;
  printReadyKey?: string | undefined;
  thread: ThreadMessage[];
  history: {
    stage: string;
    round: string;
    summary: string;
    resultFile?: string | undefined;
    resultFileKey?: string | undefined;
  }[];
  kurasiChecklist?: { item: string; done: boolean }[] | undefined;
  rejection?: { reason: string; refundCode?: string | undefined; refundStatus: string } | undefined;
  files: { name: string; version: string; size: string; key?: string | undefined }[];
  storeLink?: string | undefined;
  isbnStatus?: "Belum diajukan" | "Diajukan" | "Terbit" | undefined;
  isbnCetak?: string | undefined;
  isbnDigital?: string | undefined;
  royaltyRate?: { cetak: number; digital: number } | undefined;
};

export const initialAuthorProfiles: AuthorProfile[] = [
  {
    name: "Nadia Pramesti",
    email: "nadia.pramesti@mail.com",
    phone: "0812-3456-7890",
    nik: "3175012345670002",
    addressKtp: "Jl. Cempaka Putih No. 21, Jakarta Pusat",
    shippingAddress: {
      full: "Jl. Cempaka Putih No. 21",
      kecamatan: "Cempaka Putih",
      kota: "Jakarta Pusat",
      postal: "10130",
    },
    bankName: "BCA",
    bankNumber: "8801 2233 45",
    bankHolder: "Nadia Pramesti",
    bankVerified: true,
  },
  {
    name: "Mira Sasmita",
    email: "mira.sasmita@mail.com",
    phone: "0813-4455-6677",
    nik: "3175019988770006",
    addressKtp: "Jl. Kali Urang No. 4, Yogyakarta",
    shippingAddress: {
      full: "Jl. Kali Urang No. 4",
      kecamatan: "Depok",
      kota: "Kota Yogyakarta",
      postal: "55281",
    },
    bankName: "BNI",
    bankNumber: "044 8812 336",
    bankHolder: "Mira Sasmita",
    bankVerified: true,
  },
  {
    name: "Dimas Wicaksono",
    email: "dimas.w@mail.com",
    phone: "0815-2233-4455",
    nik: "3273011122330001",
    addressKtp: "Jl. Riau No. 18, Bandung",
    shippingAddress: {
      full: "Jl. Riau No. 18",
      kecamatan: "Bandung Wetan",
      kota: "Kota Bandung",
      postal: "40115",
    },
    bankName: "BCA",
    bankNumber: "119 0022 77",
    bankHolder: "Dimas Wicaksono",
    bankVerified: true,
  },
  {
    name: "Sinta Maharani",
    email: "sinta.maharani@mail.com",
    phone: "0857-1122-3366",
    nik: "3578012233440004",
    addressKtp: "Jl. Melati Raya No. 7, Malang",
    shippingAddress: {
      full: "Jl. Melati Raya No. 7",
      kecamatan: "Lowokwaru",
      kota: "Kota Malang",
      postal: "65141",
    },
    bankName: "Mandiri",
    bankNumber: "144 0019 8821",
    bankHolder: "Sinta Maharani",
    bankVerified: false,
    pendingReviewNote: "Rekening baru didaftarkan saat pengajuan naskah.",
  },
  {
    name: "Gilang Ramadhan",
    email: "gilang.ramadhan@mail.com",
    phone: "0878-9900-1122",
    nik: "3271015566770008",
    addressKtp: "Jl. Purnawarman No. 15, Bandung",
    shippingAddress: {
      full: "Jl. Purnawarman No. 15",
      kecamatan: "Sumur Bandung",
      kota: "Kota Bandung",
      postal: "40117",
    },
    bankName: "BNI",
    bankNumber: "092 1145 770",
    bankHolder: "Gilang Ramadhan",
    bankVerified: false,
    pendingReviewNote: "Menunggu verifikasi kesesuaian nama KTP.",
  },
  {
    name: "Dewi Anggraini",
    email: "dewi.a@mail.com",
    phone: "0813-9922-1144",
    nik: "",
    addressKtp: "Jl. Kenanga No. 12 RT 03/RW 05, Cibinong, Kab. Bogor",
    shippingAddress: {
      full: "Jl. Kenanga No. 12 RT 03/RW 05",
      kecamatan: "Cibinong",
      kota: "Kab. Bogor",
      postal: "16911",
    },
    bankName: "BCA",
    bankNumber: "",
    bankHolder: "Dewi Anggraini",
    bankVerified: false,
  },
];

const tahapLabels = [
  "Pembayaran",
  "Kurasi",
  "Editing",
  "Layout & Cover",
  "Proof Cetak",
  "ISBN",
  "Terbit",
] as const;

export const authorProjects: AuthorProject[] = [
  {
    id: "prj-2026-014",
    code: "PRJ-2026-014",
    title: "Rumah Angin",
    category: "Fiksi",
    synopsis:
      "Tentang sebuah rumah tua di lereng bukit yang menjadi tempat singgah orang-orang yang sedang menata ulang arah hidupnya.",
    targetReader: "Dewasa muda, pembaca fiksi kontemporer",
    estimatedPages: 240,
    estimatedWords: 68000,
    writer: {
      name: "Nadia Pramesti",
      email: "nadia.pramesti@mail.com",
      phone: "0812-3456-7890",
      nik: "3175012345670002",
      address: "Jl. Cempaka Putih No. 21, Jakarta Pusat",
    },
    packageName: "Berkembang",
    addOns: ["Pendaftaran HAKI"],
    status: "editing",
    stageStatus: "menunggu_approval",
    invoice: {
      code: "INV-JASA-202611-014",
      amount: 3340000,
      dueAt: "2026-11-15",
      paid: true,
      rejectCount: 0,
      targetAccount: "BCA 3820 1188 42",
    },
    stages: [
      { label: tahapLabels[0], state: "selesai", meta: "12 Nov" },
      { label: tahapLabels[1], state: "selesai", meta: "Diterima 13 Nov" },
      { label: tahapLabels[2], state: "aktif", meta: "Round 2 — menunggu persetujuan Anda" },
      { label: tahapLabels[3], state: "menunggu" },
      { label: tahapLabels[4], state: "menunggu" },
      { label: tahapLabels[5], state: "menunggu" },
      { label: tahapLabels[6], state: "menunggu" },
    ],
    estimation:
      "Tahap menunggu persetujuan Anda — layout mulai setelah approval (SLA admin 5 hari per round revisi).",
    activeRound: 2,
    activeResult: {
      name: "Naskah hasil editing — round 2",
      fileName: "rumah_angin_edit_r2.docx",
      size: "1,2 MB",
      uploadedAt: "20 Nov",
      adminNote:
        "Bab 3 dirapikan alurnya; istilah dibuat konsisten. Silakan cek bagian yang ditandai kuning.",
    },
    thread: [
      {
        id: "msg-1",
        role: "penulis",
        time: "19 Nov 10:02",
        text: "Bab 3: permintaan saya masih kurang kalem di dialog babak akhir. Tolong diperhalus.",
        file: { name: "penandaan.pdf", size: "248 KB" },
      },
      {
        id: "msg-2",
        role: "admin",
        time: "20 Nov 14:30",
        text: "Sudah direvisi — hasil r2 terlampir di atas. Coba dicek lagi ya.",
      },
    ],
    history: [
      {
        stage: "Editing",
        round: "Round 1",
        summary: "Hasil editing pertama diupload 15 Nov; penulis mengajukan revisi dialog bab 3.",
        resultFile: "rumah_angin_edit_r1.docx",
      },
    ],
    files: [
      { name: "rumah_angin_draft.docx", version: "Draft penulis", size: "1,8 MB" },
      { name: "rumah_angin_edit_r1.docx", version: "Editing r1", size: "1,2 MB" },
      { name: "rumah_angin_edit_r2.docx", version: "Editing r2", size: "1,2 MB" },
    ],
    royaltyRate: { cetak: 10, digital: 40 },
  },
  {
    id: "prj-2026-006",
    code: "PRJ-2026-006",
    title: "Kota di Balik Hujan",
    slug: "kota-di-balik-hujan",
    category: "Fiksi",
    synopsis:
      "Seorang perencana kota kembali ke kampung halamannya yang banjir setiap musim, lalu menemukan bahwa yang paling sulit disusun ulang bukan jalan, melainkan ingatan orang-orang yang tinggal di sana.",
    estimatedPages: 288,
    estimatedWords: 82000,
    writer: {
      name: "Nadia Pramesti",
      email: "nadia.pramesti@mail.com",
      phone: "0812-3456-7890",
      nik: "3175012345670002",
      address: "Jl. Cempaka Putih No. 21, Jakarta Pusat",
    },
    packageName: "Mandiri",
    addOns: [],
    status: "terbit",
    stageStatus: "disetujui",
    invoice: {
      code: "INV-JASA-202610-006",
      amount: 1490000,
      dueAt: "2026-10-14",
      paid: true,
      rejectCount: 0,
      targetAccount: "BCA 3820 1188 42",
    },
    stages: [
      { label: tahapLabels[0], state: "selesai", meta: "10 Okt" },
      { label: tahapLabels[1], state: "selesai", meta: "Diterima 12 Okt" },
      { label: tahapLabels[2], state: "selesai", meta: "Disetujui 20 Okt" },
      { label: tahapLabels[3], state: "selesai", meta: "Cover disetujui 24 Okt" },
      { label: tahapLabels[4], state: "selesai", meta: "Proof disetujui 27 Okt" },
      { label: tahapLabels[5], state: "selesai", meta: "ISBN tercatat 29 Okt" },
      { label: tahapLabels[6], state: "selesai", meta: "Terbit 30 Okt" },
    ],
    estimation: "Buku live di toko sejak 30 Okt 2026. Royalti berjalan otomatis.",
    printReadyFile: "kota_hujan_cetak_final.pdf",
    thread: [],
    history: [
      {
        stage: "Editing",
        round: "Editing",
        summary: "Satu round revisi dialog; disetujui 20 Okt.",
        resultFile: "kota_hujan_edit_final.docx",
      },
      {
        stage: "Layout & Cover",
        round: "Layout & Cover",
        summary: "Dua alternatif cover; alternatif B dipilih penulis.",
      },
      {
        stage: "Proof Cetak",
        round: "Proof",
        summary: "Proof cetak disetujui tanpa revisi.",
      },
    ],
    files: [
      { name: "kota_hujan_draft.docx", version: "Draft penulis", size: "2,1 MB" },
      { name: "kota_hujan_cetak_final.pdf", version: "File siap cetak", size: "6,4 MB" },
      { name: "kota_hujan_master.epub", version: "Master EPUB", size: "3,1 MB" },
    ],
    storeLink: "/buku/kota-di-balik-hujan",
    isbnCetak: "978-623-8811-02-4",
    isbnDigital: "978-623-8811-03-1",
    royaltyRate: { cetak: 10, digital: 40 },
  },
  {
    id: "prj-2026-022",
    code: "PRJ-2026-022",
    title: "Gerimis di Ujung Senja",
    category: "Puisi",
    synopsis: "Kumpulan sajak tentang hujan sore, stasiun kecil, dan perjalanan pulang.",
    estimatedPages: 120,
    estimatedWords: 22000,
    writer: {
      name: "Sinta Maharani",
      email: "sinta.maharani@mail.com",
      phone: "0857-1122-3366",
      nik: "3578012233440004",
      address: "Jl. Melati Raya No. 7, Malang",
    },
    packageName: "Mandiri",
    addOns: ["Desain ilustrasi sampul"],
    status: "kurasi",
    stageStatus: "proses",
    invoice: {
      code: "INV-JASA-202611-022",
      amount: 1940000,
      dueAt: "2026-11-21",
      paid: true,
      rejectCount: 0,
      targetAccount: "BCA 3820 1188 42",
    },
    stages: [
      { label: tahapLabels[0], state: "selesai", meta: "18 Nov" },
      { label: tahapLabels[1], state: "aktif", meta: "Ditinjau admin" },
      { label: tahapLabels[2], state: "menunggu" },
      { label: tahapLabels[3], state: "menunggu" },
      { label: tahapLabels[4], state: "menunggu" },
      { label: tahapLabels[5], state: "menunggu" },
      { label: tahapLabels[6], state: "menunggu" },
    ],
    estimation: "Estimasi hasil kurasi maks. 21 Nov (SLA kurasi 3 hari).",
    kurasiChecklist: [
      { item: "Kelengkapan naskah (bukan proposal/kerangka)", done: true },
      { item: "Cek plagiarisme (hasil dicatat)", done: true },
      { item: "Kesesuaian dengan kriteria penerbit", done: false },
      { item: "Estimasi kelengkapan data penulis untuk kontrak", done: false },
    ],
    thread: [],
    history: [],
    files: [{ name: "gerimis_ujung_senja_draft.docx", version: "Draft penulis", size: "1,4 MB" }],
  },
  {
    id: "prj-2026-009",
    code: "PRJ-2026-009",
    title: "Arah Angin",
    slug: "arah-angin",
    category: "Nonfiksi",
    synopsis:
      "Catatan perjalanan maritim menyusuri jalur pelayaran tradisional di kawasan timur nusantara.",
    estimatedPages: 256,
    estimatedWords: 74000,
    writer: {
      name: "Mira Sasmita",
      email: "mira.sasmita@mail.com",
      phone: "0813-4455-6677",
      nik: "3175019988770006",
      address: "Jl. Kali Urang No. 4, Yogyakarta",
    },
    packageName: "Lengkap",
    // Lengkap (4.590.000) sudah termasuk Suntingan substansi; + Pendaftaran HAKI (550.000) = 5.140.000 tepat!
    addOns: ["Pendaftaran HAKI"],
    status: "isbn",
    stageStatus: "proses",
    invoice: {
      code: "INV-JASA-202610-009",
      amount: 5140000,
      dueAt: "2026-10-18",
      paid: true,
      rejectCount: 0,
      targetAccount: "BNI 088 3992 118",
    },
    stages: [
      { label: tahapLabels[0], state: "selesai", meta: "8 Okt" },
      { label: tahapLabels[1], state: "selesai", meta: "Diterima 10 Okt" },
      { label: tahapLabels[2], state: "selesai", meta: "Disetujui 18 Okt" },
      { label: tahapLabels[3], state: "selesai", meta: "Cover disetujui 22 Okt" },
      { label: tahapLabels[4], state: "selesai", meta: "Proof disetujui 25 Okt" },
      { label: tahapLabels[5], state: "aktif", meta: "Diajukan 4 Nov — menunggu Perpusnas" },
      { label: tahapLabels[6], state: "menunggu" },
    ],
    estimation: "Estimasi ISBN 2–4 minggu sejak pengajuan — estimasi, bukan janji.",
    printReadyFile: "arah_angin_cetak_final.pdf",
    thread: [],
    history: [
      {
        stage: "Editing",
        round: "Editing",
        summary: "Dua round revisi substansi; disetujui 18 Okt.",
      },
      {
        stage: "Proof Cetak",
        round: "Proof",
        summary: "Proof cetak disetujui tanpa revisi.",
      },
    ],
    files: [
      { name: "arah_angin_draft.docx", version: "Draft penulis", size: "2,4 MB" },
      { name: "arah_angin_cetak_final.pdf", version: "File siap cetak", size: "7,2 MB" },
    ],
    storeLink: "/buku/arah-angin",
    royaltyRate: { cetak: 10, digital: 40 },
  },
  {
    id: "prj-2026-020",
    code: "PRJ-2026-020",
    title: "Serambi Kota Tua",
    category: "Nonfiksi",
    synopsis: "Esai visual tentang arsitektur kolonial dan ruang publik di kota pelabuhan lama.",
    estimatedPages: 184,
    estimatedWords: 45000,
    writer: {
      name: "Gilang Ramadhan",
      email: "gilang.ramadhan@mail.com",
      phone: "0878-9900-1122",
      nik: "3271015566770008",
      address: "Jl. Purnawarman No. 15, Bandung",
    },
    packageName: "Mandiri",
    addOns: ["Pendaftaran HAKI"],
    status: "menunggu_verifikasi",
    invoice: {
      code: "INV-JASA-202611-021",
      amount: 2040000,
      dueAt: "2026-11-23",
      paid: false,
      rejectCount: 0,
      targetAccount: "BNI 088 3992 118",
    },
    proofUploadedAt: "20 Nov 06:05",
    stages: [
      {
        label: tahapLabels[0],
        state: "aktif",
        meta: "Bukti diupload 20 Nov — menunggu verifikasi",
      },
      { label: tahapLabels[1], state: "menunggu" },
      { label: tahapLabels[2], state: "menunggu" },
      { label: tahapLabels[3], state: "menunggu" },
      { label: tahapLabels[4], state: "menunggu" },
      { label: tahapLabels[5], state: "menunggu" },
      { label: tahapLabels[6], state: "menunggu" },
    ],
    estimation: "Verifikasi pembayaran maks. 24 jam — produksi mulai setelah lunas.",
    thread: [],
    history: [],
    files: [{ name: "serambi_kota_tua_draft.docx", version: "Draft penulis", size: "1,1 MB" }],
  },
  {
    id: "prj-2026-023",
    code: "PRJ-2026-023",
    title: "Musim Tanpa Nama",
    category: "Fiksi",
    synopsis: "Kisah dua saudara yang merawat arsip foto keluarga selama musim kemarau panjang.",
    estimatedPages: 196,
    estimatedWords: 54000,
    writer: {
      name: "Nadia Pramesti",
      email: "nadia.pramesti@mail.com",
      phone: "0812-3456-7890",
      nik: "3175012345670002",
      address: "Jl. Cempaka Putih No. 21, Jakarta Pusat",
    },
    packageName: "Berkembang",
    addOns: [],
    status: "draft",
    invoice: {
      code: "INV-JASA-202611-023",
      amount: 2790000,
      dueAt: "2026-11-24",
      paid: false,
      rejectCount: 0,
    },
    stages: [
      { label: tahapLabels[0], state: "aktif", meta: "Invoice aktif — batas transfer 24 Nov" },
      { label: tahapLabels[1], state: "menunggu" },
      { label: tahapLabels[2], state: "menunggu" },
      { label: tahapLabels[3], state: "menunggu" },
      { label: tahapLabels[4], state: "menunggu" },
      { label: tahapLabels[5], state: "menunggu" },
      { label: tahapLabels[6], state: "menunggu" },
    ],
    estimation: "Transfer sebelum 24 Nov — lewat batas, pengajuan dibatalkan otomatis.",
    thread: [],
    history: [],
    files: [{ name: "musim_tanpa_nama_draft.docx", version: "Draft penulis", size: "0,9 MB" }],
  },
];

export const getAuthorProject = (id: string) =>
  authorProjects.find((project) => project.id.toLowerCase() === id.toLowerCase());

export type RoyaltyLedgerType =
  "penjualan_cetak" | "penjualan_digital" | "storno" | "penyesuaian" | "payout";

export const royaltyTypeLabel: Record<RoyaltyLedgerType, string> = {
  penjualan_cetak: "Royalti cetak",
  penjualan_digital: "Royalti digital",
  storno: "Storno",
  penyesuaian: "Penyesuaian",
  payout: "Payout",
};

export type RoyaltyLedgerEntry = {
  id: string;
  userId?: string;
  date: string;
  createdAtMs?: number;
  writer: string;
  desc: string;
  type: RoyaltyLedgerType;
  amount: number;
  orderCode?: string;
  payoutId?: string;
};

// Urut kronologis dengan ID unik, sumber tunggal untuk Penulis & Admin Keuangan.
export const initialRoyaltyLedger: RoyaltyLedgerEntry[] = [
  {
    id: "RL-001",
    date: "2026-10-31",
    writer: "Nadia Pramesti",
    desc: "Penyesuaian — akumulasi royalti Okt (sebelum ledger live)",
    type: "penyesuaian",
    amount: 134400,
  },
  {
    id: "RL-002",
    date: "2026-10-31",
    writer: "Mira Sasmita",
    desc: "Penyesuaian — akumulasi royalti Okt (sebelum ledger live)",
    type: "penyesuaian",
    amount: 152400,
  },
  {
    id: "RL-003",
    date: "2026-10-31",
    writer: "Dimas Wicaksono",
    desc: "Penyesuaian — akumulasi royalti Okt (sebelum ledger live)",
    type: "penyesuaian",
    amount: 94600,
  },
  {
    id: "RL-004",
    date: "2026-11-05",
    writer: "Nadia Pramesti",
    desc: "Payout periode Okt 2026",
    type: "payout",
    amount: -120000,
    payoutId: "PAY-202610-NADIA",
  },
  {
    id: "RL-005",
    date: "2026-11-05",
    writer: "Nadia Pramesti",
    desc: "Penjualan 2× cetak — Kota di Balik Hujan",
    type: "penjualan_cetak",
    amount: 19200,
  },
  {
    id: "RL-006",
    date: "2026-11-08",
    writer: "Nadia Pramesti",
    desc: "Penjualan 3× EPUB — Kota di Balik Hujan",
    type: "penjualan_digital",
    amount: 57600,
  },
  {
    id: "RL-007",
    date: "2026-11-11",
    writer: "Mira Sasmita",
    desc: "Penjualan 2× cetak — Kebun Terakhir",
    type: "penjualan_cetak",
    amount: 15600,
  },
  {
    id: "RL-008",
    date: "2026-11-12",
    writer: "Nadia Pramesti",
    desc: "Penjualan 1× PDF — Kota di Balik Hujan",
    type: "penjualan_digital",
    amount: 21600,
  },
  {
    id: "RL-009",
    date: "2026-11-13",
    writer: "Dimas Wicaksono",
    desc: "Penjualan 2× EPUB — Peta Bintang",
    type: "penjualan_digital",
    amount: 30400,
  },
  {
    id: "RL-010",
    date: "2026-11-14",
    writer: "Nadia Pramesti",
    desc: "Penjualan 1× cetak — Fiksi Fajar",
    type: "penjualan_cetak",
    amount: 8900,
    orderCode: "ORD-20261114-008",
  },
  {
    id: "RL-011",
    date: "2026-11-15",
    writer: "Nadia Pramesti",
    desc: "Penjualan 2× cetak — Kota di Balik Hujan",
    type: "penjualan_cetak",
    amount: 19200,
  },
  {
    id: "RL-012",
    date: "2026-11-18",
    writer: "Nadia Pramesti",
    desc: "Storno 1× cetak — Fiksi Fajar (order direfund)",
    type: "storno",
    amount: -8900,
    orderCode: "ORD-20261114-008",
  },
];
