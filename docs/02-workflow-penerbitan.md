# 02 — Workflow Penerbitan (Draft → Terbit)

> Siklus hidup satu proyek buku, dari pengajuan penulis sampai buku live di toko.
> Aktor: **Penulis** (approve/revisi) dan **Admin** (kurasi, produksi, ISBN, listing).

---

## 1. Peta alur tingkat tinggi

```mermaid
flowchart LR
  A[Penulis pilih paket<br/>+ add-on] --> B[Submit draft<br/>+ identitas]
  B --> C[Invoice - transfer full]
  C --> D[Verifikasi admin]
  D --> E{Kurasi naskah}
  E -- Ditolak --> F[Refund penuh<br/>proyek ditutup]
  E -- Diterima --> G[Editing]
  G --> H{Approval 1<br/>Naskah}
  H -- Revisi --> G
  H -- OK --> I[Layout + Cover]
  I --> J{Approval 2<br/>Cover}
  J -- Revisi --> I
  J -- OK --> K[Proof cetak]
  K --> L{Approval 3<br/>Proof}
  L -- Revisi --> K
  L -- OK --> M[ISBN + legal]
  M --> N[Set harga<br/>buat listing]
  N --> O[Eksemplar cetak<br/>dikirim ke penulis]
  O --> P[BUKU TERBIT<br/>live di toko]
```

## 2. Status proyek (state machine)

Status proyek disimpan di `proyek_buku.status`. Approval per tahap hidup di `tahap_produksi.status`.

```mermaid
stateDiagram-v2
  [*] --> draft: pengajuan dibuat
  draft --> menunggu_verifikasi: bukti transfer diupload
  draft --> dibatalkan: lewat batas waktu / batal penulis
  menunggu_verifikasi --> kurasi: admin verifikasi transfer
  menunggu_verifikasi --> draft: ditolak 1/2 (upload ulang + grace 24 jam)
  menunggu_verifikasi --> dibatalkan: ditolak 2/2 (void) / kadaluarsa
  kurasi --> editing: diterima
  kurasi --> ditolak_refund: tidak layak terbit
  editing --> layout_cover: approval naskah OK
  layout_cover --> proof_cetak: approval cover OK
  proof_cetak --> isbn: approval proof OK
  isbn --> siap_terbit: ISBN terbit + legal beres
  siap_terbit --> terbit: listing dibuat & eksemplar dikirim
  terbit --> [*]
```

| Status                | Arti                                                                   | Yang bergerak                  |
| --------------------- | ---------------------------------------------------------------------- | ------------------------------ |
| `draft`               | Pengajuan dibuat, invoice aktif menunggu transfer                      | Penulis (bayar + upload bukti) |
| `menunggu_verifikasi` | Bukti transfer menunggu dicek admin                                    | Admin                          |
| `kurasi`              | Pembayaran lunas; admin menilai kelayakan                              | Admin                          |
| `ditolak_refund`      | Naskah ditolak di kurasi → refund penuh                                | Admin                          |
| `editing`             | Tahap 1 produksi; berakhir saat penulis approve naskah                 | Admin + Penulis                |
| `layout_cover`        | Layout interior (internal) + desain cover; berakhir saat approve cover | Admin + Penulis                |
| `proof_cetak`         | Proof cetak dibuat; berakhir saat approve proof                        | Admin + Penulis                |
| `isbn`                | Pengajuan e-ISBN + penyelesaian legal                                  | Admin                          |
| `siap_terbit`         | Set harga, rate royalti, listing toko, kirim eksemplar                 | Admin                          |
| `terbit`              | Live di toko; masuk alur royalti                                       | —                              |
| `dibatalkan`          | Invoice kadaluarsa / penulis membatalkan sebelum verifikasi            | —                              |

## 3. Tahap demi tahap

### 3.1 Pengajuan (Penulis)

1. Halaman **Jasa Penerbitan** → pilih paket (kartu paket + daftar fitur) → centang add-on (opsional).
2. Form pengajuan: judul buku, nama tampil penulis, kategori, sinopsis, target pembaca, estimasi halaman/kata, **upload file draft** (DOCX/PDF, maks 50 MB), catatan ke admin.
3. Ringkasan pesanan: harga paket + total add-on = **total tagihan (full di depan)**.
4. Invoice dibuat (`INV-JASA-<YYYYMM>-<seq>`), status `draft` proyek = `menunggu_pembayaran`.
5. Halaman pembayaran menampilkan: daftar rekening platform, nominal, batas waktu (default 3 hari), tombol **upload bukti transfer**.

**Aturan:** draft file bisa diganti sebelum verifikasi. Setelah verifikasi, file draft terkunci (perubahan masuk lewat alur revisi).

### 3.2 Verifikasi pembayaran (Admin)

- Masuk antrean **Verifikasi Pembayaran** (sama dengan antrean order toko — lihat `04-workflow-keuangan.md`).
- Admin cocokkan: nominal, bank asal/tujuan, nama pengirim. Approve → proyek `kurasi`.
- Reject ke-1 → status kembali ke `draft`, batas waktu diperpanjang otomatis minimal +24 jam (grace period), dan penulis diminta upload ulang dengan catatan alasan. Reject ke-2 → invoice `void` & proyek `dibatalkan`.
- Invoice kadaluarsa → proyek `dibatalkan` otomatis (job harian).

### 3.3 Kurasi (Admin)

Admin menilai kelayakan dengan checklist:

- [ ] Kelengkapan naskah (bukan proposal/kerangka)
- [ ] Cek plagiarisme (alat eksternal, hasil dicatat)
- [ ] Kesesuaian dengan kriteria penerbit (tema, kualitas dasar, legal)
- [ ] Estimasi kelengkapan data penulis untuk kontrak

**Aksi:**

- **Terima** → proyek `editing`, tahap `Editing` dibuat (`proses`), notifikasi ke penulis "Naskah diterima, produksi dimulai".
- **Tolak** → wajib isi alasan (ditampilkan ke penulis), buat **refund penuh** (lihat doc 04), proyek `ditolak_refund`.

> Karena pembayaran full di depan, kurasi adalah satu-satunya kendali mutu sebelum terbit — admin punya hak veto penuh dan refund adalah mekanisme pelunasan risikonya.

### 3.4 Editing (Tahap produksi 1)

| Hal             | Detail                                                               |
| --------------- | -------------------------------------------------------------------- |
| Pekerjaan admin | Editing naskah sesuai tingkat paket (proofread / substantif)         |
| Output admin    | File naskah hasil editing + catatan perubahan besar                  |
| Approve penulis | **Approval 1** — tombol `Setuju, lanjut layout` atau `Ajukan revisi` |
| Revisi          | Unlimited round selama tahap aktif (aturan §4)                       |
| SLA default     | Editing 14 hari; tiap round revisi +5 hari                           |

Setelah approve: tahap `Editing` = `disetujui`, tahap `Layout & Cover` dibuat, proyek `layout_cover`.

### 3.5 Layout & Cover (Tahap produksi 2)

- **Layout interior** (admin, internal — tidak ada approval tersendiri): layouting sesuai spesifikasi cetak (ukuran, margin, halaman awal bab, dsb.).
- **Cover** (admin): 1–2 alternatif desain diupload.
- **Approve penulis: Approval 2 — Cover** (pilih salah satu alternatif atau ajukan revisi).
- Revisi cover unlimited selama tahap aktif; setelah approve, cover terkunci.
- SLA default: 10 hari + 3 hari per round revisi.

### 3.6 Proof cetak (Tahap produksi 3)

- Admin menyusun **proof** (PDF final persis seperti file cetak: layout + cover).
- **Approve penulis: Approval 3 — Proof.** Penulis diperintahkan memeriksa: nama penulis, typo yang tersisa, halaman, isi cover.
- Ini approval terakhir; setelah ini file siap-cetak terkunci dan menjadi **file produksi POD**.
- SLA default: 5 hari + 2 hari per round revisi.

### 3.7 ISBN & legal (Admin)

Sub-langkah yang dilacak sebagai checklist di tahap `isbn`:

1. Berkas siap-cetak final + metadata (judul, penulis, penerbit, kategori, halaman, dimensi).
2. **Halaman produk pra-terbit (`/buku/<slug>`)** dibuat otomatis dengan status `pra_terbit` (_Dalam Pengajuan ISBN — Segera Terbit_): dapat diakses publik tanpa login oleh verifikator Perpusnas RI, tombol pembelian terkunci sampai ISBN terbit, dan `slug` dikunci permanen agar tautan tidak patah saat terbit.
3. **Pengajuan e-ISBN / ISBN cetak** via Perpustakaan Nasional RI (`isbn.perpusnas.go.id`) dengan melampirkan URL `/buku/<slug>` yang disalin dari modul `/admin/isbn`.
   - **ISBN cetak** dan **ISBN digital (PDF/EPUB)** diajukan terpisah → dua nomor.
4. ISBN terbit → catat nomor per format (disimpan per `format_buku.isbn`, mendukung e-ISBN berbeda untuk PDF/EPUB atau format cetak-only).
5. **Kewajiban penyerahan eksemplar (KCKR)** ke Perpusnas — dicatat sebagai checklist kepatuhan **pasca-terbit** (tidak memblokir transisi `isbn → siap_terbit` karena eksemplar fisik baru dicetak setelah ISBN keluar).
6. Opsional: HAKI/cipta (bisa dijual sebagai add-on).

SLA default: mengikuti e-ISBN (bervariasi, umumnya 2–4 minggu) — tampilkan estimasi ke penulis, bukan janji.

### 3.8 Siap terbit (Admin)

Halaman **Siap Terbit** mengunci admin melakukan:

- [ ] Set **harga jual per format** (cetak, PDF, EPUB)
- [ ] Set **rate royalti** per format (default dari pengaturan, bisa override)
- [ ] Buat **listing toko**: cover, deskripsi final, kategori, kata kunci, halaman, dimensi, berat (untuk ongkir)
- [ ] Status buku toko = `terbit` (live di katalog)
- [ ] Kirim **eksemplar cetak ke penulis** sesuai paket → dibuat sebagai pesanan internal `eksemplar_penulis` (alur kirim sama dengan order toko, tanpa pembayaran)

### 3.9 Terbit

- Penulis menerima notifikasi "Buku Anda telah terbit" + link halaman produk.
- Dashboard penulis menampilkan link toko, royalti rate, dan saldo royalti (mulai 0).
- Setiap penjualan mulai mengakumulasi royalti otomatis (doc 04).

## 4. Aturan revisi (unlimited per tahap)

1. **Satu round revisi** = penulis mengajukan (komentar + opsional file penandaan) → admin mengerjakan → admin upload hasil revisi → penulis menilai lagi. Jumlah round tidak dibatasi **selama tahap masih aktif**.
2. **Ruang lingkup revisi** = perubahan atas hasil tahap tersebut. Contoh: revisi editing boleh menyentuh isi naskah; revisi cover boleh menyentuh desain cover. Ganti judul buku atau isi 30% naskah saat tahap cover = **perubahan scope**, ditangani komersial: admin menerbitkan **invoice tambahan** (`proyek_buku 1:N invoice`) → penulis bayar & upload bukti → setelah terverifikasi, tahap terkait dibuka kembali (`reopen`) untuk round revisi berbayar.
3. **Tahap terkunci setelah approve** — tombol approve menampilkan konfirmasi eksplisit: _"Setelah disetujui, perubahan pada [naskah/cover/proof] memerlukan biaya tambahan."_
4. Semua round revisi tercatat sebagai thread per tahap (siapa bilang apa, kapan, file apa) — bahan bukti bila ada sengketa.

## 5. Matriks notifikasi

| Event                           | Penerima | Isi                                               |
| ------------------------------- | -------- | ------------------------------------------------- |
| Pengajuan dibuat                | Admin    | Pengajuan baru menunggu pembayaran                |
| Bukti transfer jasa diupload    | Admin    | Verifikasi pembayaran diperlukan                  |
| Transfer terverifikasi          | Penulis  | Pembayaran diterima, naskah masuk kurasi          |
| Kurasi diterima                 | Penulis  | Produksi dimulai (editing)                        |
| Kurasi ditolak + refund         | Penulis  | Naskah tidak diterima, refund diproses, alasan    |
| Hasil tahap diupload            | Penulis  | Naskah/cover/proof siap ditinjau — butuh approval |
| Penulis approve / ajukan revisi | Admin    | Proyek `<kode>` butuh tindakan                    |
| Approval 3 selesai              | Penulis  | Proyek masuk tahap ISBN                           |
| ISBN tercatat                   | Penulis  | ISBN cetak & digital buku Anda                    |
| Buku terbit                     | Penulis  | Link halaman produk, info royalti                 |
| Eksemplar dikirim               | Penulis  | No. resi eksemplar paket                          |

## 6. SLA default per tahap (konfigurasi)

| Tahap          | Durasi admin        | Revisi (per round) |
| -------------- | ------------------- | ------------------ |
| Kurasi         | 3 hari              | —                  |
| Editing        | 14 hari             | +5 hari            |
| Layout & Cover | 10 hari             | +3 hari            |
| Proof cetak    | 5 hari              | +2 hari            |
| ISBN           | estimasi 2–4 minggu | —                  |
| Siap terbit    | 2 hari              | —                  |

SLA bukan janji kontrak otomatis — ditampilkan sebagai estimasi di dashboard penulis dan dipakai admin sebagai target kerja.
