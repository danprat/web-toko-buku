// Generator seed: membaca modul seed demo lama (publishing/author/admin-data) dan
// menghasilkan seed/seed.sql untuk D1 (lokal & remote). ID deterministik; timestamp
// historis mengikuti narasi demo (basis 2026-11-22), akun memakai password PBKDF2.
//
// Pakai: bun scripts/generate-seed.ts > seed/seed.sql
//   env: ADMIN_PASSWORD (default "ruangnaskah-admin-2026"), DEMO_PASSWORD (default "ruangnaskah-demo")

import {
  ADMIN_PASSWORD as ADMIN_PASSWORD_ENV,
  DEMO_PASSWORD as DEMO_PASSWORD_ENV,
} from "./seed-env";
import {
  books,
  publishingPackages,
  publishingAddOns,
  bankAccounts,
} from "../src/lib/publishing-data";
import {
  initialAuthorProfiles,
  authorProjects,
  initialRoyaltyLedger,
} from "../src/lib/author-data";
import {
  adminOrders,
  verificationQueue,
  isbnQueue,
  initialPayouts,
  initialRefundRecords,
} from "../src/lib/admin-data";

const ADMIN_PASSWORD = ADMIN_PASSWORD_ENV;
const DEMO_PASSWORD = DEMO_PASSWORD_ENV;

// ---------- helpers ----------

let uuidCounter = 0;
const uuidNamespace = "00000000-0000-4000-8000-";
const uidMemo = new Map<string, string>();
const uid = (key: string): string => {
  const existing = uidMemo.get(key);
  if (existing) return existing;
  const generated = `${uuidNamespace}${String(++uuidCounter).padStart(12, "0")}`;
  uidMemo.set(key, generated);
  return generated;
};

const esc = (value: unknown): string => {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(Math.round(value));
  if (typeof value === "boolean") return value ? "1" : "0";
  if (value instanceof Date) return String(value.getTime());
  if (typeof value === "object") {
    return `'${JSON.stringify(value).replace(/'/g, "''")}'`;
  }
  return `'${String(value).replace(/'/g, "''")}'`;
};

const iso = (dateStr: string, time = "09:00"): string =>
  new Date(`${dateStr}T${time}:00+07:00`).getTime();

async function hashPassword(password: string, saltB64: string): Promise<string> {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: 100_000 },
    keyMaterial,
    256,
  );
  return `pbkdf2$100000$${saltB64}$${btoa(String.fromCharCode(...new Uint8Array(bits)))}`;
}

// Salt tetap agar seed reproducible (demo only).
const SALT_ADMIN = "cnVhbmduYXNrwYWh";
const SALT_DEMO = "cnVhbmduYXNrYWgtZGVtbw==";

const T = (dateStr: string, time?: string) => iso(dateStr, time);

// ---------- akun ----------

type AccountDef = {
  nama: string;
  email: string;
  role: "pembaca" | "penulis" | "admin";
  isAuthor: boolean;
  isAdmin: boolean;
  phone: string | null;
};
const ACCOUNTS: AccountDef[] = [
  {
    nama: "Admin Ruang Naskah",
    email: "admin@ruangnaskah.id",
    role: "admin",
    isAuthor: true,
    isAdmin: true,
    phone: "081200000001",
  },
  {
    nama: "Dewi Anggraini",
    email: "dewi.anggraini@mail.com",
    role: "pembaca",
    isAuthor: false,
    isAdmin: false,
    phone: "081200000002",
  },
  {
    nama: "Budi Santoso",
    email: "budi.santoso@mail.com",
    role: "pembaca",
    isAuthor: false,
    isAdmin: false,
    phone: "081200000003",
  },
  {
    nama: "Nadia Pramesti",
    email: "nadia.pramesti@mail.com",
    role: "penulis",
    isAuthor: true,
    isAdmin: false,
    phone: "081200000004",
  },
  {
    nama: "Mira Sasmita",
    email: "mira.sasmita@mail.com",
    role: "penulis",
    isAuthor: true,
    isAdmin: false,
    phone: "081200000005",
  },
  {
    nama: "Dimas Wicaksono",
    email: "dimas.wicaksono@mail.com",
    role: "penulis",
    isAuthor: true,
    isAdmin: false,
    phone: "081200000006",
  },
  {
    nama: "Sinta Maharani",
    email: "sinta.maharani@mail.com",
    role: "penulis",
    isAuthor: true,
    isAdmin: false,
    phone: "081200000007",
  },
  {
    nama: "Gilang Ramadhan",
    email: "gilang.ramadhan@mail.com",
    role: "penulis",
    isAuthor: true,
    isAdmin: false,
    phone: "081200000008",
  },
];

const userIdByEmail = new Map<string, string>();
for (const a of ACCOUNTS) userIdByEmail.set(a.email, uid(a.email));
const userIdByName = new Map<string, string>();
for (const a of ACCOUNTS) userIdByName.set(a.nama, userIdByEmail.get(a.email)!);

// id proyek (uuid) per kode — diisi saat loop proyek, dibaca saat loop buku.
const proyekIdByCode = new Map<string, string>();
function proyekUuidByCode(codeLower: string): string | null {
  return proyekIdByCode.get(codeLower) ?? null;
}

// ---------- kumpulan statement ----------

const out: string[] = [];
const add = (sql: string) => out.push(sql);

// users + author_profiles
add("BEGIN TRANSACTION;");
add(
  "DELETE FROM sessions; DELETE FROM audit_log; DELETE FROM notifikasi; DELETE FROM refund_item; DELETE FROM refund; DELETE FROM lisensi_digital; DELETE FROM pesanan_item; DELETE FROM pengiriman_ulang; DELETE FROM komplain; DELETE FROM pembayaran; DELETE FROM invoice; DELETE FROM royalti_ledger; DELETE FROM payout_royalti; DELETE FROM revisi; DELETE FROM proyek_riwayat; DELETE FROM tahap_produksi; DELETE FROM proyek_addon; DELETE FROM isbn_pengajuan; DELETE FROM format_buku; DELETE FROM buku_toko; DELETE FROM pesanan; DELETE FROM proyek_buku; DELETE FROM author_profiles; DELETE FROM users; DELETE FROM paket; DELETE FROM addon; DELETE FROM rekening_bank; DELETE FROM pengaturan; DELETE FROM counters;",
);

for (const a of ACCOUNTS) {
  const hash = a.isAdmin
    ? await hashPassword(ADMIN_PASSWORD, SALT_ADMIN)
    : await hashPassword(DEMO_PASSWORD, SALT_DEMO);
  add(
    `INSERT INTO users (id, nama, email, phone, password_hash, role, is_author, is_admin, email_verified_at, is_active, created_at, updated_at) VALUES (${esc(
      userIdByEmail.get(a.email),
    )}, ${esc(a.nama)}, ${esc(a.email)}, ${esc(a.phone)}, ${esc(hash)}, ${esc(a.role)}, ${a.isAuthor}, ${a.isAdmin}, ${T("2026-10-01")}, 1, ${T("2026-10-01")}, ${T("2026-10-01")});`,
  );
}

for (const p of initialAuthorProfiles) {
  const userId = userIdByName.get(p.name);
  if (!userId) continue;
  add(
    `INSERT INTO author_profiles (user_id, nama_lengkap_ktp, nik, alamat, alamat_pengiriman, bank_nama, bank_no, bank_atas_nama, bank_verified, pending_review_note, created_at, updated_at) VALUES (${esc(
      userId,
    )}, ${esc(p.name)}, ${esc(p.nik || null)}, ${esc(p.addressKtp || null)}, ${esc(p.shippingAddress)}, ${esc(
      p.bankName || null,
    )}, ${esc(p.bankNumber || null)}, ${esc(p.bankHolder || null)}, ${p.bankVerified}, ${esc(
      p.pendingReviewNote ?? null,
    )}, ${T("2026-10-01")}, ${T("2026-11-21")});`,
  );
}

// paket / addon / rekening
for (const [i, p] of publishingPackages.entries()) {
  add(
    `INSERT INTO paket (id, kode, nama, deskripsi, harga, fitur, eksemplar_cetak, royalti_cetak, royalti_digital, included_addons, populer, aktif, urutan, created_at, updated_at) VALUES (${esc(
      uid("paket-" + p.code),
    )}, ${esc(p.code)}, ${esc(p.name)}, ${esc(p.description)}, ${p.price}, ${esc(p.features)}, ${
      p.exemplarCopies
    }, 10, 40, ${esc(p.includedAddOns)}, ${p.popular === true}, 1, ${i}, ${T("2026-10-01")}, ${T("2026-10-01")});`,
  );
}
for (const a of publishingAddOns) {
  add(
    `INSERT INTO addon (id, kode, nama, deskripsi, harga, aktif, created_at, updated_at) VALUES (${esc(
      uid(a.id),
    )}, ${esc(a.id)}, ${esc(a.name)}, ${esc(a.detail)}, ${a.price}, 1, ${T("2026-10-01")}, ${T("2026-10-01")});`,
  );
}
for (const b of bankAccounts) {
  add(
    `INSERT INTO rekening_bank (id, kode, bank_nama, no_rekening, atas_nama, aktif, created_at, updated_at) VALUES (${esc(
      uid(b.id),
    )}, ${esc(b.id)}, ${esc(b.bank)}, ${esc(b.number)}, ${esc(b.holder)}, ${b.active}, ${T("2026-10-01")}, ${T("2026-10-01")});`,
  );
}

// pengaturan skalar
const scalarSettings: Record<string, unknown> = {
  defaultRoyaltyCetak: 10,
  defaultRoyaltyDigital: 40,
  minPayout: 100000,
  taxRate: 0,
  invoiceExpiryDays: 3,
  orderExpiryHours: 48,
  couriers: { JNE: true, SiCepat: true, "J&T": true, AnterAja: false },
  leadTimeCetak: "3–5 hari kerja",
  maxDownloadDigital: 3,
  brandName: "Ruang Naskah",
  supportContact: "halo@ruangnaskah.id",
  legalText:
    "Hak cipta naskah tetap milik penulis. Buku cetak diproduksi dengan sistem print-on-demand — dicetak setelah pesanan terverifikasi. Lisensi digital ber-watermark tidak dapat dipindahkan antar-akun.",
  faqText:
    "Apakah naskah saya tetap milik saya? — Ya. Berapa lama produksi? — Editing 14 hari, layout & cover 10 hari, proof 5 hari (SLA, bukan janji). Bagaimana royalti dihitung? — % dari harga jual per format, payout bulanan.",
};
for (const [key, value] of Object.entries(scalarSettings)) {
  add(
    `INSERT INTO pengaturan (key, value, updated_at) VALUES (${esc(key)}, ${esc(JSON.stringify(value))}, ${T("2026-10-01")});`,
  );
}

// proyekUuidByCode dideklarasikan di atas (map diisi saat loop proyek di bawah)

// ---------- proyek penulis ----------

const STAGES = ["kurasi", "editing", "layout_cover", "proof_cetak", "isbn", "siap_terbit"] as const;

for (const p of authorProjects) {
  const proyekId = uid(p.id);
  proyekIdByCode.set(p.id, proyekId);
  const userId = userIdByName.get(p.writer.name);
  const paket = publishingPackages.find((pkg) => pkg.name === p.packageName);
  const status = p.status as string;
  const createdAt = T("2026-10-05", "10:00");
  add(
    `INSERT INTO proyek_buku (id, kode, user_id, paket_id, judul, penulis_tampil, kategori, sinopsis, target_pembaca, estimasi_halaman, jumlah_kata, file_draft_path, file_draft_name, file_draft_size, status, estimasi, royalti_cetak, royalti_digital, kurasi_checklist, chosen_cover_id, print_ready_path, print_ready_name, print_ready_size, alasan_tolak, created_at, updated_at) VALUES (${esc(
      proyekId,
    )}, ${esc(p.code.toUpperCase())}, ${esc(userId)}, ${esc(paket ? uid("paket-" + paket.code) : null)}, ${esc(
      p.title,
    )}, ${esc(p.writer.name)}, ${esc(p.category)}, ${esc(p.synopsis)}, ${esc(p.targetReader ?? null)}, ${esc(
      p.estimatedPages ?? null,
    )}, ${esc(p.estimatedWords ?? null)}, ${esc(`drafts/${p.code}/draft`)}, ${esc(
      p.files[0]?.name ?? "naskah.docx",
    )}, 1240000, ${esc(status)}, ${esc(p.estimation ?? null)}, ${esc(p.royaltyRate?.cetak ?? null)}, ${esc(
      p.royaltyRate?.digital ?? null,
    )}, ${esc(p.kurasiChecklist ?? [])}, ${esc(p.chosenCoverId ?? null)}, ${
      p.printReadyFile ? esc(`stage-outputs/${p.code}/print-ready`) : "NULL"
    }, ${esc(p.printReadyFile ?? null)}, 2400000, ${esc(p.rejection?.reason ?? null)}, ${createdAt}, ${T(
      "2026-11-21",
    )});`,
  );

  // invoice jasa
  add(
    `INSERT INTO invoice (id, kode, tipe, proyek_id, user_id, jumlah, status, kadaluarsa_at, extended_count, created_at, updated_at) VALUES (${esc(
      uid("inv-" + p.id),
    )}, ${esc(p.invoice.code)}, 'jasa_penerbitan', ${esc(proyekId)}, ${esc(userId)}, ${p.invoice.amount}, ${esc(
      p.invoice.paid
        ? "lunas"
        : status === "menunggu_verifikasi"
          ? "menunggu_verifikasi"
          : status === "dibatalkan"
            ? "void"
            : "menunggu_pembayaran",
    )}, ${T(p.invoice.dueAt || "2026-11-25")}, 0, ${T("2026-10-05", "10:00")}, ${T("2026-11-21")});`,
  );

  // bukti transfer jasa (verificationQueue jenis Jasa)
  if (status === "menunggu_verifikasi") {
    const ver = verificationQueue.find((v) => v.jenis === "Jasa" && v.reference === p.id);
    if (ver) {
      const rekening = ver.targetAccount.startsWith("BNI") ? uid("bank-bni") : uid("bank-bca");
      add(
        `INSERT INTO pembayaran (id, invoice_id, rekening_bank_id, nama_pengirim, bank_asal, nominal, transfer_at, catatan_pengirim, bukti_path, status, catatan_admin, verified_by, verified_at, created_at, updated_at) VALUES (${esc(
          uid("bay-jasa-" + p.id),
        )}, ${esc(uid("inv-" + p.id))}, ${esc(rekening)}, ${esc(ver.sender.name)}, ${esc(ver.sender.bank)}, ${
          ver.reported
        }, ${T(ver.transferDate)}, ${esc(ver.senderNote || null)}, ${esc(ver.proof)}, 'menunggu_verifikasi', NULL, NULL, NULL, ${T(
          "2026-11-20",
          "06:05",
        )}, ${T("2026-11-20", "06:05")});`,
      );
    }
  }

  // add-on snapshot
  for (const name of p.addOns) {
    const addon = publishingAddOns.find((a) => a.name === name);
    if (addon) {
      add(
        `INSERT INTO proyek_addon (id, proyek_id, addon_id, harga_snapshot, created_at, updated_at) VALUES (${esc(
          uid(`${p.id}-${addon.id}`),
        )}, ${esc(proyekId)}, ${esc(uid(addon.id))}, ${addon.price}, ${T("2026-10-05")}, ${T("2026-10-05")});`,
      );
    }
  }

  // tahap produksi: status tahap aktif mengikuti status proyek
  const stageStatusMap: Record<string, string> = {
    draft: "belum_mulai",
    menunggu_verifikasi: "belum_mulai",
    kurasi: "proses",
    editing: "proses",
    layout_cover: "proses",
    proof_cetak: "proses",
    isbn: "proses",
    siap_terbit: "selesai",
    terbit: "selesai",
    ditolak_refund: "selesai",
    dibatalkan: "belum_mulai",
  };
  const activeStage =
    status === "editing" ||
    status === "layout_cover" ||
    status === "proof_cetak" ||
    status === "isbn"
      ? status
      : ["kurasi", "menunggu_verifikasi", "draft"].includes(status)
        ? "kurasi"
        : null;
  const activeRound = p.activeRound ?? 1;
  for (const stage of STAGES) {
    const isActive = stage === activeStage;
    const past =
      STAGES.indexOf(stage) < STAGES.indexOf((activeStage ?? "kurasi") as (typeof STAGES)[number]);
    const stageState = isActive
      ? (p.stageStatus ?? "proses")
      : past || stageStatusMap[status] === "selesai"
        ? "selesai"
        : "belum_mulai";
    const hasResult = isActive && p.stageStatus === "menunggu_approval" && p.activeResult;
    add(
      `INSERT INTO tahap_produksi (id, proyek_id, tahap, status, round_no, file_output_path, file_output_name, file_output_size, cover_options, catatan_admin, mulai_at, selesai_at, created_at, updated_at) VALUES (${esc(
        uid(`${p.id}-${stage}`),
      )}, ${esc(proyekId)}, ${esc(stage)}, ${esc(stageState)}, ${isActive ? activeRound : 1}, ${
        hasResult ? esc(`stage-outputs/${p.code}/r${activeRound}`) : "NULL"
      }, ${hasResult ? esc(p.activeResult!.fileName) : "NULL"}, ${hasResult ? 1800000 : "NULL"}, ${
        hasResult && p.activeResult!.coverOptions?.length
          ? esc(p.activeResult!.coverOptions)
          : "'[]'"
      }, ${esc(hasResult ? p.activeResult!.adminNote : "")}, ${
        isActive || past ? T("2026-11-01") : "NULL"
      }, ${stageState === "selesai" ? T("2026-11-15") : "NULL"}, ${T("2026-10-05")}, ${T("2026-11-21")});`,
    );
  }

  // thread revisi pada tahap aktif
  const activeStageRow = activeStage ? `${p.id}-${activeStage}` : null;
  for (const [i, msg] of (p.thread ?? []).entries()) {
    if (!activeStageRow) break;
    add(
      `INSERT INTO revisi (id, tahap_id, pengirim, pesan, file_path, file_name, file_size, round_no, created_at, updated_at) VALUES (${esc(
        uid(`${p.id}-msg-${i}`),
      )}, ${esc(uid(activeStageRow))}, ${esc(msg.role)}, ${esc(msg.text)}, NULL, ${esc(
        msg.file?.name ?? null,
      )}, NULL, ${activeRound}, ${T("2026-11-19", msg.time.includes("06") ? "06:05" : "14:30")}, ${T(
        "2026-11-19",
      )});`,
    );
  }

  // riwayat
  for (const [i, h] of (p.history ?? []).entries()) {
    add(
      `INSERT INTO proyek_riwayat (id, proyek_id, tahap, round_no, ringkasan, file_name, file_size, created_at, updated_at) VALUES (${esc(
        uid(`${p.id}-hist-${i}`),
      )}, ${esc(proyekId)}, ${esc(
        (
          {
            Editing: "editing",
            "Layout & Cover": "layout_cover",
            "Proof Cetak": "proof_cetak",
          } as Record<string, string>
        )[h.stage] ?? "kurasi",
      )}, ${i + 1}, ${esc(h.summary)}, ${esc(h.resultFile ?? null)}, NULL, ${T("2026-11-15")}, ${T(
        "2026-11-15",
      )});`,
    );
  }

  // ISBN queue
  const isbn = isbnQueue.find((r) => r.projectCode.toUpperCase() === p.code.toUpperCase());
  if (isbn) {
    add(
      `INSERT INTO isbn_pengajuan (id, proyek_id, status, isbn_cetak, isbn_digital, product_slug, checklist_legal, diajukan_at, terbit_at, created_at, updated_at) VALUES (${esc(
        uid("isbn-" + p.id),
      )}, ${esc(proyekId)}, ${esc(
        isbn.status === "Terbit"
          ? "terbit"
          : isbn.status === "Diajukan"
            ? "diajukan"
            : "belum_diajukan",
      )}, ${esc(isbn.isbnCetak || null)}, ${esc(isbn.isbnDigital || null)}, ${esc(isbn.productSlug ?? null)}, ${esc(
        { depositEksemplar: isbn.legal.depositEksemplar, haki: isbn.legal.haki },
      )}, ${isbn.submittedAt !== "—" ? T(isbn.submittedAt) : "NULL"}, ${
        isbn.status === "Terbit" ? T("2026-10-30") : "NULL"
      }, ${T("2026-10-20")}, ${T("2026-11-21")});`,
    );
  }
}

// ---------- buku toko + format ----------

const bookIdBySlug = new Map<string, string>();
for (const b of books) {
  const id = uid("buku-" + b.slug);
  bookIdBySlug.set(b.slug, id);
  const proyekUuid = b.proyekId ? proyekUuidByCode(b.proyekId) : null;
  add(
    `INSERT INTO buku_toko (id, proyek_id, judul, penulis, penerbit, slug, kategori, sinopsis, deskripsi, cover_path, highlight, isbn_cetak, isbn_digital, halaman, dimensi, status, royalti_cetak, royalti_digital, terbit_at, created_at, updated_at) VALUES (${esc(
      id,
    )}, ${esc(proyekUuid)}, ${esc(b.title)}, ${esc(b.author)}, ${esc(b.publisher ?? "Ruang Naskah")}, ${esc(
      b.slug,
    )}, ${esc(b.category)}, ${esc(b.synopsis)}, ${esc(b.description)}, ${esc(b.cover)}, ${esc(
      b.highlight ?? null,
    )}, ${esc(b.isbnCetak ?? null)}, ${esc(b.isbnDigital ?? null)}, ${esc(b.pages ?? null)}, ${esc(
      b.dimensions ?? null,
    )}, ${esc(b.status)}, ${b.royaltyRate.cetak}, ${b.royaltyRate.digital}, ${
      b.publishedAt ? T(b.publishedAt) : "NULL"
    }, ${T("2026-10-01")}, ${T("2026-11-20")});`,
  );
  for (const f of b.formats) {
    add(
      `INSERT INTO format_buku (id, buku_toko_id, format, harga, harga_diskon, berat_gram, isbn, file_master_path, aktif, created_at, updated_at) VALUES (${esc(
        uid(`${b.slug}-${f.name}`),
      )}, ${esc(id)}, ${esc(f.name)}, ${f.price}, ${esc(f.discountPrice ?? null)}, ${esc(
        f.weightGram ?? null,
      )}, ${esc(f.isbn ?? null)}, ${esc(f.masterFile ?? null)}, ${f.active}, ${T("2026-10-01")}, ${T(
        "2026-11-20",
      )});`,
    );
  }
}

// ---------- pesanan ----------

const formatIdByBookAndName = (slug: string, format: string) => uid(`${slug}-${format}`);
const licenseSeqRef = { value: 3 };

for (const o of adminOrders) {
  const buyerId = userIdByName.get(o.buyer.name) ?? userIdByName.get("Dewi Anggraini")!;
  const createdAt = T(o.date, "10:00");
  const proyekUuid = o.proyekId ? (proyekIdByCode.get(o.proyekId) ?? null) : null;
  const pesananId = uid(o.code);
  add(
    `INSERT INTO pesanan (id, kode, user_id, jenis, proyek_id, status, subtotal, ongkir, total, kurir, layanan_kurir, resi, tracking_url, alamat_snapshot, berat_total_gram, created_at, updated_at) VALUES (${esc(
      pesananId,
    )}, ${esc(o.code)}, ${esc(buyerId)}, ${o.jenis === "eksemplar_penulis" ? "'eksemplar_penulis'" : "'toko'"}, ${esc(
      proyekUuid,
    )}, ${esc(o.status)}, ${o.subtotal}, ${o.shipping}, ${o.total}, ${esc(o.courier ?? null)}, NULL, ${esc(
      o.resi ?? null,
    )}, ${esc(o.trackingUrl ?? null)}, ${esc(
      o.address
        ? {
            nama: o.buyer.name,
            phone: o.buyer.phone,
            full: o.address.full,
            kecamatan: o.address.kecamatan,
            kota: o.address.kota,
            postal: o.address.postal,
          }
        : null,
    )}, ${o.items.filter((i) => i.jenis === "fisik").reduce((s, i) => s + 300 * i.qty, 0)}, ${createdAt}, ${createdAt});`,
  );

  for (const [idx, item] of o.items.entries()) {
    const fmtId = formatIdByBookAndName(item.slug, item.format);
    add(
      `INSERT INTO pesanan_item (id, pesanan_id, format_buku_id, jenis, slug_snapshot, judul_snapshot, format_snapshot, harga_snapshot, qty, status_cetak, refunded, created_at, updated_at) VALUES (${esc(
        item.id,
      )}, ${esc(pesananId)}, ${esc(fmtId)}, ${item.jenis === "fisik" ? "'fisik'" : "'digital'"}, ${esc(
        item.slug,
      )}, ${esc(item.title)}, ${esc(item.format)}, ${item.price}, ${item.qty}, ${
        item.printed ? "'dicetak'" : "'-'"
      }, ${item.refunded === true}, ${createdAt}, ${createdAt});`,
    );

    // lisensi digital: seed modules + pesanan dibayar ke atas
    const lic = [
      "dibayar",
      "diproses_cetak",
      "dikemas",
      "dikirim",
      "selesai",
      "direfund_sebagian",
    ].includes(o.status)
      ? item.jenis === "digital"
      : false;
    if (lic && item.license?.id) {
      const seq = ++licenseSeqRef.value;
      const quota = item.license.quotaLeft ?? 0;
      add(
        `INSERT INTO lisensi_digital (id, kode, pesanan_item_id, user_id, format_buku_id, token, watermark, download_count, max_download, aktif, reset_requested, created_at, updated_at) VALUES (${esc(
          uid("lis-" + item.id),
        )}, ${esc(item.license.id)}, ${esc(item.id)}, ${esc(buyerId)}, ${esc(fmtId)}, ${esc(
          `tok-${o.code}-${seq}`,
        )}, ${esc(`${o.buyer.name} — ${o.buyer.email}`)}, ${3 - quota}, 3, ${
          item.refunded === true ? 0 : 1
        }, ${o.code === "ORD-20261118-001" && idx === 1 ? 1 : 0}, ${createdAt}, ${T("2026-11-21")});`,
      );
    }
  }

  // invoice order + pembayaran
  if (o.jenis !== "eksemplar_penulis") {
    const invoiceKode = o.payment?.invoice ?? `INV-${o.code}`;
    const invStatus =
      ["dibayar", "diproses_cetak", "dikemas", "dikirim", "selesai"].includes(o.status) ||
      o.status === "direfund" ||
      o.status === "direfund_sebagian"
        ? "lunas"
        : o.status === "menunggu_verifikasi"
          ? "menunggu_verifikasi"
          : o.status === "dibatalkan"
            ? "void"
            : "menunggu_pembayaran";
    const invId = uid("inv-" + o.code);
    const deadline =
      o.deadlineAt ??
      (invStatus === "menunggu_pembayaran" ? createdAt + 48 * 3600_000 : createdAt + 48 * 3600_000);
    add(
      `INSERT INTO invoice (id, kode, tipe, pesanan_id, user_id, jumlah, status, kadaluarsa_at, extended_count, created_at, updated_at) VALUES (${esc(
        invId,
      )}, ${esc(invoiceKode)}, 'order', ${esc(pesananId)}, ${esc(buyerId)}, ${o.total}, ${esc(invStatus)}, ${esc(
        deadline,
      )}, ${o.extendedCount ?? 0}, ${createdAt}, ${T("2026-11-21")});`,
    );

    const ver = verificationQueue.find(
      (v) => v.jenis === "Order" && v.reference.toUpperCase() === o.code.toUpperCase(),
    );
    if (ver) {
      const rekening = ver.targetAccount.startsWith("BNI") ? uid("bank-bni") : uid("bank-bca");
      add(
        `INSERT INTO pembayaran (id, invoice_id, rekening_bank_id, nama_pengirim, bank_asal, nominal, transfer_at, catatan_pengirim, bukti_path, status, catatan_admin, verified_by, verified_at, created_at, updated_at) VALUES (${esc(
          uid("bay-" + o.code),
        )}, ${esc(invId)}, ${esc(rekening)}, ${esc(ver.sender.name)}, ${esc(ver.sender.bank)}, ${
          ver.reported
        }, ${T(ver.transferDate)}, ${esc(ver.senderNote || null)}, ${esc(ver.proof)}, 'menunggu_verifikasi', ${
          o.lastRejectReason ? esc(o.lastRejectReason) : "NULL"
        }, NULL, NULL, ${T(o.date, "09:41")}, ${T(o.date, "09:41")});`,
      );
    }
  }

  // refund rows
  if (o.refund) {
    const refundSeed = initialRefundRecords.find((r) => r.orderCode === o.code);
    add(
      `INSERT INTO refund (id, kode, pesanan_id, user_id, nominal, alasan, bukti_transfer_path, rekening_tujuan, status, processed_at, created_at, updated_at) VALUES (${esc(
        uid("ref-" + o.code),
      )}, ${esc(o.refund.code ?? uid(o.code))}, ${esc(pesananId)}, ${esc(buyerId)}, ${o.refund.amount}, ${esc(
        o.refund.reason,
      )}, ${refundSeed?.proofFile ? esc(`refund-proofs/${refundSeed.proofFile}`) : "NULL"}, NULL, ${
        o.refund.status === "Selesai" ? "'selesai'" : "'diproses'"
      }, ${o.refund.status === "Selesai" ? T("2026-11-15") : "NULL"}, ${T(o.date)}, ${T(o.date)});`,
    );
    for (const item of o.items.filter((i) => i.refunded)) {
      add(
        `INSERT INTO refund_item (id, refund_id, pesanan_item_id, qty, nominal, created_at, updated_at) VALUES (${esc(
          uid("refi-" + item.id),
        )}, ${esc(uid("ref-" + o.code))}, ${esc(item.id)}, ${item.qty}, ${item.price * item.qty}, ${T(
          o.date,
        )}, ${T(o.date)});`,
      );
    }
  }
}

// ---------- royalti ledger ----------

for (const [i, e] of initialRoyaltyLedger.entries()) {
  const writerId = userIdByName.get(e.writer);
  if (!writerId) continue;
  const payoutKode = e.payoutId ? `PAY-${e.payoutId.replace("PAY-", "")}` : null;
  add(
    `INSERT INTO royalti_ledger (id, user_id, tipe, jumlah, keterangan, order_kode, payout_id, created_at, updated_at) VALUES (${esc(
      e.id,
    )}, ${esc(writerId)}, ${esc(e.type)}, ${e.amount}, ${esc(e.desc)}, ${esc(e.orderCode ?? null)}, ${esc(
      e.payoutId ?? null,
    )}, ${T(e.date, "12:00")}, ${T(e.date, "12:00")});`,
  );
}

// ---------- payout ----------

for (const p of initialPayouts) {
  const writerId = userIdByName.get(p.writer);
  if (!writerId) continue;
  const profile = initialAuthorProfiles.find((a) => a.name === p.writer);
  add(
    `INSERT INTO payout_royalti (id, kode, user_id, periode, total_bruto, potongan_pajak, netto, rekening_snapshot, status, bukti_transfer_path, dibayar_at, rollover_reason, created_at, updated_at) VALUES (${esc(
      uid(p.id),
    )}, ${esc(p.id)}, ${esc(writerId)}, ${esc(p.period)}, ${p.balance}, ${p.tax}, ${p.net}, ${esc(
      profile?.bankNumber
        ? {
            bankNama: profile.bankName,
            bankNo: profile.bankNumber,
            bankAtasNama: profile.bankHolder,
          }
        : null,
    )}, ${esc(
      p.status === "Dibayar" ? "dibayar" : p.status === "Rolled over" ? "rolled_over" : "diproses",
    )}, ${p.proofFile ? esc(`payout-proofs/${p.proofFile}`) : "NULL"}, ${
      p.paidAt ? T(p.paidAt) : "NULL"
    }, ${esc(p.rolloverReason ?? null)}, ${T(p.period + "-01", "12:00")}, ${T(p.period + "-01", "12:00")});`,
  );
}

// ---------- notifikasi demo ----------

const notifSeeds = [
  {
    nama: "Nadia Pramesti",
    judul: "Rumah Angin menunggu persetujuan Anda",
    isi: "Hasil editing round 2 siap ditinjau — tim produksi menunggu keputusan Anda.",
    link: "/penulis/proyek/prj-2026-014",
    tanggal: "2026-11-20T14:30:00+07:00",
  },
  {
    nama: "Nadia Pramesti",
    judul: "ISBN Kota di Balik Hujan tercatat",
    isi: "ISBN cetak 978-623-8811-02-4 · digital 978-623-8811-03-1 — buku terbit 30 Okt.",
    link: "/penulis/proyek/prj-2026-006",
    tanggal: "2026-10-29T11:00:00+07:00",
  },
  {
    nama: "Nadia Pramesti",
    judul: "Eksemplar cetak dalam perjalanan",
    isi: "5 eksemplar dikirim via JNE 8812003456.",
    link: "/penulis",
    tanggal: "2026-11-02T09:00:00+07:00",
  },
];
for (const [i, n] of notifSeeds.entries()) {
  const userId = userIdByName.get(n.nama)!;
  add(
    `INSERT INTO notifikasi (id, user_id, tipe, judul, isi, link, dibaca_at, created_at, updated_at) VALUES (${esc(
      uid(`notif-${i}`),
    )}, ${esc(userId)}, 'info', ${esc(n.judul)}, ${esc(n.isi)}, ${esc(n.link)}, ${
      i === 0 ? "NULL" : T("2026-11-20")
    }, ${new Date(n.tanggal).getTime()}, ${new Date(n.tanggal).getTime()});`,
  );
}

// counters mulai di atas kode seed
add(
  `INSERT INTO counters (key, value) VALUES ('ord:20261121', 4), ('ord:20261120', 3), ('ord:20261116', 7), ('ord:20261119', 2), ('ord:20261117', 6), ('ord:20261118', 1), ('ord:20261114', 8), ('ex:20261102', 1), ('prj:2026', 24), ('inv-jasa:202610', 9), ('inv-jasa:202611', 21), ('ref:2026', 8), ('lic:global', 5);`,
);

add("COMMIT;");

console.log(out.join("\n"));
void userIdByEmail;
void iso;
