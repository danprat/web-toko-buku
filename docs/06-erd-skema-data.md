# 06 — ERD & Skema Data

> Skema relasional untuk seluruh platform. Konvensi: snake_case, `id` UUID PK (kecuali tabel lookup kecil), semua tabel punya `created_at` / `updated_at` (tidak diulang di daftar kolom). Uang = integer rupiah (tanpa desimal).

---

## 1. Diagram entitas (mermaid)

```mermaid
erDiagram
  users ||--o| author_profiles : "1:1 bila penulis"
  users ||--o{ proyek_buku : mengajukan
  users ||--o{ pesanan : membeli
  users ||--o{ lisensi_digital : memiliki
  users ||--o{ notifikasi : menerima

  paket ||--o{ proyek_buku : dipilih
  addon ||--o{ proyek_addon : diambil
  proyek_buku ||--o{ proyek_addon : punya
  proyek_buku ||--o{ tahap_produksi : berisi
  tahap_produksi ||--o{ revisi : thread
  proyek_buku ||--o| isbn_pengajuan : dicatat
  proyek_buku ||--o| buku_toko : "melahirkan listing"

  invoice ||--o{ pembayaran : "1 bukti = 1 pembayaran"
  invoice ||--o{ refund : boleh_direfund
  proyek_buku ||--o{ invoice : jasa
  pesanan ||--o| invoice : order

  buku_toko ||--o{ format_buku : punya_format
  format_buku ||--o{ pesanan_item : terjual
  pesanan ||--o{ pesanan_item : berisi
  pesanan_item ||--o| lisensi_digital : "jika digital"
  pesanan_item ||--o{ royalti_ledger : memicu
  users ||--o{ payout_royalti : menerima
  payout_royalti ||--o{ royalti_ledger : "entri payout"
  rekening_bank ||--o{ pembayaran : tujuan_transfer
```

## 2. Domain: pengguna

### `users`

| Kolom               | Tipe                                                                           | Ket                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `id`                | uuid pk                                                                        |                                                                                                                         |
| `nama`              | varchar 100                                                                    |                                                                                                                         |
| `email`             | varchar 150 unique                                                             | lowercase                                                                                                               |
| `phone`             | varchar 20                                                                     |                                                                                                                         |
| `password_hash`     | varchar 255                                                                    |                                                                                                                         |
| `role`              | enum `pembaca`,`penulis`,`admin` + kapabilitas ganda (`is_author`, `is_admin`) | Setiap akun terautentikasi dapat berbelanja sekaligus mengajukan naskah (`author_profiles` dibuat saat mulai pengajuan) |
| `email_verified_at` | timestamp nullable                                                             |                                                                                                                         |
| `is_active`         | bool                                                                           | blokir akun                                                                                                             |

### `author_profiles`

| Kolom                                    | Tipe                 | Ket                                                        |
| ---------------------------------------- | -------------------- | ---------------------------------------------------------- |
| `user_id`                                | uuid fk users unique |                                                            |
| `nama_lengkap_ktp`                       | varchar 100          | untuk kontrak                                              |
| `nik`                                    | varchar 16           | untuk kontrak                                              |
| `alamat`                                 | text                 | alamat sesuai KTP (kontrak)                                |
| `alamat_pengiriman`                      | jsonb                | alamat kirim eksemplar (alamat, kecamatan, kota, kode_pos) |
| `bank_nama`, `bank_no`, `bank_atas_nama` | varchar              | payout royalti                                             |
| `bank_verified`                          | bool                 | admin cek sebelum payout pertama                           |

## 3. Domain: jasa penerbitan

### `paket`

| Kolom                              | Tipe                 | Ket                          |
| ---------------------------------- | -------------------- | ---------------------------- |
| `id`                               | uuid pk              |                              |
| `kode`                             | varchar 20 unique    | `BASIC`,`STD`,`PREMIUM`      |
| `nama`, `deskripsi`                | varchar/text         |                              |
| `harga`                            | integer              | full di depan                |
| `fitur`                            | jsonb                | list fitur untuk kartu paket |
| `eksemplar_cetak`                  | integer              | copies ke penulis            |
| `royalti_cetak`, `royalti_digital` | integer (bps atau %) | default rate paket           |
| `aktif`, `urutan`                  | bool, int            |                              |

### `addon`

`id, nama, deskripsi, harga, aktif` — layanan tambahan (HAKI, ilustrasi, promosi, dst).

### `proyek_buku`

| Kolom                                 | Tipe                                                                                                                                           | Ket                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `id`                                  | uuid pk                                                                                                                                        |                                 |
| `kode`                                | varchar unique                                                                                                                                 | `PRJ-2026-001`                  |
| `user_id`                             | fk users                                                                                                                                       | penulis                         |
| `paket_id`                            | fk paket                                                                                                                                       | snapshot harga di invoice       |
| `judul`, `penulis_tampil`, `kategori` | varchar                                                                                                                                        |                                 |
| `sinopsis`, `target_pembaca`          | text                                                                                                                                           |                                 |
| `estimasi_halaman`, `jumlah_kata`     | integer                                                                                                                                        |                                 |
| `file_draft_path`                     | varchar                                                                                                                                        | upload awal                     |
| `status`                              | enum `draft`,`menunggu_verifikasi`,`kurasi`,`ditolak_refund`,`editing`,`layout_cover`,`proof_cetak`,`isbn`,`siap_terbit`,`terbit`,`dibatalkan` | state machine doc 02            |
| `alasan_tolak`                        | text nullable                                                                                                                                  | dari kurasi                     |
| `royalti_cetak`, `royalti_digital`    | integer nullable                                                                                                                               | override final saat siap terbit |

### `proyek_addon`

`proyek_id fk, addon_id fk, harga_snapshot` — unique (proyek_id, addon_id).

### `tahap_produksi`

| Kolom                    | Tipe                                                                           | Ket                                       |
| ------------------------ | ------------------------------------------------------------------------------ | ----------------------------------------- |
| `id`, `proyek_id fk`     |                                                                                |                                           |
| `tahap`                  | enum `kurasi`,`editing`,`layout_cover`,`proof_cetak`,`isbn`,`siap_terbit`      |                                           |
| `status`                 | enum `belum_mulai`,`proses`,`menunggu_approval`,`revisi`,`disetujui`,`selesai` | `revisi` = admin mengerjakan round revisi |
| `file_output_path`       | varchar nullable                                                               | hasil tahap                               |
| `catatan_admin`          | text                                                                           | instruksi ke penulis                      |
| `mulai_at`, `selesai_at` | timestamp                                                                      |                                           |

Index: `(proyek_id, tahap)` unique; `status` untuk antrean admin.

### `revisi`

| Kolom               | Tipe                   | Ket                 |
| ------------------- | ---------------------- | ------------------- |
| `id`, `tahap_id fk` |                        |                     |
| `pengirim`          | enum `penulis`,`admin` |                     |
| `pesan`             | text                   |                     |
| `file_path`         | varchar nullable       | lampiran            |
| `round_no`          | integer                | increment per tahap |

### `isbn_pengajuan`

| Kolom                        | Tipe                                      | Ket                                             |
| ---------------------------- | ----------------------------------------- | ----------------------------------------------- |
| `id`, `proyek_id fk unique`  |                                           |                                                 |
| `status`                     | enum `belum_diajukan`,`diajukan`,`terbit` |                                                 |
| `isbn_cetak`, `isbn_digital` | varchar 13 nullable                       | unik per format                                 |
| `product_slug`               | varchar nullable                          | tautan `/buku/<slug>` untuk syarat Perpusnas RI |
| `diajukan_at`, `terbit_at`   | timestamp                                 |                                                 |
| `checklist_legal`            | jsonb                                     | deposit eksemplar, HAKI, dsb.                   |

## 4. Domain: toko

### `buku_toko`

`id, proyek_id fk nullable (buku non-proyek = null), judul, penulis, penerbit, slug unique, kategori, sinopsis, deskripsi, cover_path, isbn_cetak, isbn_digital, halaman, dimensi, status (draft|pra_terbit|terbit|arsip), terbit_at`

### `format_buku`

| Kolom                   | Tipe                      | Ket                                       |
| ----------------------- | ------------------------- | ----------------------------------------- |
| `id`, `buku_toko_id fk` |                           |                                           |
| `format`                | enum `cetak`,`pdf`,`epub` |                                           |
| `harga`                 | integer                   | basis royalti                             |
| `harga_diskon`          | integer nullable          | + `diskon_mulai_at`, `diskon_selesai_at`  |
| `berat_gram`            | integer                   | wajib cetak (ongkir)                      |
| `isbn`                  | varchar 20 nullable       | nomor ISBN/e-ISBN spesifik per format     |
| `file_master_path`      | varchar                   | cetak = file siap-cetak; digital = master |
| `aktif`                 | bool                      | validasi ISBN + file sebelum true         |

Index: `(buku_toko_id, format)` unique.

## 5. Domain: pesanan

### `pesanan`

| Kolom                                 | Tipe                                                                                                                                                  | Ket                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `id`, `kode`                          | unique                                                                                                                                                | `ORD-20261121-001`                     |
| `user_id`                             | fk users                                                                                                                                              | pembeli                                |
| `jenis`                               | enum `toko`,`eksemplar_penulis`                                                                                                                       | eksemplar penulis = tanpa invoice      |
| `proyek_id`                           | fk nullable                                                                                                                                           | sumber eksemplar_penulis               |
| `status`                              | enum `menunggu_pembayaran`,`menunggu_verifikasi`,`dibayar`,`diproses_cetak`,`dikemas`,`dikirim`,`selesai`,`dibatalkan`,`direfund_sebagian`,`direfund` |                                        |
| `subtotal`, `ongkir`, `total`         | integer                                                                                                                                               |                                        |
| `kurir`, `layanan_kurir`, `resi`      | varchar nullable                                                                                                                                      | dari API                               |
| `alamat_snapshot`                     | jsonb                                                                                                                                                 | nama/telp/alamat lengkap saat checkout |
| `berat_total_gram`                    | integer                                                                                                                                               |                                        |
| `paid_at`, `shipped_at`, `selesai_at` | timestamp                                                                                                                                             |                                        |

### `pesanan_item`

| Kolom                               | Tipe                        | Ket            |
| ----------------------------------- | --------------------------- | -------------- |
| `id`, `pesanan_id fk`               |                             |                |
| `format_buku_id`                    | fk                          |                |
| `jenis`                             | enum `fisik`,`digital`      |                |
| `judul_snapshot`, `format_snapshot` | varchar                     | immutabel      |
| `harga_snapshot`                    | integer                     | setelah diskon |
| `qty`                               | integer                     |                |
| `status_cetak`                      | enum nullable `-`,`dicetak` | worklist POD   |

### `lisensi_digital`

| Kolom                                           | Tipe           | Ket               |
| ----------------------------------------------- | -------------- | ----------------- |
| `id`, `pesanan_item_id fk unique`, `user_id fk` |                |                   |
| `format_buku_id`                                | fk             |                   |
| `token`                                         | varchar unique | URL download      |
| `watermark`                                     | varchar        | "Nama — email"    |
| `download_count`, `max_download`                | integer        | default 3         |
| `aktif`                                         | bool           | false saat refund |

## 6. Domain: keuangan

### `invoice`

| Kolom                      | Tipe                                                                         | Ket                                   |
| -------------------------- | ---------------------------------------------------------------------------- | ------------------------------------- |
| `id`, `kode`               | unique                                                                       | `INV-JASA-202611-001` / `INV-ORD-...` |
| `tipe`                     | enum `jasa_penerbitan`,`order`                                               |                                       |
| `proyek_id` / `pesanan_id` | fk nullable                                                                  | sesuai tipe                           |
| `user_id`                  | fk                                                                           | yang harus bayar                      |
| `jumlah`                   | integer                                                                      | expected                              |
| `status`                   | enum `menunggu_pembayaran`,`menunggu_verifikasi`,`lunas`,`kadaluarsa`,`void` |                                       |
| `kadaluarsa_at`            | timestamp                                                                    |                                       |
| `extended_count`           | integer default 0                                                            | maks 1× perpanjangan sebelum void     |

Index: `(tipe, status)` untuk antrean.

### `pembayaran`

| Kolom                                   | Tipe                                                 | Ket             |
| --------------------------------------- | ---------------------------------------------------- | --------------- |
| `id`, `invoice_id fk`                   |                                                      |                 |
| `rekening_bank_id`                      | fk rekening_bank                                     | tujuan transfer |
| `nama_pengirim`, `bank_asal`, `nominal` | varchar/integer                                      | dilaporkan user |
| `bukti_path`                            | varchar                                              | foto/receipt    |
| `status`                                | enum `menunggu_verifikasi`,`terverifikasi`,`ditolak` |                 |
| `catatan_admin`                         | text                                                 | alasan tolak    |
| `verified_by`, `verified_at`            |                                                      | audit           |

Aturan: 1 invoice → banyak attempt pembayaran, tapi hanya 1 boleh `terverifikasi`.

### `refund`

`id, invoice_id fk nullable, pesanan_id fk nullable, user_id fk, nominal, alasan, bukti_transfer_path, status (diproses|selesai), processed_at`

### `refund_item` & `pengiriman_ulang`

- `refund_item`: `id, refund_id fk, pesanan_item_id fk, qty, nominal` — melacak partial refund agar hanya lisensi & royalti item terkait yang dinonaktifkan/di-storno.
- `pengiriman_ulang`: `id, pesanan_id fk, alasan, kurir, resi, status (diproses_cetak|dikemas|dikirim|selesai), created_at` — menyimpan shipment replacement POD baru tanpa menimpa resi awal.

### `rekening_bank`

`id, bank_nama, no_rekening, atas_nama, aktif` — rekening platform, tampil di halaman bayar.

### `royalti_ledger`

| Kolom              | Tipe                                                                       | Ket          |
| ------------------ | -------------------------------------------------------------------------- | ------------ |
| `id`, `user_id fk` | penulis                                                                    |              |
| `proyek_id`        | fk                                                                         | judul        |
| `pesanan_item_id`  | fk nullable                                                                | sumber       |
| `tipe`             | enum `penjualan_cetak`,`penjualan_digital`,`storno`,`penyesuaian`,`payout` | append-only  |
| `jumlah`           | integer                                                                    | signed (+/−) |
| `keterangan`       | text                                                                       |              |
| `payout_id`        | fk nullable                                                                | entri payout |

### `payout_royalti`

| Kolom                                             | Tipe                                    | Ket                    |
| ------------------------------------------------- | --------------------------------------- | ---------------------- |
| `id`, `user_id fk`, `periode` (varchar `YYYY-MM`) |                                         |                        |
| `total_bruto`, `potongan_pajak`, `netto`          | integer                                 |                        |
| `rekening_snapshot`                               | jsonb                                   | rekening saat generate |
| `status`                                          | enum `diproses`,`dibayar`,`rolled_over` |                        |
| `bukti_transfer_path`, `dibayar_at`               |                                         |                        |

Index: `(user_id, periode)` unique — satu payout per penulis per periode.

## 7. Domain: sistem

### `notifikasi`

`id, user_id fk, tipe (varchar), judul, isi, link (varchar), dibaca_at` — index `(user_id, dibaca_at)`.

### `audit_log`

`id, user_id, aksi, entitas, entitas_id, payload jsonb, ip` — semua aksi keuangan & approval wajib tercatat.

### `pengaturan`

`key (pk), value (jsonb)` — semua parameter §5 doc 01: `royalti_*`, `min_payout_royalti`, `invoice_jasa_kadaluarsa`, `pesanan_kadaluarsa`, `lead_time_cetak`, `max_download_digital`, `ongkir_provider`, `potongan_pajak_royalti`, `pajak_aktif`.

## 8. Aturan integritas penting

1. **Immutability snapshot** — `pesanan_item.harga_snapshot`, `proyek_addon.harga_snapshot`, `payout.rekening_snapshot` disimpan saat transaksi; perubahan master tidak mempengaruhi data lama.
2. **Append-only ledger** — royalti & audit tidak pernah di-update/delete; koreksi = entri baru.
3. **Satu jalur status** — transisi status ditegakkan di service layer (state machine), bukan bebas update kolom.
4. **Konsistensi royalti** — entri royalti dibuat atomik dengan perubahan status pesanan → `dibayar`; storno atomik dengan refund.
5. **File** — path file produksi (siap-cetak) hanya boleh diisi setelah approval 3 disetujui.
6. **Guest tidak ada** — semua pesanan terikat `users`; pencarian katalog saja yang publik.

## 9. Seed awal

| Tabel           | Isi                            |
| --------------- | ------------------------------ |
| `paket`         | 3 paket ilustratif (doc 01 §5) |
| `addon`         | 5–6 add-on ilustratif          |
| `pengaturan`    | semua parameter default        |
| `rekening_bank` | 1 rekening platform            |
| `users`         | 1 admin                        |
