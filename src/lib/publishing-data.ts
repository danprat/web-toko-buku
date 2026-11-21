export type BookFormat = {
  name: "Cetak" | "PDF" | "EPUB";
  price: number;
  weightGram?: number;
  isbn?: string;
  active: boolean;
};

export type Book = {
  slug: string;
  title: string;
  author: string;
  category: string;
  price: number;
  format: string[];
  cover: string;
  highlight?: string;
  synopsis: string;
  description: string;
  pages?: number;
  dimensions?: string;
  isbnCetak?: string;
  isbnDigital?: string;
  publishedAt?: string;
  formats: BookFormat[];
};

export const books: Book[] = [
  {
    slug: "kota-di-balik-hujan",
    title: "Kota di Balik Hujan",
    author: "Nadia Pramesti",
    category: "Fiksi",
    price: 96000,
    format: ["Cetak", "PDF", "EPUB"],
    cover: "/covers/kota-hujan.png",
    highlight: "Buku baru",
    synopsis:
      "Seorang perencana kota kembali ke kampung halamannya yang banjir setiap musim, lalu menemukan bahwa yang paling sulit disusun ulang bukan jalan, melainkan ingatan orang-orang yang tinggal di sana.",
    description:
      "Kota di Balik Hujan mengikuti Laras, perencana kota muda yang ditugaskan membenahi drainase Kampung Pondok Salak. Antara rapat, pengukuran, dan air yang terus naik, Laras belajar mendengarkan cerita warga: tokok kelontong yang tak mau pindah, jembatan yang jadi panggung anak-anak, dan ibu-ibu yang mencatat curah hujan lebih teliti daripada sensor kota. Novel ini adalah potret lembut tentang pembangunan yang menyentuh manusia, bukan sebaliknya.",
    pages: 288,
    dimensions: "13 × 19 cm",
    isbnCetak: "978-623-8811-02-4",
    isbnDigital: "978-623-8811-03-1",
    publishedAt: "2026-10-30",
    formats: [
      { name: "Cetak", price: 96000, weightGram: 380, isbn: "978-623-8811-02-4", active: true },
      { name: "PDF", price: 54000, isbn: "978-623-8811-03-1", active: true },
      { name: "EPUB", price: 48000, isbn: "978-623-8811-03-1", active: true },
    ],
  },
  {
    slug: "fiksi-fajar",
    title: "Fiksi Fajar",
    author: "Nadia Pramesti",
    category: "Fiksi",
    price: 89000,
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
    formats: [
      { name: "Cetak", price: 89000, weightGram: 300, isbn: "978-623-8811-05-5", active: true },
      { name: "EPUB", price: 45000, isbn: "978-623-8811-06-2", active: true },
    ],
  },
  {
    slug: "kebun-terakhir",
    title: "Kebun Terakhir",
    author: "Mira Sasmita",
    category: "Nonfiksi",
    price: 78000,
    format: ["Cetak", "PDF"],
    cover: "/covers/kebun-terakhir.png",
    synopsis:
      "Catatan lapangan tiga tahun di kebun komunitas pinggir tol: siapa yang menanam, apa yang tumbuh, dan mengapa lahan basah sekecil itu menyimpan hampir segalanya.",
    description:
      "Kebun Terakhir mendokumentasikan kebun komunitas di bantaran Kali Cipedes dari 2024 hingga 2026. Melalui jurnal lapangan, wawancara, dan foto, Mira Sasmita menuliskan ekonomi kecil di balik panen kangkung, politik lahan kota, dan cara tetangga yang tak pernah bertemu akhirnya mengenal satu sama lain lewat benih yang dipinjamkan.",
    pages: 176,
    dimensions: "14 × 21 cm",
    isbnCetak: "978-623-8811-08-6",
    publishedAt: "2026-08-02",
    formats: [
      { name: "Cetak", price: 78000, weightGram: 340, isbn: "978-623-8811-08-6", active: true },
      { name: "PDF", price: 42000, isbn: "978-623-8811-09-3", active: true },
    ],
  },
  {
    slug: "peta-bintang",
    title: "Peta Bintang",
    author: "Dimas Wicaksono",
    category: "Puisi",
    price: 69000,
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
    formats: [
      { name: "Cetak", price: 69000, weightGram: 220, isbn: "978-623-8811-11-6", active: true },
      { name: "EPUB", price: 38000, isbn: "978-623-8811-12-3", active: true },
    ],
  },
];

export const getBook = (slug: string) => books.find((book) => book.slug === slug);

export const publishingPackages = [
  {
    name: "Mandiri",
    price: 1490000,
    description: "Untuk penulis yang ingin mulai dengan langkah sederhana.",
    features: ["ISBN & e-ISBN", "Tata letak interior", "Terbit di toko buku", "5 buku cetak"],
    exemplarCopies: 5,
  },
  {
    name: "Berkembang",
    price: 2790000,
    description: "Pendampingan menyeluruh dari naskah hingga siap dibaca.",
    features: ["Semua fitur Mandiri", "Suntingan profesional", "Desain sampul", "10 buku cetak"],
    exemplarCopies: 10,
    popular: true,
  },
  {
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
  },
];

export const publishingAddOns = [
  { name: "Suntingan substansi", price: 750000, detail: "Pendalaman alur dan isi naskah" },
  { name: "Desain ilustrasi sampul", price: 450000, detail: "Satu konsep sampul khusus" },
  { name: "Paket promosi digital", price: 300000, detail: "Materi promosi untuk kanal digital" },
  { name: "Pendaftaran HAKI", price: 550000, detail: "Pencatatan hak cipta atas nama penulis" },
];

export const bankAccounts = [
  { bank: "BCA", number: "3820 1188 42", holder: "PT Ruang Naskah Cipta" },
  { bank: "BNI", number: "088 3992 118", holder: "PT Ruang Naskah Cipta" },
];

export const shippingRates = [
  { courier: "JNE", service: "Reguler", eta: "2–3 hari", price: 21000 },
  { courier: "SiCepat", service: "REG", eta: "2–4 hari", price: 17000 },
  { courier: "J&T", service: "Express", eta: "1–2 hari", price: 26000 },
  { courier: "AnterAja", service: "Same Day", eta: "Hari ini", price: 39000 },
];

export const libraryItems = [
  {
    slug: "kota-di-balik-hujan",
    title: "Kota di Balik Hujan",
    author: "Nadia Pramesti",
    cover: "/covers/kota-hujan.png",
    formats: ["PDF", "EPUB"],
    quotaLeft: 2,
    orderCode: "ORD-20261118-001",
    licensedAt: "18 Nov 2026",
  },
  {
    slug: "fiksi-fajar",
    title: "Fiksi Fajar",
    author: "Nadia Pramesti",
    cover: "/covers/fiksi-fajar.png",
    formats: ["EPUB"],
    quotaLeft: 0,
    orderCode: "ORD-20261118-001",
    licensedAt: "18 Nov 2026",
  },
];

export const formatRupiah = (value: number) => `Rp${value.toLocaleString("id-ID")}`;

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export const POD_NOTICE = "Dicetak setelah pesanan dibayar — estimasi kirim 7–10 hari kerja.";
