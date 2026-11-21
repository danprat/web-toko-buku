# 01 — Ikhtisar & Konsep Bisnis

> Platform gabungan **layanan penerbitan buku (self-publishing)** dan **toko online buku** dalam satu web aplikasi responsive.
> Status dokumen: v1.0 — basis untuk desain UI/UX dan pembangunan.

---

## 1. Ringkasan bisnis

Platform punya dua lini yang saling mengisi:

| Lini                   | Isi                                                                                                                     | Aliran uang                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **Layanan penerbitan** | Penulis membeli paket + add-on, submit draft, naskah diproduksi (editing → layout → cover → proof → ISBN) sampai terbit | Penulis → Platform (full di depan)     |
| **Toko online**        | Buku hasil penerbitan (dan buku lain yang diinput admin) dijual dalam format **cetak (POD)** dan **digital (PDF/EPUB)** | Pembaca → Platform → Royalti → Penulis |

Satu penerbit (satu brand), satu tim admin serba bisa. Tidak ada role staf/vendor di sistem.

```
 PENULIS                          ADMIN                          PEMBACA
   │  beli paket + submit draft     │                               │
   │──────────────────────────────►│  kurasi → produksi → ISBN      │
   │  approve 3 milestone           │  buat listing toko             │
   │◄──────────────────────────────│───────────────┐                │
   │                                │               ▼                │
   │                                │        BUKU TERJUAL (cetak/digital)
   │                                │  verifikasi transfer, POD, kirim│
   │  saldo royalti ↑ (otomatis)   │  payout royalti bulanan         │
   │◄──────────────────────────────│───────────────┼────────────────│
```

## 2. Persona

### Pembaca (Buyer)

- Membeli buku cetak (dikirim via kurir) dan/atau digital (PDF/EPUB ber-watermark).
- Butuh: katalog yang enak diramban, ongkir transparan, status pesanan jelas, library digital yang mudah diunduh ulang.
- Akun wajib saat checkout (agar lisensi digital & riwayat tersimpan). Browsing katalog tanpa akun.

### Penulis (Author)

- Membeli paket penerbitan, upload draft, mengikuti produksi lewat dashboard.
- Butuh: kejelasan tahapan & kapan harus bertindak (approve/revisi), kemudahan upload/download file, transparansi royalti.
- Data penting: identitas kontrak (nama lengkap, NIK, alamat) + rekening bank untuk payout royalti.

### Admin (1 orang, serba bisa)

- Kurasi & produksi naskah (editing, layout, cover), pengajuan ISBN, harga & listing toko, POD & pengiriman, verifikasi transfer, refund, payout royalti, pengaturan platform.
- Butuh: satu antrean kerja harian yang menunjukkan "apa yang harus saya kerjakan sekarang", alat verifikasi yang cepat, dan catatan keuangan yang rapi.

## 3. Keputusan terkunci (hasil diskusi)

| #   | Aspek            | Keputusan                                                                                             |
| --- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | Model jasa       | Paket berjenjang (harga fix) + add-on opsional                                                        |
| 2   | Pembayaran jasa  | **Full di depan** sebelum produksi mulai                                                              |
| 3   | Kurasi           | Setelah bayar; naskah ditolak = **refund penuh**                                                      |
| 4   | Approval penulis | 3 titik: naskah hasil editing, cover, proof cetak                                                     |
| 5   | Revisi           | **Unlimited per tahap** (selama tahap masih berjalan)                                                 |
| 6   | Cetak            | **Print-on-demand penuh** — tidak ada stok, tanpa restock                                             |
| 7   | Royalti          | % harga jual per format (cetak ≠ digital), dihitung dari harga setelah diskon                         |
| 8   | Payout royalti   | Akumulasi otomatis, payout bulanan + minimum payout                                                   |
| 9   | Buku digital     | Download PDF/EPUB dengan watermark nama+email pembeli                                                 |
| 10  | Pengiriman       | API ongkir real-time (Biteship/RajaOngkir) + resi otomatis                                            |
| 11  | Pembayaran       | **Transfer manual** + upload bukti + verifikasi admin (semua jenis: jasa, order toko, payout royalti) |
| 12  | Platform         | Web responsive (mobile-first), satu app untuk semua persona                                           |
| 13  | Gaya UI          | Modern clean: putih, aksen tunggal, sans-serif, whitespace                                            |
| 14  | Skala            | Satu penerbit, tidak ada multi-imprint                                                                |

## 4. Aturan bisnis utama

1. **Produksi tidak pernah dimulai sebelum pembayaran terverifikasi.** Invoice jasa penerbitan diterbitkan saat pengajuan dibuat.
2. **Kurasi adalah satu-satunya titik refund.** Jika naskah ditolak (plagiarisme, tidak layak, tidak sesuai kriteria), seluruh pembayaran dikembalikan. Setelah diterima, tidak ada refund — kompensasi penulis adalah revisi unlimited per tahap.
3. **Approval penulis memblokir tahap berikutnya.** Admin tidak boleh lanjut dari tahap yang sedang menunggu approval.
4. **Revisi unlimited per tahap** = selama tahap masih aktif, penulis boleh mengajukan perubahan tanpa batas jumlah round. Perubahan terhadap hasil tahap yang **sudah disetujui** dianggap kerja baru (ditawarkan sebagai add-on/komersial).
5. **POD: order dibayar → dicetak → dikirim.** Ada lead time cetak (default 3–5 hari kerja). Item digital dalam order yang sama diaktifkan segera setelah pembayaran terverifikasi.
6. **Royalti hanya dari harga jual buku**, bukan ongkir. Basis = harga jual setelah diskon. Trigger akumulasi = order **terverifikasi dibayar**; jika order direfund, entri royalti ditarik balik.
7. **Semua uang masuk via transfer manual** → satu antrean verifikasi untuk invoice jasa dan order toko. Semua uang keluar (refund, payout) dicatat dengan bukti transfer.

## 5. Parameter default (konfigurasi, bukan hard-code)

| Parameter                 | Default                      | Catatan                                                             |
| ------------------------- | ---------------------------- | ------------------------------------------------------------------- |
| `invoice_jasa_kadaluarsa` | 3 hari                       | Batas waktu transfer paket penerbitan                               |
| `pesanan_kadaluarsa`      | 48 jam                       | Batas waktu upload bukti transfer order                             |
| `lead_time_cetak_hari`    | 3–5 hari kerja               | Ditampilkan ke pembaca di halaman produk                            |
| `royalti_cetak_default`   | 10%                          | Bisa dioverride per judul                                           |
| `royalti_digital_default` | 40%                          | Bisa dioverride per judul                                           |
| `min_payout_royalti`      | Rp100.000                    | Di bawah ini → roll-over periode berikutnya                         |
| `periode_payout`          | Bulanan (cutoff akhir bulan) | Admin proses awal bulan berikutnya                                  |
| `max_download_digital`    | 3×                           | Per lisensi; bisa direset admin                                     |
| `potongan_pajak_royalti`  | 0% (default)                 | Sesuaikan regulasi PPh atas royalti — konfirmasi ke konsultan pajak |
| `ongkir_provider`         | Biteship                     | Alternatif: RajaOngkir                                              |

> **Contoh paket & harga di seluruh dokumen bersifat ilustratif** — angka final ditentukan admin lewat halaman Pengaturan.

## 6. Modul sistem

| Modul               | Tanggung jawab                                                                       |
| ------------------- | ------------------------------------------------------------------------------------ |
| **Auth & profil**   | Registrasi/login, role (`pembaca`/`penulis`/`admin`), profil penulis (NIK, rekening) |
| **Katalog & toko**  | Buku, format & harga, halaman produk, pencarian/filter                               |
| **Jasa penerbitan** | Paket, add-on, pengajuan, invoice                                                    |
| **Produksi**        | Tahapan proyek, approval, revisi/thread, file lampiran                               |
| **ISBN**            | Tracker pengajuan e-ISBN, penomoran per format                                       |
| **Pesanan (POD)**   | Checkout, ongkir API, status cetak-kirim, tracking                                   |
| **Digital**         | Lisensi, watermark, download                                                         |
| **Keuangan**        | Invoice, verifikasi transfer, refund                                                 |
| **Royalti**         | Ledger otomatis, payout bulanan                                                      |
| **Notifikasi**      | In-app (fase 1), email opsional                                                      |

## 7. Roadmap fase

- **Fase 1 (MVP — lingkup dokumen ini):** semua alur di atas, pembayaran manual, notifikasi in-app.
- **Fase 2:** payment gateway (Midtrans/Xendit) menggantikan transfer manual; ulasan & rating; voucher/diskon; email transaksional; laporan penjualan lanjutan.
- **Fase 3:** aplikasi Android untuk pembaca; afiliasi/reseller; pre-order judul baru; distribusi marketplace.

## 8. Pertanyaan terbuka (untuk dikonfirmasi admin)

1. Harga & isi final ketiga paket — siapa yang memutuskan komposisi layanan per paket? _(default ilustratif di §5)_
2. Partner percetakan POD — siapa, dan apa lead time aktualnya?
3. Kebijakan pajak atas royalti (PPh) — perlu konsultasi; sistem sudah punya field potongan.
4. Nama/brand platform — dipakai di seluruh UI.
5. Kebijakan rekening penulis: apakah wajib lengkap sebelum buku terbit, atau boleh melengkapi sebelum payout pertama? _(default: boleh melengkapi, payout diblokir sampai lengkap)_
