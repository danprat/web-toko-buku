# 05 — Spesifikasi UI/UX

> Satu web app responsive (mobile-first), gaya **modern clean**, bahasa Indonesia, mata uang Rupiah.
> Wireframe pendamping: folder `wireframes/` (low-fidelity, HTML).

---

## 1. Prinsip desain

1. **Mobile-first** — storefront & dashboard penulis dirancang di layar 360–430px dulu; admin boleh lebih padat (tetap usable di mobile).
2. **Satu aksi utama per layar** — penulis yang menunggu approval harus langsung tahu di mana harus menekan apa. Status diceritakan dengan kalimat, bukan cuma warna.
3. **Uang selalu eksplisit** — nominal, batas waktu, dan status pembayaran ditampilkan lengkap (transfer manual menuntut kejelasan).
4. **Status progres tidak pernah kosong** — setiap entitas (proyek, order, verifikasi) selalu punya badge status + estimasi waktu berikutnya.
5. **Aksesibilitas dasar** — kontras AA, tap target ≥44px, label form selalu terlihat (bukan placeholder-only), focus ring jelas.
6. **Bahasa Indonesia untuk semua copy**, istilah teknis boleh Inggris yang lazim (PDF, EPUB, tracking).

## 2. Design tokens

### Warna

| Token             | Nilai                               | Pakai                              |
| ----------------- | ----------------------------------- | ---------------------------------- |
| `--primary`       | `#2563EB` (blue-600)                | Tombol utama, link, aksen aktif    |
| `--primary-hover` | `#1D4ED8`                           | Hover/pressed                      |
| `--bg`            | `#FFFFFF`                           | Latar halaman                      |
| `--surface`       | `#F8FAFC` (slate-50)                | Kartu, section zebra, tabel header |
| `--border`        | `#E2E8F0` (slate-200)               | Garis kartu/tabel/input            |
| `--text`          | `#0F172A` (slate-900)               | Teks utama                         |
| `--text-2`        | `#64748B` (slate-500)               | Teks sekunder/meta                 |
| `--success`       | `#16A34A`                           | Status selesai/terverifikasi       |
| `--warning`       | `#D97706`                           | Menunggu aksi/kadaluarsa           |
| `--danger`        | `#DC2626`                           | Ditolak/refund/error               |
| `--accent-badge`  | `#EFF6FF` (blue-50) + text blue-700 | Badge info                         |

### Tipografi & spasi

- Font: **Inter** (fallback system-ui). Serif tidak dipakai (bukan identitas editorial).
- Skala: 12 (meta) / 14 (body) / 16 (body-lg) / 20 (h3) / 24 (h2) / 32 (h1). Judul semibold, body regular.
- Spacing grid 4px (4/8/12/16/24/32/48). Radius: 8px (input/kecil), 12px (kartu), 999px (badge/pill).
- Shadow: hanya di elemen mengambang (dropdown, modal) — `0 4px 16px rgba(15,23,42,.08)`.
- Format uang: `Rp90.000` (tanpa desimal); tanggal `21 Nov 2026`; countdown `3 j 12 mnt`.

### Breakpoint

| Nama | Lebar | Perilaku                                                        |
| ---- | ----- | --------------------------------------------------------------- |
| `sm` | ≥640  | Grid produk 2 kolom                                             |
| `md` | ≥768  | Dashboard penulis: sidebar muncul                               |
| `lg` | ≥1024 | Admin layout penuh (sidebar + tabel lebar); grid produk 4 kolom |

## 3. Navigasi global

### Storefront (publik)

- **Top bar**: logo · Katalog · Jasa Penerbitan · pencarian · ikon keranjang (dengan count) · ikon akun (dropdown: Pesanan, Library Digital, Keluar / masuk-daftar).
- Mobile: top bar sama, menu akun jadi drawer; tidak perlu bottom nav (aksi utama = browsing & beli).

### Dashboard penulis (`/penulis`)

- Sidebar kiri (md+): Ringkasan · Proyek Saya · Ajukan Terbit (CTA) · Royalti · Profil & Rekening · Notifikasi.
- Mobile: header + tab horizontal di bawah header (scrollable).

### Admin (`/admin`)

- Sidebar kiri permanen: Dashboard · Verifikasi Pembayaran (badge count) · Proyek (badge) · ISBN · Toko · Pesanan (badge) · Keuangan & Royalti · Pengaturan.
- Ring/indikator merah = antrean butuh aksi. Urutan sidebar = urutan kerja harian admin.

## 4. Komponen inti

| Komponen            | Variasi & aturan                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ProductCard**     | Cover (rasio 2:3), judul (2 baris max), penulis, harga termurah, badge format (Cetak/PDF/EPUB). Hover: shadow. Skeleton saat load.                                                    |
| **BadgeStatus**     | Pill kecil warna semantik: `Menunggu Verifikasi` (warning), `Diproses` (accent), `Dikirim` (accent), `Selesai/Terbit` (success), `Ditolak/Refund` (danger). Konsisten di semua modul. |
| **TimelineTahap**   | Komponen signature dashboard penulis: horizontal stepper (mobile: vertical) dengan titik status per tahap produksi + tanggal + CTA bila tahap menunggu approval.                      |
| **ThreadRevisi**    | Daftar pesan kronologis per tahap: avatar/kiri admin & kanan penulis, lampiran file (chip file dengan ikon + ukuran), timestamp. Input: textarea + upload.                            |
| **UploadBukti**     | Dropzone tunggal (JPG/PNG/PDF ≤5MB) + form nama pengirim/bank/nominal + preview gambar sebelum submit. Validasi nominal vs tagihan inline.                                            |
| **TabelAdmin**      | Dense (row 44px), kolom utama: kode/waktu/entitas/status/aksi. Filter chip di atas tabel. Sorting kolom waktu default desc. Pagination 25/baris.                                      |
| **CardMetrik**      | Angka besar + label + delta. Admin dashboard & royalti.                                                                                                                               |
| **ModalKonfirmasi** | Untuk aksi tak terbalikkan (approve tahap, tolak pembayaran, tandai dibayar): judul, konsekuensi, field wajib (alasan/bukti), tombol dua kata.                                        |
| **Toast**           | Sukses/error setelah aksi; auto-dismiss 4 detik; tidak menahan info penting (info penting → halaman status).                                                                          |
| **EmptyState**      | Ilustrasi garis + judul + CTA. Contoh: "Belum ada proyek — Mulai terbitkan buku pertama Anda".                                                                                        |

## 5. Spesifikasi halaman

### 5.A Storefront (publik)

#### A1. Beranda — `wireframes/storefront-beranda.html`

- **Tujuan**: konversi dua arah — beli buku & mulai ajukan terbit.
- **Layout**: hero (headline + CTA "Mulai Terbitkan Buku" + ilustrasi) → strip paket penerbitan (3 kartu ringkas + CTA) → "Buku Baru" (grid 4/2) → kategori populer (chips) → "Terlaris" → footer (syarat, kontak, sosial).
- **State**: katalog kosong → hero + paket tetap tampil (bisnis jasa tetap jualan).

#### A2. Katalog — `wireframes/storefront-katalog.html`

- **Filter** (sidebar desktop; sheet bottom di mobile): format (checkbox), kategori (checkbox), rentang harga (slider), sort (dropdown: terbaru/terlaris/harga).
- **Grid produk** 4/3/2 kolom, hasil count di atas, load-more (bukan infinite — SEO & UX lebih jelas).
- **Empty**: "Tidak ada buku untuk filter ini" + tombol reset.

#### A3. Detail buku — `wireframes/storefront-detail-buku.html`

- Kiri: cover besar + thumbnail. Kanan: judul (h1), penulis, badge kategori, ISBN, halaman/dimensi (cetak), sinopsis (expandable), **pemilih format** (radio card: Cetak — stok tak terbatas (POD), PDF, EPUB — masing-masing harga) → tombol `Tambah ke Keranjang`.
- Info POD ditampilkan jujur: "Dicetak setelah pesanan dibayar — estimasi kirim 7–10 hari kerja".
- Tab/bagian bawah: Deskripsi lengkap · Detail cetak · Cara digital (watermark, kuota unduh).
- **Digital-only**: sembunyikan blok alamat/ongkir di checkout nanti.

#### A4. Jasa penerbitan — `wireframes/storefront-jasa-penerbitan.html`

- Hero singkat + **3 kartu paket** (nama, harga besar, daftar fitur dengan ikon centang, eksemplar termasuk, CTA "Pilih Paket") — paket tengah diberi ring "Paling Dipilih".
- Tabel/grid **add-on** (harga per layanan, tombol pilih).
- FAQ accordion + langkah "Bagaimana prosesnya?" (4 step: pilih paket → submit draft → produksi & approval → terbit & royalti).
- Halaman ini jualan: angka & kriteria jelas, tanpa jargon.

#### A5. Checkout — `wireframes/storefront-checkout.html`

- Stepper: Keranjang → Alamat & Ongkir → Pembayaran.
- **Alamat**: form + dropdown buku alamat; validasi (nama, telp 08…, alamat lengkap, kecamatan/kota via API provider).
- **Ongkir**: setelah alamat valid → list rate kurir (radio card: nama kurir, layanan, estimasi hari, nominal). Berat dihitung otomatis.
- **Ringkasan sticky** (mobile: sheet di bawah): subtotal, ongkir, total.
- **Pembayaran**: order dibuat → halaman instruksi: daftar rekening (copy-to-clipboard per field), nominal, countdown kadaluarsa, **UploadBukti**. Status order selalu tampil di atas (badge).
- **Error states**: bukti >5MB; kurir tidak tersedia (fallback: hubungi admin); kadaluarsa → tombol "Perpanjang 48 jam" (bukan order baru bila belum pernah bayar).

#### A6. Library Digital (pembaca) — `wireframes/pembaca-library.html`

- Grid kartu: cover + judul + format + tombol Download + sisa kuota (chip "2× lagi").
- Modal download: pilih format (PDF/EPUB), disclaimer watermark (nama & email tercantum), konfirmasi → unduh.
- Empty state: "Buku digital yang Anda beli akan muncul di sini" + CTA ke katalog.
- Kuota habis: tombol jadi "Minta reset kuota" → status permintaan terlihat.

#### A7. Riwayat pesanan (pembaca)

- List kartu: kode, tanggal, badge status, thumbnail item, total, tombol detail.
- **Detail pesanan**: timeline status (5 langkah: dibayar → dicetak → dikemas → dikirim → selesai) + resi + link tracking eksternal + item list (digital: link ke library) + tombol "Konfirmasi terima".

### 5.B Dashboard Penulis

#### B1. Ringkasan — `wireframes/penulis-dashboard.html`

- Kartu atas: **Proyek aktif** (judul + tahap sekarang + CTA kontekstual: "Tinjau naskah"/"Lihat progres") · **Saldo royalti** (angka + status ambang payout) · **Eksemplar saya** (status kirim).
- Bawah: daftar proyek (kartu ringkas) + CTA "Ajukan Terbit".
- Kosong pertama kali: onboarding 3 langkah (pilih paket → submit → approve produksi).

#### B2. Pengajuan baru

- Wizard 3 langkah: **Paket & add-on** (ringkasan harga live) → **Data buku** (form §3.1 doc 02; file draft drag&drop, progress upload) → **Pembayaran** (invoice + rekening + UploadBukti).
- Draft autosave per langkah; kembali boleh; submit = kunci paket.

#### B3. Detail proyek — `wireframes/penulis-proyek-detail.html`

- **Halaman terpenting dashboard penulis.** Struktur:
  1. Header: judul buku + kode proyek + BadgeStatus tahap + estimasi selesai.
  2. **TimelineTahap** (7 tahap: Pembayaran ✓, Kurasi ✓, Editing ●, Layout&Cover ○, Proof ○, ISBN ○, Terbit ○).
  3. **Panel tahap aktif**: hasil file (kartu download), catatan admin, dan **dua aksi besar**: `Setuju — Lanjut` (modal konfirmasi tentang terkunci) dan `Ajukan Revisi` (form komentar + file).
  4. **ThreadRevisi** tahap aktif di bawahnya.
  5. Riwayat tahap sebelumnya (accordion, read-only).
- **Notifikasi badge** di sidebar ketika ada tahap menunggu approval penulis.
- State pembayaran: panel menampilkan instruksi transfer + UploadBukti (alur sama dengan checkout).
- State ditolak kurasi: banner danger + alasan + status refund.

#### B4. Royalti

- Kartu saldo besar + keterangan ambang payout (progress bar ke min. payout).
- Tabel ledger: tanggal, keterangan ("Penjualan 2× cetak — Fiksi Fajar"), tipe, nominal (+/−), saldo.
- Riwayat payout: periode, nominal, status (diproses/dibayar), tanggal.

#### B5. Profil & Rekening

- Form identitas kontrak (nama lengkap sesuai KTP, NIK, alamat) + **rekening payout** (bank, nomor, atas nama) dengan konfirmasi dua kali input nomor rekening.
- Catatan kecil: "Rekening wajib benar — royalti dikirim ke sini".

### 5.C Admin

#### C1. Dashboard — `wireframes/admin-dashboard.html`

- Baris **CardMetrik** = antrean kerja: Verifikasi menunggu (N) · Proyek butuh aksi (N) · Order baru/perlu cetak (N) · Royalti to-pay periode ini (Rp) · Buku terbit (N).
- Grafik penjualan 30 hari (cetak vs digital) + tabel "5 aktivitas terbaru".
- Prinsip: admin membuka dashboard dan langsung tahu urutan kerja hari ini — semua kartu antrean bisa diklik ke modul terkait.

#### C2. Verifikasi pembayaran — `wireframes/admin-verifikasi-pembayaran.html`

- Tabel antrean: waktu upload, jenis (Jasa/Order), kode invoice, pihak, nominal expected vs nominal dilaporkan, badge umur (>24 jam = warning).
- **Detail verifikasi (panel/modal)**: bukti transfer (gambar besar), data pengirim, invoice, tombol `Verifikasi` (konfirmasi) & `Tolak` (wajib alasan → catatan dikirim ke user).
- Filter: jenis, umur, status.

#### C3. Proyek (kurasi & produksi) — `wireframes/admin-proyek-detail.html`

- List proyek dengan filter status (chip per status, default: "Butuh aksi").
- **Detail proyek** (cerminan B3 tapi sisi admin):
  1. Header: judul, penulis, paket+addon, kode, status.
  2. Panel tahap aktif: **upload hasil** (file), catatan ke penulis, tombol `Minta Approval Penulis`.
  3. Panel kurasi (khusus status kurasi): checklist kelayakan + tombol `Terima` / `Tolak + Refund` (modal: alasan wajib, nominal refund, konfirmasi).
  4. ThreadRevisi (bisa membalas), lampiran, riwayat tahap.
- Sidetab: data penulis (kontrak), file-file proyek (semua versi).

#### C4. ISBN

- Tabel proyek tahap ISBN: judul, tanggal ajukan, status (diajukan/terbit), field **ISBN cetak** & **ISBN digital** (inline edit), checklist legal (deposit eksemplar, HAKI).
- Reminder visual untuk item menggantung >14 hari.

#### C5. Toko

- Tabel buku: cover mini, judul, format aktif, harga, status, aksi.
- **Form buku**: metadata + **kelola format** (tabel per format: harga, berat, ISBN, file master, aktif toggle) — validasi ISBN & file sebelum aktif (doc 03 §5).
- Form "Siap Terbit" proyek = form buku yang sama dengan prefilled dari proyek + set rate royalti per format (field terakhir sebelum terbit).

#### C6. Pesanan — `wireframes/admin-pesanan-detail.html`

- Tabel order: kode, tanggal, pembeli, item ringkas, total, badge status, filter chip per status + search kode.
- **Detail order**:
  - Item list (jenis fisik/digital; digital: status lisensi).
  - **Panel aksi sesuai status**: `dibayar` → tombol "Mulai cetak"; `diproses_cetak` → "Cetak selesai"; `dikemas` → **Buat Shipment** (modal pilih kurir sesuai pilihan pembaca → resi otomatis dari API); `dikirim` → link tracking + "Tandai selesai".
  - Komplain: tombol "Buat kirim ulang (POD baru)" / "Refund" (modal, alasan, nominal).
  - Info pembeli + alamat (copyable).

#### C7. Keuangan & Royalti

- Tab **Payout**: tombol "Generate payout periode ini" → tabel proposal: penulis, saldo, rekening, netto; aksi per baris "Transfer & tandai dibayar" (modal: konfirmasi rekening + upload bukti) / "Roll-over (alasan)".
- Tab **Ledger**: filter penulis/periode/tipe; total hutang royalti di header.
- Tab **Refund**: daftar refund & status bukti.
- Tab **Laporan**: arus kas, pendapatan per lini (doc 04 §5).

#### C8. Pengaturan

- Sub-halaman: **Paket & Add-on** (CRUD, harga, fitur list) · **Royalti default** (rate per format) · **Pembayaran** (daftar rekening bank aktif, kadaluarsa) · **Pengiriman** (API key Biteship/RajaOngkir, kurir aktif) · **Pengaturan umum** (min payout, max download, lead time, teks legal/FAQ statis).

## 6. Pola state & error global

| Situasi           | Pola                                                              |
| ----------------- | ----------------------------------------------------------------- |
| Loading           | Skeleton card/tabel (bukan spinner penuh halaman)                 |
| Empty             | EmptyState dengan CTA (setiap halaman punya CTA berbeda)          |
| Error form        | Inline di bawah field + ring merah; summary di atas bila >3 error |
| Error jaringan    | Toast + tombol coba lagi inline                                   |
| File upload gagal | Chip file jadi merah + retry                                      |
| Sesi berakhir     | Redirect ke login dengan `next` param                             |

## 7. Wireframe pendamping

File low-fidelity (hanya struktur & anotasi, bukan visual final):

| File                                          | Layar                     |
| --------------------------------------------- | ------------------------- |
| `wireframes/index.html`                       | Indeks + sitemap navigasi |
| `wireframes/storefront-beranda.html`          | A1                        |
| `wireframes/storefront-katalog.html`          | A2                        |
| `wireframes/storefront-detail-buku.html`      | A3                        |
| `wireframes/storefront-jasa-penerbitan.html`  | A4                        |
| `wireframes/storefront-checkout.html`         | A5                        |
| `wireframes/pembaca-library.html`             | A6                        |
| `wireframes/penulis-dashboard.html`           | B1                        |
| `wireframes/penulis-proyek-detail.html`       | B3                        |
| `wireframes/admin-dashboard.html`             | C1                        |
| `wireframes/admin-verifikasi-pembayaran.html` | C2                        |
| `wireframes/admin-proyek-detail.html`         | C3                        |
| `wireframes/admin-pesanan-detail.html`        | C6                        |

Halaman lain (A7, B2, B4, B5, C4–C8) cukup mengikuti pola komponen yang sama — tidak dibuat wireframe terpisah untuk menjaga fokus.
