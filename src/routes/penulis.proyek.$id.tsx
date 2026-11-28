import { requireLogin } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  BookUp,
  Check,
  CircleHelp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  PencilLine,
  UploadCloud,
  Wallet,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AuthorShell } from "@/components/author-shell";
import { StatusBadge } from "@/components/status-badge";
import { ThreadRevisi } from "@/components/thread-revisi";
import { TimelineTahap } from "@/components/timeline-tahap";
import { UploadBukti } from "@/components/upload-bukti";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { projectStatusLabel } from "@/lib/author-data";
import { formatDate, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/penulis/proyek/$id")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
  head: () => ({
    meta: [
      { title: "Detail Proyek — Ruang Penulis" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Detail Proyek — Ruang Penulis" },
      {
        property: "og:description",
        content: "Pantau tahap produksi, unduh hasil, dan beri persetujuan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectDetailPage,
});

const PROOF_CHECKLIST = [
  "Nama penulis dan judul di sampul serta halaman judul sudah tepat",
  "Typo, tata letak bab, dan nomor halaman sudah diperiksa",
  "Sinopsis belakang sampul dan isi final sudah sesuai",
];

function ProjectDetailPage() {
  const { id } = Route.useParams();
  const {
    state,
    replaceProjectDraft,
    cancelProject,
    submitProjectPaymentProof,
    submitScopeInvoiceProof,
    approveProjectStage,
    requestProjectRevision,
    addThreadMessage,
  } = useAppStore();

  // Bundle penulis dari server sudah terfilter per sesi.
  const project = state.projects.find((p) => p.id.toLowerCase() === id.toLowerCase());

  const [revisiOpen, setRevisiOpen] = useState(false);
  const [revisiText, setRevisiText] = useState("");
  const [revisiFile, setRevisiFile] = useState<File | null>(null);
  const [chosenCoverId, setChosenCoverId] = useState("");
  const [proofChecks, setProofChecks] = useState<boolean[]>([false, false, false]);
  const [copied, setCopied] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const draftReplaceInput = useRef<HTMLInputElement>(null);

  const firstCoverId = project?.activeResult?.coverOptions?.[0]?.id ?? "";

  useEffect(() => {
    setRevisiOpen(false);
    setRevisiText("");
    setRevisiFile(null);
    setChosenCoverId(firstCoverId);
    setProofChecks([false, false, false]);
  }, [id, project?.activeResult?.uploadedAt, firstCoverId]);

  if (!project) {
    return (
      <AuthorShell title="Proyek tidak ditemukan">
        <div className="border border-dashed border-border bg-surface px-6 py-12 text-center">
          <AlertTriangle className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-semibold">Proyek tidak ditemukan atau bukan milik akun aktif.</p>
          <Button asChild className="mt-4 h-11">
            <Link to="/penulis">Kembali ke ringkasan</Link>
          </Button>
        </div>
      </AuthorShell>
    );
  }

  const stageLabel = projectStatusLabel[project.status];
  const inProduction = ["editing", "layout_cover", "proof_cetak"].includes(project.status);
  const awaitingApproval =
    inProduction && project.stageStatus === "menunggu_approval" && Boolean(project.activeResult);
  const activeResult = project.activeResult;
  const activeBankAccounts = state.settings.bankAccounts.filter((b) => b.active);
  const isbnRecord = state.isbnRecords.find((r) => r.projectCode === project.code);
  const prepubSlug = project.slug ?? isbnRecord?.productSlug;

  const hasCoverOptions =
    project.status === "layout_cover" && Boolean(activeResult?.coverOptions?.length);
  const isProofStage = project.status === "proof_cetak";
  const canApproveNow =
    (!hasCoverOptions || Boolean(chosenCoverId)) && (!isProofStage || proofChecks.every(Boolean));

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ""));
      setCopied(value);
      toast.success(`${label} tersalin`);
    } catch {
      toast.error("Gagal menyalin");
    }
  };

  const handleApprove = async () => {
    const result = await approveProjectStage(project.id, hasCoverOptions ? { chosenCoverId } : undefined);
    if (!result.ok) {
      toast.error("Gagal menyetujui tahap", { description: result.message });
      return;
    }
    toast.success(`${stageLabel} disetujui`, {
      description: "Tahap terkunci. Proyek otomatis maju ke tahap berikutnya.",
    });
  };

  const handleSubmitRevisi = async () => {
    if (!revisiText.trim()) return;
    await requestProjectRevision(project.id, revisiText.trim(), revisiFile ?? undefined);
    setRevisiOpen(false);
    setRevisiText("");
    setRevisiFile(null);
    toast.success("Pengajuan revisi terkirim", {
      description:
        "Masuk thread revisi dan tahap menunggu hasil baru dari admin (unlimited round).",
    });
  };

  const onReplaceDraftFile = (file: File) => {
    if (!/\.(docx|pdf)$/i.test(file.name)) {
      toast.error("Format harus DOCX atau PDF.");
      return;
    }
    const size =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    void replaceProjectDraft(project.id, file);
    toast.success("File draft diperbarui", { description: file.name });
  };

  const pendingScopeInvoices = (project.scopeInvoices ?? []).filter(
    (s) => s.status === "menunggu_pembayaran" || s.status === "menunggu_verifikasi",
  );

  return (
    <AuthorShell title={project.title}>
      <div key={project.id}>
        <Link
          to="/penulis"
          className="-mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Ringkasan
        </Link>

        {/* 1. Header */}
        <section className="mt-4 border border-border bg-background p-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-semibold">{project.code}</span>
            <span className="text-sm text-muted-foreground">
              Paket {project.packageName}
              {project.addOns.length ? ` + ${project.addOns.join(", ")}` : ""}
            </span>
            <StatusBadge
              status={awaitingApproval ? `${stageLabel} — menunggu persetujuan Anda` : stageLabel}
              className="ml-auto"
            />
          </div>
          {project.estimation && (
            <p className="mt-3 flex gap-2 text-sm leading-6 text-muted-foreground">
              <CircleHelp
                className="mt-0.5 size-4 shrink-0 text-info-foreground"
                aria-hidden="true"
              />
              {project.estimation}
            </p>
          )}
        </section>

        {/* 2. TimelineTahap */}
        <section
          aria-label="Timeline tahap produksi"
          className="mt-5 border border-border bg-background p-5"
        >
          <h2 className="mb-5 font-semibold">Tahap produksi</h2>
          <TimelineTahap stages={project.stages} />
        </section>

        {/* State: draft — invoice aktif menunggu transfer + ganti draft + batal */}
        {project.status === "draft" && (
          <section className="mt-5 space-y-5">
            {project.invoice.lastRejectReason && (
              <div
                className="border border-danger/40 bg-danger/5 p-4 text-sm text-danger"
                role="alert"
              >
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                  Bukti transfer ditolak ({project.invoice.rejectCount}/2)
                </p>
                <p className="mt-1">
                  Catatan admin: &ldquo;{project.invoice.lastRejectReason}&rdquo;
                </p>
                <p className="mt-1 text-xs">
                  Upload ulang bukti yang benar (penolakan ke-2 akan mem-void pengajuan).
                </p>
              </div>
            )}

            <div className="border border-border bg-background p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Instruksi pembayaran</h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 text-danger hover:bg-danger/10 hover:text-danger"
                  onClick={() => {
                    cancelProject(project.id);
                    toast.info("Pengajuan dibatalkan.");
                  }}
                >
                  Batalkan pengajuan
                </Button>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Transfer{" "}
                <span className="font-semibold text-foreground">
                  {formatRupiah(project.invoice.amount)}
                </span>{" "}
                ke salah satu rekening berikut sebelum{" "}
                <span className="font-semibold text-foreground">
                  {formatDate(project.invoice.dueAt)}
                </span>
                . Produksi dimulai setelah verifikasi.
              </p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {activeBankAccounts.map((account) => (
                  <li
                    key={account.id}
                    className="flex items-center justify-between gap-2 border border-border bg-surface p-3.5"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase text-muted-foreground">
                        {account.bank}
                      </p>
                      <p className="mt-1 text-lg font-semibold tabular-nums">{account.number}</p>
                      <p className="text-xs text-muted-foreground">a.n. {account.holder}</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0"
                      onClick={() => copyValue(account.number, `Rekening ${account.bank}`)}
                    >
                      {copied === account.number ? (
                        <Check aria-hidden="true" />
                      ) : (
                        <Copy aria-hidden="true" />
                      )}
                      {copied === account.number ? "Tersalin" : "Salin"}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>

            <UploadBukti
              amount={project.invoice.amount}
              reference={project.invoice.code}
              onSubmitProof={(payload, file) =>
                submitProjectPaymentProof(project.id, payload, file)
              }
            />
          </section>
        )}

        {/* Ganti file draft sebelum verifikasi (doc 02 §3.1) */}
        {(project.status === "draft" || project.status === "menunggu_verifikasi") && (
          <section className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-border bg-background p-5">
            <div>
              <h2 className="font-semibold">File draft naskah</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {project.files[0]?.name} ({project.files[0]?.size}) — masih dapat diganti sebelum
                pembayaran terverifikasi.
              </p>
            </div>
            <input
              ref={draftReplaceInput}
              type="file"
              accept=".docx,.pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onReplaceDraftFile(file);
              }}
            />
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => draftReplaceInput.current?.click()}
            >
              <UploadCloud aria-hidden="true" /> Ganti file draft
            </Button>
          </section>
        )}

        {/* State: menunggu verifikasi */}
        {project.status === "menunggu_verifikasi" && (
          <section className="mt-5 border border-warning/40 bg-warning/5 p-5">
            <h2 className="font-semibold text-warning">Bukti transfer diterima</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Bukti diupload {project.proofUploadedAt ?? "baru saja"} — admin memverifikasi maksimal
              24 jam. Jika ditolak (1/2), Anda diminta upload ulang dengan catatan alasan.
            </p>
          </section>
        )}

        {/* State: dibatalkan */}
        {project.status === "dibatalkan" && (
          <section className="mt-5 border border-danger/40 bg-danger/5 p-5" role="alert">
            <h2 className="flex items-center gap-2 font-semibold text-danger">
              <AlertTriangle className="size-5" aria-hidden="true" /> Pengajuan dibatalkan
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Invoice {project.invoice.code} dibatalkan / void.{" "}
              {project.invoice.lastRejectReason
                ? `Alasan: ${project.invoice.lastRejectReason}. `
                : ""}
              Ajukan terbit kembali untuk memulai alur baru.
            </p>
            <Button asChild className="mt-3 h-11">
              <Link to="/penulis/pengajuan">Ajukan terbit lagi</Link>
            </Button>
          </section>
        )}

        {/* State: ditolak kurasi (DINAMIS dari project.rejection) */}
        {project.status === "ditolak_refund" && (
          <section className="mt-5 border border-danger/40 bg-danger/5 p-5" role="alert">
            <h2 className="flex items-center gap-2 font-semibold text-danger">
              <AlertTriangle className="size-5" aria-hidden="true" /> Naskah tidak lolos kurasi
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Alasan:{" "}
              <span className="font-medium text-foreground">
                {project.rejection?.reason ?? "Belum memenuhi kriteria penerbit."}
              </span>
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                Refund penuh {formatRupiah(project.invoice.amount)}
              </span>
              {project.rejection?.refundCode && <span>({project.rejection.refundCode})</span>}
              — status: <StatusBadge status={project.rejection?.refundStatus ?? "Diproses"} />
            </p>
          </section>
        )}

        {/* State: kurasi */}
        {project.status === "kurasi" && (
          <section className="mt-5 border border-border bg-background p-5">
            <h2 className="font-semibold">Kurasi naskah sedang berjalan</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Tim admin menilai kelayakan naskah: kelengkapan, orisinalitas, dan kesesuaian kriteria
              penerbit. Hasil kurasi maksimal 3 hari kerja. Jika ditolak, pembayaran direfund penuh.
            </p>
          </section>
        )}

        {/* State: produksi menunggu admin (belum ada hasil / sedang revisi) */}
        {inProduction && !awaitingApproval && (
          <section className="mt-5 border border-info-soft bg-info-soft/30 p-5">
            <h2 className="font-semibold">
              Tahap {stageLabel} sedang dikerjakan tim produksi (Round {project.activeRound ?? 1})
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {project.stageStatus === "revisi"
                ? "Permintaan revisi Anda telah diterima tim produksi. Anda akan mendapat notifikasi segera setelah hasil revisi baru diunggah."
                : "Tim produksi sedang menyusun hasil tahap ini. Tombol persetujuan akan muncul begitu file hasil diunggah."}
            </p>
          </section>
        )}

        {/* State: ISBN */}
        {project.status === "isbn" && (
          <section className="mt-5 border border-border bg-background p-5">
            <h2 className="font-semibold">Pengajuan e-ISBN &amp; legal</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              File siap-cetak terkunci ({project.printReadyFile ?? "file proof final"}). Status
              pengajuan Perpusnas:{" "}
              <StatusBadge status={isbnRecord?.status ?? "Belum diajukan"} className="ml-1" />
            </p>
            {(project.isbnCetak || project.isbnDigital) && (
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">ISBN Cetak</dt>
                  <dd className="font-medium">{project.isbnCetak || "Menunggu Perpusnas"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">e-ISBN Digital</dt>
                  <dd className="font-medium">{project.isbnDigital || "Menunggu Perpusnas"}</dd>
                </div>
              </dl>
            )}
            {prepubSlug && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-3.5 text-sm">
                <div>
                  <p className="font-medium text-foreground">
                    Halaman pra-terbit aktif untuk verifikasi Perpusnas RI
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Halaman <code className="text-foreground">/buku/{prepubSlug}</code> sudah publik
                    sebagai kelengkapan pengajuan ISBN (pembelian dikunci hingga buku resmi terbit).
                  </p>
                </div>
                <Button asChild size="sm" variant="outline" className="h-9 shrink-0">
                  <Link to="/buku/$slug" params={{ slug: prepubSlug }}>
                    <ExternalLink className="size-3.5" aria-hidden="true" /> Lihat pratinjau
                    pra-terbit
                  </Link>
                </Button>
              </div>
            )}
          </section>
        )}

        {/* State: Siap Terbit */}
        {project.status === "siap_terbit" && (
          <section className="mt-5 border border-info-soft bg-info-soft/40 p-5">
            <h2 className="font-semibold">Tahap Siap Terbit</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              ISBN cetak ({project.isbnCetak || "—"}) &amp; digital ({project.isbnDigital || "—"})
              telah tercatat. Admin sedang menyiapkan harga jual, rate royalti, listing toko, dan
              pengiriman eksemplar cetak paket Anda. Pastikan alamat pengiriman di{" "}
              <Link to="/penulis/profil" className="font-medium text-primary underline">
                Profil &amp; Rekening
              </Link>{" "}
              sudah benar.
            </p>
            {prepubSlug && (
              <Button asChild size="sm" variant="outline" className="mt-3 h-9 bg-background">
                <Link to="/buku/$slug" params={{ slug: prepubSlug }}>
                  <ExternalLink className="size-3.5" aria-hidden="true" /> Lihat pratinjau halaman
                  buku
                </Link>
              </Button>
            )}
          </section>
        )}

        {/* State: terbit */}
        {project.status === "terbit" && (
          <section className="mt-5 border border-border bg-background p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <BookUp className="size-5 text-success" aria-hidden="true" /> Buku telah terbit
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Buku live di katalog toko. Royalti berjalan otomatis dari harga jual setelah diskon:
              cetak {project.royaltyRate?.cetak ?? 10}% · digital{" "}
              {project.royaltyRate?.digital ?? 40}%.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {project.storeLink && (
                <Button asChild className="h-11">
                  <Link to={project.storeLink}>Lihat halaman buku</Link>
                </Button>
              )}
              <Button asChild variant="outline" className="h-11">
                <Link to="/penulis/royalti">
                  <Wallet aria-hidden="true" /> Lihat royalti
                </Link>
              </Button>
            </div>
          </section>
        )}

        {/* Invoice Tambahan Perubahan Scope (pasca-approval) */}
        {pendingScopeInvoices.map((inv) => (
          <section
            key={inv.code}
            className="mt-5 space-y-4 border border-warning/40 bg-warning/5 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-warning">
                Invoice Tambahan Perubahan Scope ({inv.code})
              </h2>
              <StatusBadge
                status={
                  inv.status === "menunggu_verifikasi"
                    ? "Menunggu Verifikasi"
                    : "Menunggu Pembayaran"
                }
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {inv.description} · Membuka ulang tahap{" "}
              <strong className="text-foreground">{projectStatusLabel[inv.targetStage]}</strong> ·
              Tagihan <strong className="text-foreground">{formatRupiah(inv.amount)}</strong>.
            </p>
            {inv.status === "menunggu_pembayaran" && (
              <UploadBukti
                amount={inv.amount}
                title={`Upload bukti transfer ${inv.code}`}
                reference={inv.code}
                onSubmitProof={(payload, file) =>
                      submitScopeInvoiceProof(project.id, inv.code, payload, file)
                    }
              />
            )}
          </section>
        ))}

        {/* 3. Panel tahap aktif menunggu approval */}
        {awaitingApproval && activeResult && (
          <section className="mt-5 border border-border bg-background p-5" aria-label="Tahap aktif">
            <h2 className="text-lg font-semibold">
              Tahap aktif: {stageLabel} — hasil untuk Anda tinjau
            </h2>
            <div className="mt-4 flex items-center gap-4 border border-border bg-surface p-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-md bg-info-soft">
                <FileText className="size-5 text-info-foreground" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{activeResult.name}</p>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {activeResult.fileName} · {activeResult.size} · diupload {activeResult.uploadedAt}
                </p>
              </div>
              <Button
                variant="outline"
                className="h-11 shrink-0"
                onClick={() =>
                  toast.success("Unduhan dimulai", { description: activeResult.fileName })
                }
              >
                <Download aria-hidden="true" /> Unduh
              </Button>
            </div>

            {/* Pilihan 1-2 alternatif cover (Approval 2 — doc 02 §3.5) */}
            {hasCoverOptions && activeResult.coverOptions && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold">Pilih alternatif desain sampul *</h3>
                <div
                  role="radiogroup"
                  aria-label="Alternatif desain sampul"
                  className="mt-2.5 grid gap-3 sm:grid-cols-2"
                >
                  {activeResult.coverOptions.map((opt) => {
                    const selected = chosenCoverId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setChosenCoverId(opt.id)}
                        className={cn(
                          "border p-4 text-left transition-colors",
                          selected
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/40",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{opt.label}</span>
                          <span className="text-xs text-muted-foreground">{opt.size}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{opt.fileName}</p>
                        {opt.note && <p className="mt-2 text-xs text-foreground">{opt.note}</p>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Checklist verifikasi akhir Proof Cetak (Approval 3 — doc 02 §3.6) */}
            {isProofStage && (
              <div className="mt-5 rounded-md border border-warning/40 bg-warning/5 p-4">
                <h3 className="text-sm font-semibold">
                  Checklist pemeriksaan akhir sebelum file produksi POD dikunci *
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {PROOF_CHECKLIST.map((label, idx) => (
                    <li key={label} className="flex items-start gap-2.5 text-sm">
                      <Checkbox
                        id={`proof-check-${idx}`}
                        checked={Boolean(proofChecks[idx])}
                        onCheckedChange={(checked) =>
                          setProofChecks((curr) =>
                            curr.map((v, i) => (i === idx ? checked === true : v)),
                          )
                        }
                      />
                      <label htmlFor={`proof-check-${idx}`} className="cursor-pointer leading-5">
                        {label}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-4 text-sm leading-6">
              <span className="font-semibold">Catatan admin:</span> {activeResult.adminNote}
            </p>

            <Separator className="my-5" />
            <div className="flex flex-col gap-3 sm:flex-row">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button className="h-12 flex-1" disabled={!canApproveNow}>
                    <Check aria-hidden="true" /> Setuju — Lanjut ke tahap berikutnya
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Setujui {stageLabel.toLowerCase()}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Setelah disetujui, perubahan pada{" "}
                      <span className="font-semibold text-foreground">
                        {project.status === "editing"
                          ? "naskah"
                          : project.status === "layout_cover"
                            ? "cover"
                            : "proof cetak (file produksi POD)"}
                      </span>{" "}
                      memerlukan biaya tambahan (invoice perubahan scope). Tahap berikutnya langsung
                      dikerjakan tim produksi.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Periksa lagi</AlertDialogCancel>
                    <AlertDialogAction onClick={() => void handleApprove()}>Ya, setuju</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <Dialog open={revisiOpen} onOpenChange={setRevisiOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="h-12 flex-1">
                    <PencilLine aria-hidden="true" /> Ajukan Revisi
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Ajukan revisi — {stageLabel}</DialogTitle>
                    <DialogDescription>
                      Jelaskan bagian yang ingin diubah. Revisi unlimited selama tahap masih aktif.
                    </DialogDescription>
                  </DialogHeader>
                  <Textarea
                    value={revisiText}
                    onChange={(event) => setRevisiText(event.target.value)}
                    placeholder="Contoh: dialog bab 3 masih terlalu kaku, mohon diperhalus…"
                    className="min-h-28"
                    aria-label="Komentar revisi"
                  />
                  <input
                    ref={fileInput}
                    type="file"
                    className="hidden"
                    onChange={(event) => {
                      const f = event.target.files?.[0];
                      if (f) setRevisiFile(f);
                    }}
                    aria-label="Lampirkan file penandaan"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      onClick={() => fileInput.current?.click()}
                    >
                      <FileText aria-hidden="true" /> Lampirkan file penandaan
                    </Button>
                    {revisiFile && (
                      <span className="truncate text-sm text-muted-foreground">
                        {revisiFile.name} (
                        {revisiFile.size >= 1024 * 1024
                          ? `${(revisiFile.size / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
                          : `${Math.max(1, Math.round(revisiFile.size / 1024))} KB`}
                        )
                      </span>
                    )}
                  </div>
                  <DialogFooter>
                    <Button variant="outline" className="h-11" onClick={() => setRevisiOpen(false)}>
                      Batal
                    </Button>
                    <Button
                      className="h-11"
                      disabled={!revisiText.trim()}
                      onClick={() => void handleSubmitRevisi()}
                    >
                      Kirim revisi
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Setelah setuju: hasil tahap terkunci — perubahan berikutnya memerlukan biaya tambahan.
            </p>
          </section>
        )}

        {/* 4. ThreadRevisi (terkunci otomatis bila tidak di tahap produksi) */}
        {(project.thread.length > 0 || inProduction) && (
          <div className="mt-5">
            <ThreadRevisi
              messages={project.thread}
              actorRole="penulis"
              locked={!inProduction}
              onSend={(text, file) => addThreadMessage(project.id, "penulis", text, file)}
              label={`Diskusi revisi${project.activeRound ? ` (Round ${project.activeRound})` : ""}`}
            />
          </div>
        )}

        {/* 5. Riwayat tahap */}
        {project.history.length > 0 && (
          <section
            aria-label="Riwayat tahap"
            className="mt-5 border border-border bg-background p-5"
          >
            <h2 className="font-semibold">Riwayat tahap</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tahap sebelumnya — read-only, file masih dapat diunduh.
            </p>
            <ul className="mt-4 space-y-3">
              {project.history.map((entry, idx) => (
                <li
                  key={`${entry.stage}-${entry.round}-${idx}`}
                  className="border border-border bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status="Selesai" />
                    <p className="font-medium">
                      {entry.stage} · {entry.round}
                    </p>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{entry.summary}</p>
                  {entry.resultFile && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 h-9"
                      onClick={() =>
                        toast.success("Unduhan dimulai", { description: entry.resultFile })
                      }
                    >
                      <Download aria-hidden="true" /> {entry.resultFile}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AuthorShell>
  );
}
