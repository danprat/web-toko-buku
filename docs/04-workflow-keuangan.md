# 04 — Workflow Keuangan (Verifikasi, Refund, Royalti)

> Semua pergerakan uang: transfer manual masuk, verifikasi admin, refund, royalti otomatis, payout bulanan.

---

## 1. Satu mesin pembayaran untuk semua

Jenis tagihan berbeda, tapi mekanismenya identik — supaya admin hanya punya **satu antrean verifikasi**:

| Jenis                           | Sumber            | Kode invoice               | Kadaluarsa |
| ------------------------------- | ----------------- | -------------------------- | ---------- |
| Jasa penerbitan (full di depan) | Pengajuan penulis | `INV-JASA-<YYYYMM>-<seq>`  | 3 hari     |
| Order toko                      | Checkout pembaca  | `INV-ORD-<YYYYMMDD>-<seq>` | 48 jam     |
| Eksemplar penulis               | Pesanan internal  | — (tanpa tagihan)          | —          |

```
 invoice dibuat ──► user transfer ──► upload bukti ──► VERIFIKASI ADMIN
     │                                              ├── approve → lunas → lanjut workflow
     └── kadaluarsa → void                         └── reject  → catatan alasan → upload ulang
```

**Bukti transfer yang dicatat per pembayaran:** file foto/receipt, nama pengirim, bank asal, nominal, tanggal transfer, catatan user. Admin melihat semuanya berdampingan dengan data invoice (nominal expected + rekening tujuan).

**Aturan verifikasi:**

- Nominal **harus sama persis** dengan tagihan (transfer kurang/lebih = reject dengan instruksi).
- Satu bukti transfer = satu invoice (tidak ada gabungan pembayaran multi-invoice — menyederhanakan audit).
- Reject maksimal 2×; reject ke-1 mengembalikan status ke `menunggu_pembayaran`/`draft` dengan grace extension +24 jam dan catatan alasan; reject ke-2 mem-void invoice sehingga user harus membuat pesanan/pengajuan baru.
- Perpanjangan batas waktu order sebelum bayar dibatasi **maksimal 1× (+48 jam)** bila belum ada bukti ditolak; setelah kadaluarsa/void, tersedia aksi "Pesan ulang dengan item sama".
- Semua aksi admin tercatat di audit log (siapa, kapan, alasan).

## 2. Refund

| Kasus                            | Trigger                  | Nominal                                  | Eksekusi                                                                  |
| -------------------------------- | ------------------------ | ---------------------------------------- | ------------------------------------------------------------------------- |
| Naskah ditolak di kurasi         | Admin tolak              | **100%** paket + add-on                  | Admin transfer ke rekening penulis, upload bukti, proyek `ditolak_refund` |
| Order toko tidak bisa difulfill  | File rusak / judul tarik | Per item + ongkir proporsional           | Refund dicatat per item                                                   |
| Buku rusak, pembaca pilih refund | Komplain disetujui       | Harga item (+ ongkir jika seluruh order) | Refund + lisensi digital (jika item digital) dinonaktifkan                |
| Pembatalan sebelum bayar         | Kadaluarsa/batal sendiri | Rp 0                                     | Tidak ada uang berpindah                                                  |

**Prinsip:** refund adalah **transfer keluar manual oleh admin**, selalu disertai record `refund` (nominal, alasan, bukti transfer) — tidak ada refund yang hanya "catatan".

## 3. Royalti

### 3.1 Formula

```
royalti per item = rate_format × harga_jual_aktual × qty

harga_jual_aktual = harga setelah diskon (harga jual katalog bila tanpa diskon)
rate_format       = royalti per format buku (override per judul > default global)
```

- **Basis tidak termasuk ongkir.** Ongkir milik kurir.
- Trigger akumulasi: order mencapai `dibayar`.
- Refund order/item → entri royalti dibatalkan (storno) di ledger.

### 3.2 Contoh perhitungan

Buku "Fiksi Fajar": harga cetak Rp90.000, royalti cetak 10% · PDF Rp50.000, royalti digital 40%.

| Penjualan                            | Rate | Royalti ke penulis        |
| ------------------------------------ | ---- | ------------------------- |
| 2× cetak @90.000                     | 10%  | 2 × 9.000 = **Rp18.000**  |
| 3× PDF @50.000 (diskon 20% → 40.000) | 40%  | 3 × 16.000 = **Rp48.000** |
| 1× cetak @90.000 → direfund          | 10%  | storno −9.000             |
| **Saldo royalti**                    |      | **Rp57.000**              |

### 3.3 Ledger (append-only)

Semua pergerakan masuk `royalti_ledger` (tipe: `penjualan_cetak` | `penjualan_digital` | `storno` | `payout` | `penyesuaian`). Saldo penulis = sum kolom jumlah. Tidak ada update/delete entri — koreksi selalu entri baru (`penyesuaian` dengan keterangan).

Admin bisa melihat "hutang royalti" agregat per penulis dan total seluruh platform (angka kunci di dashboard keuangan).

## 4. Payout bulanan

```mermaid
flowchart TD
  A[Akhir bulan: cutoff ledger] --> B[Admin klik Generate Payout<br/>periode YYYY-MM]
  B --> C[Sistem agregat saldo tiap penulis<br/>lengkap dengan rekening]
  C --> D{Saldo ≥ min payout?<br/>Rekening lengkap?}
  D -- tidak --> E[Roll-over ke periode berikut<br/>penulis lihat catatan]
  D -- ya --> F[Payout dibuat: status diproses<br/>netto = saldo - potongan pajak]
  F --> G[Admin transfer manual<br/>+ upload bukti]
  G --> H[status dibayar<br/>+ entri ledger tipe payout −netto]
  H --> I[Penulis: saldo berkurang,<br/>riwayat payout terlihat]
```

Aturan:

1. **Periode** = kalender bulan; payout diproses awal bulan berikutnya (default tanggal 1–5). Agregasi `Generate Payout` **wajib memfilter `created_at <= akhir_bulan_periode`** (cutoff ketat agar transaksi bulan berjalan tidak ikut tertarik).
2. **Minimum payout** (default Rp100.000): saldo di bawah ambang roll-over — tetap terlihat di dashboard penulis sebagai "menunggu ambang". Selama payout berstatus `diproses`, UI memisahkan **Saldo Tersedia** vs **Sedang Diproses Payout**. Bila storno pasca-payout membuat saldo negatif, saldo negatif di-offset otomatis pada penjualan periode berikutnya.
3. **Rekening penulis wajib lengkap & terverifikasi nama** sebelum payout; jika tidak, roll-over + notifikasi ke penulis.
4. **Potongan pajak** (default 0%) — field konfigurasi; aktifkan setelah konsultasi regulasi PPh royalti. Netto yang ditransfer dicatat di payout.
5. **Payout sekali klik tidak ada** — admin tetap transfer manual per penulis; sistem merapikan daftar (bank, nomor rek, nominal, halaman cetak "rekap payout" untuk dipakai di m-banking).
6. Bukti transfer payout tersimpan; penulis melihat status + tanggal + nominal di dashboard (detail bukti tidak wajib ditampilkan).

## 5. Laporan minimal (dashboard keuangan admin)

| Laporan             | Isi                                                       |
| ------------------- | --------------------------------------------------------- |
| Arus kas            | Transfer masuk terverifikasi − refund − payout, per bulan |
| Pendapatan per lini | Jasa penerbitan vs penjualan buku (cetak/digital dipisah) |
| Hutang royalti      | Total ledger belum dibayar (liability)                    |
| Antrean verifikasi  | Umur antrean (berapa lama bukti menunggu)                 |
| Refund rate         | Refund / order terbayar                                   |

## 6. Risiko transfer manual & catatan

- **Fraud bukti transfer palsu** — mitigasi: cocokkan dengan mutasi rekening sebelum approve; verifikasi maks 24 jam kerja; jangan proses POD sebelum approve.
- **Salah kirim payout** — mitigasi: halaman rekap payout menampilkan rekening penulis persis seperti tercatat; konfirmasi dua langkah di UI sebelum tandai dibayar.
- **Skala** — transfer manual tidak nyaman di atas ±50 transaksi/bulan. Fase 2 sudah direncanakan: gateway (Midtrans/Xendit) + disbursement otomatis untuk payout. Struktur data (invoice/pembayaran/payout) sengaja dibuat netral gateway agar migrasi tidak mengubah skema besar.
