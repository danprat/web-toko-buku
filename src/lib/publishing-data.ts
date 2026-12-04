export type BookFormatName = "Cetak" | "PDF" | "EPUB";

export type BookFormat = {
  name: BookFormatName;
  price: number;
  discountPrice?: number | undefined;
  weightGram?: number | undefined;
  isbn?: string | undefined;
  masterFile?: string | undefined;
  masterFileKey?: string | undefined;
  active: boolean;
};

export type BookStatus = "draft" | "pra_terbit" | "terbit" | "arsip";

export type Book = {
  slug: string;
  proyekId?: string | undefined;
  title: string;
  author: string;
  publisher?: string | undefined;
  category: string;
  /** @deprecated Gunakan getLowestActivePrice(book) agar selalu sinkron dengan format aktif termurah */
  price: number;
  format: BookFormatName[];
  plannedFormats?: BookFormatName[] | undefined;
  cover: string;
  coverGallery?: string[] | undefined;
  highlight?: string | undefined;
  synopsis: string;
  description: string;
  pages?: number | undefined;
  dimensions?: string | undefined;
  isbnCetak?: string | undefined;
  isbnDigital?: string | undefined;
  publishedAt?: string | undefined;
  status: BookStatus;
  royaltyRate: { cetak: number; digital: number };
  formats: BookFormat[];
};

export const BOOK_CATEGORIES = [
  "Fiksi",
  "Nonfiksi",
  "Puisi",
  "Pengembangan diri",
  "Anak & keluarga",
] as const;

export const books: Book[] = [
  {
    slug: "kota-di-balik-hujan",
    proyekId: "prj-2026-006",
    title: "Kota di Balik Hujan",
    author: "Nadia Pramesti",
    category: "Fiksi",
    price: 48000,
    format: ["Cetak", "PDF", "EPUB"],
    cover: "/covers/kota-hujan.png",
    highlight: "Buku baru",
    synopsis:
      "Seorang perencana kota kembali ke kampung halamannya yang banjir setiap musim, lalu menemukan bahwa yang paling sulit disusun ulang bukan jalan, melainkan ingatan orang-orang yang tinggal di sana.",
    description:
      "Kota di Balik Hujan mengikuti Laras, perencana kota muda yang ditugaskan membenahi drainase Kampung Pondok Salak. Antara rapat, pengukuran, dan air yang terus naik, Laras belajar mendengarkan cerita warga: toko kelontong yang tak mau pindah, jembatan yang jadi panggung anak-anak, dan ibu-ibu yang mencatat curah hujan lebih teliti daripada sensor kota. Novel ini adalah potret lembut tentang pembangunan yang menyentuh manusia, bukan sebaliknya.",
    pages: 288,
    dimensions: "13 × 19 cm",
    isbnCetak: "978-623-8811-02-4",
    isbnDigital: "978-623-8811-03-1",
    publishedAt: "2026-10-30",
    status: "terbit",
    royaltyRate: { cetak: 10, digital: 40 },
    formats: [
      {
        name: "Cetak",
        price: 96000,
        weightGram: 380,
        isbn: "978-623-8811-02-4",
        masterFile: "kota_hujan_cetak_final.pdf",
        active: true,
      },
      {
        name: "PDF",
        price: 54000,
        isbn: "978-623-8811-03-1",
        masterFile: "kota_hujan_master.pdf",
        active: true,
      },
      {
        name: "EPUB",
        price: 48000,
        isbn: "978-623-8811-03-1",
        masterFile: "kota_hujan_master.epub",
        active: true,
      },
    ],
  },
  {
    slug: "fiksi-fajar",
    title: "Fiksi Fajar",
    author: "Nadia Pramesti",
    category: "Fiksi",
    price: 45000,
    format: ["Cetak", "EPUB"],
    cover: "/covers/fiksi-fajar.png",
    highlight: "Pilihan editor",
    synopsis:
      "Sebelas cerita pendek tentang orang-orang yang bangun lebih pagi dari kota: penjaga turnstile, tukang bubur, dan mereka yang menyimpan pertanyaan besar untuk pagi yang masih gelap.",
    description:
      "Fiksi Fajar mengumpulkan sebelas cerita pendek yang seluruhnya berlangsung antara pukul tiga dan tujuh pagi. Ada juru parkir yang menghafal langkah orang-orang, pelayan warung 24 jam yang menolong pelanggan paling sunyi, dan penari yang berlatih di stasiun kosong. Cerita-cerita ini berbicara tentang kesempatan kedua yang datang sebelum matahari terbit.",
    pages: 204,
    dimensions: "13 × 19 cm",
    isbnCetak: "978-623-8811-05-5",
    isbnDigital: "978-623-8811-06-2",
    publishedAt: "2026-09-12",
    status: "terbit",
    royaltyRate: { cetak: 10, digital: 40 },
    formats: [
      {
        name: "Cetak",
        price: 89000,
        weightGram: 300,
        isbn: "978-623-8811-05-5",
        masterFile: "fiksi_fajar_cetak_final.pdf",
        active: true,
      },
      {
        name: "EPUB",
        price: 45000,
        isbn: "978-623-8811-06-2",
        masterFile: "fiksi_fajar_master.epub",
        active: true,
      },
    ],
  },
  {
    slug: "kebun-terakhir",
    title: "Kebun Terakhir",
    author: "Mira Sasmita",
    category: "Nonfiksi",
    price: 42000,
    format: ["Cetak", "PDF"],
    cover: "/covers/kebun-terakhir.png",
    synopsis:
      "Catatan lapangan tiga tahun di kebun komunitas pinggir tol: siapa yang menanam, apa yang tumbuh, dan mengapa lahan basah sekecil itu menyimpan hampir segalanya.",
    description:
      "Kebun Terakhir mendokumentasikan kebun komunitas di bantaran Kali Cipedes dari 2024 hingga 2026. Melalui jurnal lapangan, wawancara, dan foto, Mira Sasmita menuliskan ekonomi kecil di balik panen kangkung, politik lahan kota, dan cara tetangga yang tak pernah bertemu akhirnya mengenal satu sama lain lewat benih yang dipinjamkan.",
    pages: 176,
    dimensions: "14 × 21 cm",
    isbnCetak: "978-623-8811-08-6",
    isbnDigital: "978-623-8811-09-3",
    publishedAt: "2026-08-02",
    status: "terbit",
    royaltyRate: { cetak: 10, digital: 40 },
    formats: [
      {
        name: "Cetak",
        price: 78000,
        weightGram: 340,
        isbn: "978-623-8811-08-6",
        masterFile: "kebun_terakhir_cetak_final.pdf",
        active: true,
      },
      {
        name: "PDF",
        price: 42000,
        isbn: "978-623-8811-09-3",
        masterFile: "kebun_terakhir_master.pdf",
        active: true,
      },
    ],
  },
  {
    slug: "peta-bintang",
    title: "Peta Bintang",
    author: "Dimas Wicaksono",
    category: "Puisi",
    price: 38000,
    format: ["Cetak", "EPUB"],
    cover: "/covers/peta-bintang.png",
    synopsis:
      "Kumpulan puisi tentang arah: pelaut yang kehilangan kompas, anak yang memetakan langit-langit kamar, dan cinta yang menolak menjadi titik koordinat.",
    description:
      "Peta Bintang berisi 48 puisi yang ditulis Dimas Wicaksono di tiga kota pesisir. Puisi-puisi ini menimbang arah sebagai hal yang dipinjam — dari bintang, dari ibu, dari stasiun kereta terakhir — sebelum akhirnya setiap pembaca menyusun peta versinya sendiri.",
    pages: 96,
    dimensions: "12 × 18 cm",
    isbnCetak: "978-623-8811-11-6",
    isbnDigital: "978-623-8811-12-3",
    publishedAt: "2026-07-19",
    status: "terbit",
    royaltyRate: { cetak: 10, digital: 40 },
    formats: [
      {
        name: "Cetak",
        price: 69000,
        weightGram: 220,
        isbn: "978-623-8811-11-6",
        masterFile: "peta_bintang_cetak_final.pdf",
        active: true,
      },
      {
        name: "EPUB",
        price: 38000,
        isbn: "978-623-8811-12-3",
        masterFile: "peta_bintang_master.epub",
        active: true,
      },
    ],
  },
  {
    slug: "arah-angin",
    proyekId: "prj-2026-009",
    title: "Arah Angin",
    author: "Mira Sasmita",
    publisher: "Ruang Naskah",
    category: "Nonfiksi",
    price: 55000,
    format: [],
    plannedFormats: ["Cetak", "PDF", "EPUB"],
    cover: "/covers/kebun-terakhir.png",
    synopsis:
      "Catatan perjalanan maritim menyusuri jalur pelayaran tradisional di kawasan timur nusantara.",
    description:
      "Arah Angin menghimpun catatan lapangan, wawancara nakhoda perahu layar, dan peta jalur pelayaran tradisional di kawasan timur Indonesia. Buku ini sedang dalam tahap pengajuan ISBN cetak dan e-ISBN di Perpustakaan Nasional RI dan segera tersedia dalam format cetak (POD) serta digital.",
    pages: 256,
    dimensions: "14 × 21 cm",
    status: "pra_terbit",
    royaltyRate: { cetak: 10, digital: 40 },
    formats: [
      {
        name: "Cetak",
        price: 98000,
        weightGram: 360,
        isbn: "",
        masterFile: "arah_angin_cetak_final.pdf",
        active: false,
      },
      {
        name: "PDF",
        price: 55000,
        isbn: "",
        masterFile: "",
        active: false,
      },
      {
        name: "EPUB",
        price: 52000,
        isbn: "",
        masterFile: "",
        active: false,
      },
    ],
  },
];

export const getBook = (slug: string) => books.find((book) => book.slug === slug);

export type PublishingPackage = {
  code: string;
  name: string;
  price: number;
  description: string;
  features: string[];
  exemplarCopies: number;
  includedAddOns: string[];
  popular?: boolean;
  royaltyCetak?: number | undefined;
  royaltyDigital?: number | undefined;
  active?: boolean | undefined;
};

export type PublishingAddOn = {
  id: string;
  name: string;
  price: number;
  detail: string;
  active?: boolean | undefined;
};

export type BankAccount = {
  id: string;
  bank: string;
  number: string;
  holder: string;
  active: boolean;
};

export type QrisConfig = {
  imageUrl: string;
  merchantName: string;
  nmid?: string | undefined;
  /** Raw static QRIS payload decoded from the uploaded image. */
  payload?: string | undefined;
  merchantCity?: string | undefined;
  active: boolean;
};

export type ShippingRate = {
  courier: string;
  service: string;
  eta: string;
  price: number;
};

export type DigitalLicense = {
  id: string;
  orderCode: string;
  ownerName: string;
  ownerEmail: string;
  slug: string;
  title: string;
  author: string;
  cover: string;
  format: "PDF" | "EPUB";
  quotaLeft: number;
  maxQuota: number;
  active: boolean;
  licensedAt: string;
  resetRequested?: boolean;
};

export const publishingPackages: PublishingPackage[] = [
  {
    code: "BASIC",
    name: "Mandiri",
    price: 1490000,
    description: "Untuk penulis yang ingin mulai dengan langkah sederhana.",
    features: ["ISBN & e-ISBN", "Tata letak interior", "Terbit di toko buku", "5 buku cetak"],
    exemplarCopies: 5,
    includedAddOns: [],
  },
  {
    code: "STD",
    name: "Berkembang",
    price: 2790000,
    description: "Pendampingan menyeluruh dari naskah hingga siap dibaca.",
    features: ["Semua fitur Mandiri", "Suntingan profesional", "Desain sampul", "10 buku cetak"],
    exemplarCopies: 10,
    includedAddOns: [],
    popular: true,
  },
  {
    code: "PREMIUM",
    name: "Lengkap",
    price: 4590000,
    description: "Produksi premium dengan dukungan promosi dan distribusi.",
    features: [
      "Semua fitur Berkembang",
      "Penyuntingan substansi",
      "Paket promosi",
      "20 buku cetak",
    ],
    exemplarCopies: 20,
    includedAddOns: ["Suntingan substansi", "Paket promosi digital"],
  },
];

export const publishingAddOns: PublishingAddOn[] = [
  {
    id: "addon-substansi",
    name: "Suntingan substansi",
    price: 750000,
    detail: "Pendalaman alur dan isi naskah",
  },
  {
    id: "addon-ilustrasi",
    name: "Desain ilustrasi sampul",
    price: 450000,
    detail: "Satu konsep sampul khusus",
  },
  {
    id: "addon-promosi",
    name: "Paket promosi digital",
    price: 300000,
    detail: "Materi promosi untuk kanal digital",
  },
  {
    id: "addon-haki",
    name: "Pendaftaran HAKI",
    price: 550000,
    detail: "Pencatatan hak cipta atas nama penulis",
  },
];

export const bankAccounts: BankAccount[] = [
  {
    id: "bank-bca",
    bank: "BCA",
    number: "3820 1188 42",
    holder: "PT Ruang Naskah Cipta",
    active: true,
  },
  {
    id: "bank-bni",
    bank: "BNI",
    number: "088 3992 118",
    holder: "PT Ruang Naskah Cipta",
    active: true,
  },
];

export const shippingRates: ShippingRate[] = [
  { courier: "JNE", service: "Reguler", eta: "2–3 hari", price: 21000 },
  { courier: "SiCepat", service: "REG", eta: "2–4 hari", price: 17000 },
  { courier: "J&T", service: "Express", eta: "1–2 hari", price: 26000 },
  { courier: "AnterAja", service: "Same Day", eta: "Hari ini", price: 39000 },
];

// Konsisten 100% dengan order yang dibayar di adminOrders (1 lisensi per format item).
export const initialDigitalLicenses: DigitalLicense[] = [
  {
    id: "LIC-001",
    orderCode: "ORD-20261118-001",
    ownerName: "Dewi Anggraini",
    ownerEmail: "dewi.a@mail.com",
    slug: "kota-di-balik-hujan",
    title: "Kota di Balik Hujan",
    author: "Nadia Pramesti",
    cover: "/covers/kota-hujan.png",
    format: "PDF",
    quotaLeft: 2,
    maxQuota: 3,
    active: true,
    licensedAt: "18 Nov 2026",
  },
  {
    id: "LIC-002",
    orderCode: "ORD-20261118-001",
    ownerName: "Dewi Anggraini",
    ownerEmail: "dewi.a@mail.com",
    slug: "fiksi-fajar",
    title: "Fiksi Fajar",
    author: "Nadia Pramesti",
    cover: "/covers/fiksi-fajar.png",
    format: "EPUB",
    quotaLeft: 0,
    maxQuota: 3,
    active: true,
    licensedAt: "18 Nov 2026",
    resetRequested: true,
  },
  {
    id: "LIC-003",
    orderCode: "ORD-20261116-007",
    ownerName: "Maya Putri",
    ownerEmail: "maya.putri@mail.com",
    slug: "kebun-terakhir",
    title: "Kebun Terakhir",
    author: "Mira Sasmita",
    cover: "/covers/kebun-terakhir.png",
    format: "PDF",
    quotaLeft: 3,
    maxQuota: 3,
    active: true,
    licensedAt: "16 Nov 2026",
  },
];

export const formatRupiah = (value: number) => `Rp${Math.round(value).toLocaleString("id-ID")}`;

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export const POD_NOTICE =
  "Dicetak setelah pesanan dibayar — lead time cetak 3–5 hari kerja (estimasi tiba 5–8 hari kerja).";
