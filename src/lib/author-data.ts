export type TahapState = "selesai" | "aktif" | "menunggu";

export type Tahap = {
  label: string;
  state: TahapState;
  meta?: string;
};

export type ThreadMessage = {
  role: "admin" | "penulis";
  time: string;
  text: string;
  file?: { name: string; size: string };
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

export type StageResult = {
  name: string;
  fileName: string;
  size: string;
  uploadedAt: string;
  adminNote: string;
};

export type AuthorProject = {
  id: string;
  code: string;
  title: string;
  slug?: string;
  writer: { name: string; email: string; phone: string; nik: string; address: string };
  packageName: string;
  addOns: string[];
  status: ProjectStatus;
  invoice: { code: string; amount: number; dueAt: string; paid: boolean };
  proofUploadedAt?: string;
  stages: Tahap[];
  estimation?: string;
  activeRound?: string;
  activeResult?: StageResult;
  thread: ThreadMessage[];
  history: { round: string; summary: string; resultFile?: string }[];
  kurasiChecklist?: { item: string; done: boolean }[];
  rejection?: { reason: string; refundStatus: string };
  files: { name: string; version: string; size: string }[];
  storeLink?: string;
  royaltyRate?: { cetak: number; digital: number };
};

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
    invoice: { code: "INV-JASA-202611-014", amount: 3340000, dueAt: "2026-11-15", paid: true },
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
    activeRound: "Round 2",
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
        role: "penulis",
        time: "19 Nov 10:02",
        text: "Bab 3: permintaan saya masih kurang kalem di dialog babak akhir. Tolong diperhalus.",
        file: { name: "penandaan.pdf", size: "248 KB" },
      },
      {
        role: "admin",
        time: "20 Nov 14:30",
        text: "Sudah direvisi — hasil r2 terlampir di atas. Coba dicek lagi ya.",
      },
    ],
    history: [
      {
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
    invoice: { code: "INV-JASA-202610-006", amount: 1490000, dueAt: "2026-10-14", paid: true },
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
    thread: [],
    history: [
      {
        round: "Editing",
        summary: "Satu round revisi dialog; disetujui 20 Okt.",
        resultFile: "kota_hujan_edit_final.docx",
      },
      { round: "Layout & Cover", summary: "Dua alternatif cover; alternatif B dipilih penulis." },
      { round: "Proof", summary: "Proof cetak disetujui tanpa revisi." },
    ],
    files: [
      { name: "kota_hujan_draft.docx", version: "Draft penulis", size: "2,1 MB" },
      { name: "kota_hujan_cetak_final.pdf", version: "File siap cetak", size: "6,4 MB" },
      { name: "kota_hujan_master.epub", version: "Master EPUB", size: "3,1 MB" },
    ],
    storeLink: "/buku/kota-di-balik-hujan",
    royaltyRate: { cetak: 10, digital: 40 },
  },
  {
    id: "prj-2026-022",
    code: "PRJ-2026-022",
    title: "Gerimis di Ujung Senja",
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
    invoice: { code: "INV-JASA-202611-022", amount: 1940000, dueAt: "2026-11-21", paid: true },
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
    writer: {
      name: "Mira Sasmita",
      email: "mira.sasmita@mail.com",
      phone: "0813-4455-6677",
      nik: "3175019988770006",
      address: "Jl. Kali Urang No. 4, Yogyakarta",
    },
    packageName: "Lengkap",
    addOns: ["Suntingan substansi"],
    status: "isbn",
    invoice: { code: "INV-JASA-202610-009", amount: 5140000, dueAt: "2026-10-18", paid: true },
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
    thread: [],
    history: [
      { round: "Editing", summary: "Dua round revisi substansi; disetujui 18 Okt." },
      { round: "Proof", summary: "Proof cetak disetujui tanpa revisi." },
    ],
    files: [
      { name: "arah_angin_draft.docx", version: "Draft penulis", size: "2,4 MB" },
      { name: "arah_angin_cetak_final.pdf", version: "File siap cetak", size: "7,2 MB" },
    ],
    royaltyRate: { cetak: 10, digital: 40 },
  },
  {
    id: "prj-2026-020",
    code: "PRJ-2026-020",
    title: "Serambi Kota Tua",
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
    invoice: { code: "INV-JASA-202611-021", amount: 2040000, dueAt: "2026-11-23", paid: false },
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
    invoice: { code: "INV-JASA-202611-023", amount: 2790000, dueAt: "2026-11-24", paid: false },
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

export const getAuthorProject = (id: string) => authorProjects.find((project) => project.id === id);

export const authorRoyalty = {
  balance: 132000,
  minPayout: 100000,
  period: "Nov 2026",
};

export const royaltyLedger = [
  {
    date: "2026-11-15",
    desc: "Penjualan 2× cetak — Kota di Balik Hujan",
    type: "Royalti cetak",
    amount: 19200,
  },
  {
    date: "2026-11-14",
    desc: "Penjualan 1× cetak — Fiksi Fajar",
    type: "Royalti cetak",
    amount: 8900,
  },
  {
    date: "2026-11-18",
    desc: "Storno 1× cetak — Fiksi Fajar (order direfund)",
    type: "Storno",
    amount: -8900,
  },
  {
    date: "2026-11-12",
    desc: "Penjualan 1× PDF — Kota di Balik Hujan",
    type: "Royalti digital",
    amount: 21600,
  },
  {
    date: "2026-11-08",
    desc: "Penjualan 3× EPUB — Kota di Balik Hujan",
    type: "Royalti digital",
    amount: 57600,
  },
  {
    date: "2026-11-05",
    desc: "Payout periode Okt 2026",
    type: "Payout",
    amount: -120000,
  },
  {
    date: "2026-11-05",
    desc: "Penjualan 2× cetak — Kota di Balik Hujan",
    type: "Royalti cetak",
    amount: 19200,
  },
  {
    date: "2026-10-31",
    desc: "Penyesuaian — akumulasi royalti Okt (sebelum ledger live)",
    type: "Penyesuaian",
    amount: 134400,
  },
];

export const royaltyPayouts = [
  { period: "Nov 2026", amount: 132000, status: "Diproses", date: "—" },
  { period: "Okt 2026", amount: 120000, status: "Dibayar", date: "05 Nov 2026" },
];

export const authorExemplar = {
  project: "Kota di Balik Hujan",
  copies: 5,
  status: "Dikirim",
  courier: "JNE Reguler",
  resi: "JNE 8812003456",
  shippedAt: "02 Nov 2026",
};
