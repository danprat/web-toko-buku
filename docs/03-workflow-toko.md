# 03 — Workflow Toko (Order → Cetak → Kirim)

> Siklus hidup pesanan toko: checkout pembaca, print-on-demand, pengiriman via kurir, dan pengiriman buku digital.
> Prinsip: **tanpa stok** — setiap buku cetak dicetak setelah order dibayar.

---

## 1. State machine pesanan

```mermaid
stateDiagram-v2
  [*] --> menunggu_pembayaran: checkout selesai
  menunggu_pembayaran --> menunggu_verifikasi: bukti transfer diupload
  menunggu_pembayaran --> dibatalkan: kadaluarsa (48 jam, maks 1x perpanjang) / batal user
  menunggu_verifikasi --> dibayar: admin approve
  menunggu_verifikasi --> menunggu_pembayaran: admin tolak 1/2 (upload ulang + grace 24 jam)
  menunggu_verifikasi --> dibatalkan: admin tolak 2/2 (void)
  dibayar --> diproses_cetak: ada item fisik
  dibayar --> selesai: hanya digital (lisensi aktif)
  diproses_cetak --> dikemas: cetak selesai & dikemas
  dikemas --> dikirim: label/resi dibuat (API)
  dikirim --> selesai: terkirim / konfirmasi user
  dibayar --> direfund: gagal fulfill / komplain
  diproses_cetak --> direfund: gagal fulfill
  dikirim --> direfund_sebagian: refund per item (campur)
  selesai --> direfund_sebagian: refund per item (campur)
  selesai --> [*]
```

| Status                | Arti                                                                               | SLA default       |
| --------------------- | ---------------------------------------------------------------------------------- | ----------------- |
| `menunggu_pembayaran` | Order dibuat; tampilkan rekening + nominal + batas waktu                           | 48 jam            |
| `menunggu_verifikasi` | Bukti transfer masuk, menunggu admin                                               | Dicek maks 24 jam |
| `dibayar`             | Lunas terverifikasi. Item digital langsung mendapat lisensi                        | —                 |
| `diproses_cetak`      | File produksi dikirim ke percetakan (POD)                                          | 3–5 hari kerja    |
| `dikemas`             | Eksemplar jadi, dipacking + siap pickup                                            | 1 hari            |
| `dikirim`             | Resi aktif, dalam perjalanan                                                       | mengikuti kurir   |
| `selesai`             | Sampai tujuan / konfirmasi pembaca. Royalti tetap dihitung sejak `dibayar`         | —                 |
| `dibatalkan`          | Kadaluarsa (setelah maks. 1× perpanjangan) / dibatalkan pembaca sebelum bayar      | —                 |
| `direfund_sebagian`   | Sebagian item direfund; hanya lisensi & royalti item tsb yang dinonaktifkan/storno | —                 |
| `direfund`            | Seluruh pembayaran dikembalikan (lihat doc 04)                                     | —                 |

**Aturan penting:** royalti akumulasi saat order mencapai `dibayar` (bukan `selesai`) — penulis tidak menanggung keterlambatan kurir. Refund menarik balik entri royalti.

## 2. Alur checkout (pembaca)

```mermaid
flowchart TD
  A[Halaman produk<br/>pilih format: cetak / PDF / EPUB] --> B[Keranjang<br/>fisik + digital campur]
  B --> C[Checkout<br/>login/daftar]
  C --> D[Alamat kirim<br/>jika ada item fisik]
  D --> E[Ongkir API<br/>pilih kurir + layanan]
  E --> F[Ringkasan total<br/>subtotal + ongkir]
  F --> G[Order dibuat<br/>status menunggu_pembayaran]
  G --> H[Halaman bayar:<br/>daftar rekening + instruksi]
  H --> I[Upload bukti transfer<br/>+ nama & bank pengirim]
  I --> J[menunggu_verifikasi]
  J --> K[Admin approve]
  K --> L{Komposisi order?}
  L -- digital saja --> M[Lisensi aktif<br/>order selesai]
  L -- fisik / campur --> N[Fisik masuk antrian POD<br/>Digital sudah aktif]
```

Detail langkah:

1. **Pilih format** — satu buku bisa punya beberapa format aktif (cetak, PDF, EPUB) dengan harga berbeda. Pembeli menambahkan format ke keranjang, bukan "buku".
2. **Login/daftar di checkout** — wajib karena lisensi digital & riwayat terikat akun. Email diverifikasi sederhana (link aktifasi).
3. **Alamat** — disimpan ke buku alamat akun (bisa multi alamat, satu default).
4. **Ongkir API** — sistem hitung berat total (sum `berat_gram` × qty) → minta rate dari Biteship/RajaOngkir → tampilkan pilihan kurir+layanan (reguler/ekonomi/same-day bila ada). Pembeli memilih satu.
5. **Ringkasan** — subtotal, ongkir, total. Diskon (fase 2) diterapkan sebelum ongkir.
6. **Order dibuat** — kode `ORD-<YYYYMMDD>-<seq>`; item fisik & digital dicatat terpisah di `pesanan_item.jenis`.
7. **Pembayaran** — halaman instruksi transfer (rekening platform aktif), batas waktu 48 jam dengan countdown. Upload bukti: foto/receipt + nama pengirim + bank asal + nominal.
8. **Verifikasi** — antrean admin (doc 04). Tolak → pembaca dapat catatan alasan & tombol upload ulang; order tidak mati sampai kadaluarsa.

## 3. Alur POD (order fisik)

Tanggung jawab admin setelah order `dibayar`:

1. **Antrian cetak** — dashboard admin menggabungkan semua item fisik dari order `dibayar`/`diproses_cetak` menjadi worklist percetakan (bisa digabung untuk efisiensi percetakan).
2. **Kirim file produksi ke percetakan** — file siap-cetak tiap judul tersimpan di sistem (hasil tahap proof); admin mengirim manual (WA/email/uploader percetakan) dan menandai item `dicetak`.
3. **Terima eksemplar** → tandai `dikemas`: order siap pickup.
4. **Buat shipment via API** — pilih kurir sesuai pilihan pembaca, buat booking/pickup, dapat **resi** → status `dikirim`, resi muncul di dashboard pembaca + link tracking.
5. **Monitoring tracking** — webhook/polling status kurir; `terkirim` → `selesai` (otomatis oleh webhook, atau manual oleh pembaca/admin).

**Exception handling:**

| Kejadian                                   | Penanganan                                                                                                                                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Percetakan telat                           | Admin menandai catatan di order; pembaca melihat status tetap `diproses_cetak` + estimasi; opsional kirim notifikasi penundaan                                                               |
| Alamat salah / gagal antar                 | Kurir retur → hubungi pembaca via info kontak; kirim ulang (ongkir ditanggung sesuai kesepakatan) atau refund ongkir                                                                         |
| Buku rusak saat kirim                      | Pembaca komplain → admin setujui **pengiriman ulang POD baru** (record shipment terpisah tanpa menimpa resi awal, tanpa bayar ulang) atau refund per item (`direfund_sebagian` / `direfund`) |
| Judul tidak bisa dicetak (file bermasalah) | Blokir format dari penjualan sampai beres; order yang sudah masuk → refund item tsb                                                                                                          |

## 4. Buku digital (delivery & perlindungan)

Saat pembayaran order terverifikasi:

1. Untuk setiap `pesanan_item` digital dibuat **lisensi_digital**: terikat akun pembeli + format buku + token unduhan unik.
2. **Watermark personal**: nama akun + email pembeli dicetak pada tiap halaman (footer/transparent overlay) saat file dirender untuk unduhan — file disajikan per-pembeli, bukan file mentah.
3. Halaman **Library** pembaca: daftar buku digital yang dimiliki, tombol Download (PDF/EPUB), sisa kuota unduhan (default 3×), tombol "minta reset kuota" (antrean admin).
4. Lisensi tidak bisa dipindah antar-akun. Pembatalan/refund order menonaktifkan lisensi.

> Format EPUB ber-watermark lebih menantang secara teknis — fase 1 boleh membatasi digital ke PDF + EPUB sederhana; watermark EPUB minimal di metadata + halaman sampul.

### 4.1 Status implementasi watermark (per 2026-11)

Yang **sudah berjalan**: unduhan e-book memakai tautan token per lisensi (`GET /unduh/<token>`), di-streaming langsung dari R2. Berkas yang diterima pembeli dinamai `<Judul-Buku>_<kode-lisensi>_<Nama-Pembeli>.<ext>` sehingga jejak kepemilikan terbawa tanpa biaya pemrosesan. Setiap unduhan menambah `download_count`, dicatat di `lisensi_unduhan` beserta versi berkas (`master_versi`), dan lisensi nonaktif/kuota habis ditolak (410).

Yang **belum aktif**: stempel visual per halaman. Alasannya teknis — Cloudflare Workers **Free plan hanya memberi 10 ms CPU per request**, sedangkan memproses PDF nyata (parsing + tulis ulang seluruh halaman) butuh ratusan milidetik. UI sengaja tidak lagi mengklaim watermark visual.

**Rencana aktivasi** (saat plan dinaikkan ke Paid / CPU 30 s):

1. `bun add pdf-lib` (pin versi lama; `bunfig.toml` menahan rilis <24 jam).
2. Modul `src/server/watermark/pdf.ts`: stempel teks diagonal 45°, opacity rendah, ukuran proporsional, pada setiap halaman.
3. Di route `/unduh/<token>`: bila `PDF_WATERMARK_ENABLED` dan berkas ≤ batas ukuran → cek cache `watermarked/<kode-lisensi>-v<versi>.pdf` di R2; bila belum ada, proses lalu simpan; bila gagal/terlalu besar → sajikan berkas asli dengan header `x-watermark: unavailable` (pembeli tidak pernah kehilangan akses ke barang yang sudah dibayar).
4. EPUB menyusul: repack zip store-only (acuan penulis zip sudah ada di `scripts/make-ebooks.mjs`) + footer per bab.

Prefix R2 `watermarked/` sudah dipesan untuk cache ini dan tidak bertabrakan dengan prefix yang ada (`covers/`, `proofs/`, `drafts/`, `stage-outputs/`, `print-masters/`, `ebook-masters/`, `payout-proofs/`, `refund-proofs/`).

## 5. Kelola katalog toko (Admin)

Dua sumber judul:

1. **Buku hasil proyek penerbitan** — otomatis muncul dari tahap _Siap Terbit_ (doc 02 §3.8).
2. **Buku diinput langsung admin** (buku lama/katalog penerbit) — form tambah judul manual: metadata, ISBN, cover, deskripsi, lalu tambah format & harga.

Per buku/format admin mengelola:

| Field                            | Keterangan                                    |
| -------------------------------- | --------------------------------------------- |
| Harga jual per format            | Basis royalti & ongkir (fisik)                |
| Harga diskon (opsional, periode) | Royalti mengikuti harga setelah diskon        |
| Berat (gram) & dimensi           | Wajib untuk format cetak — dipakai API ongkir |
| File produksi cetak              | Wajib sebelum format cetak bisa diaktifkan    |
| File digital (master PDF/EPUB)   | Wajib sebelum format digital aktif            |
| Status format                    | `aktif` / `nonaktif` (bisa dijual atau tidak) |
| Kategori & kata kunci            | Untuk filter & pencarian                      |

**Validasi penerbitan format & halaman pra-terbit:** format cetak tanpa ISBN → tidak boleh `aktif`. Format digital tanpa ISBN digital → tidak boleh `aktif`. Sebelum ISBN terbit, buku tampil secara publik di beranda, katalog, dan `/buku/<slug>` dengan status **`pra_terbit`** disertai keterangan jelas _"Proses pengajuan ISBN — Belum bisa dibeli"_ agar tautan produk siap dipakai untuk pengajuan Perpusnas RI sementara tombol beli tetap terkunci; setelah ISBN keluar, record yang sama dinaikkan ke `terbit` tanpa mengubah `slug`.

## 6. Pesanan internal: eksemplar penulis

Ketika buku terbit, eksemplar cetak sesuai paket dikirim ke penulis:

- Dibuat sebagai `pesanan` dengan `jenis = eksemplar_penulis` (tanpa invoice/pembayaran, ongkir ditanggung platform).
- Mengikuti alur POD yang sama (cetak → kemas → kirim), resi terlihat di dashboard penulis.

## 7. Matriks notifikasi

| Event                         | Penerima | Isi                                                       |
| ----------------------------- | -------- | --------------------------------------------------------- |
| Order dibuat                  | Pembaca  | Instruksi transfer + batas waktu                          |
| Bukti transfer diupload       | Admin    | Verifikasi pembayaran order diperlukan                    |
| Order dibayar                 | Pembaca  | Pembayaran diterima; lisensi digital aktif; cetak dimulai |
| Cetak selesai / dikemas       | Pembaca  | Pesanan sedang diproses (opsional)                        |
| Dikirim                       | Pembaca  | No. resi + link tracking                                  |
| Terkirim/selesai              | Pembaca  | Terima kasih + minta ulasan (fase 2)                      |
| Kadaluarsa 24 jam tanpa bukti | Pembaca  | Reminder transfer (sekali)                                |
| Kuota download habis          | Admin    | Permintaan reset kuota dari pembaca                       |
| Komplain rusak/gagal          | Admin    | Tindak lanjut kirim ulang/refund                          |
