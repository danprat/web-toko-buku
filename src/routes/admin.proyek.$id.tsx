import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  BookUp,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  Library,
  Link2,
  Pencil,
  Send,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { ThreadRevisi } from "@/components/thread-revisi";
import { TimelineTahap } from "@/components/timeline-tahap";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { projectStatusLabel, type CoverOption } from "@/lib/author-data";
import { buildPublicBookUrl, checkPerpusnasReadiness } from "@/lib/domain/state-machine";
import { downloadBerkas } from "@/lib/download-berkas";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/proyek/$id")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  head: () => ({
    meta: [
      { title: "Detail Proyek — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Detail Proyek — Panel Admin" },
      {
        property: "og:description",
        content: "Produksi tahap aktif, kurasi, dan komunikasi penulis.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminProjectDetailPage,
});

function AdminProjectDetailPage() {
  const { id } = Route.useParams();
  const {
    state,
    toggleKurasiCheck,
    approveKurasi,
    rejectKurasiWithRefund,
    uploadStageResult,
    createScopeChangeInvoice,
    addThreadMessage,
    ensurePrepublishListing,
  } = useAppStore();

  const project = state.projects.find((p) => p.id.toLowerCase() === id.toLowerCase());

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [resultFile, setResultFile] = useState<File | null>(null);
  const [coverBFile, setCoverBFile] = useState<File | null>(null);
  const [coverANote, setCoverANote] = useState("Konsep tipografi minimalis");
  const [coverBNote, setCoverBNote] = useState("Konsep ilustrasi editorial");
  const [adminNote, setAdminNote] = useState("");
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scopeStage, setScopeStage] = useState<"editing" | "layout_cover" | "proof_cetak">(
    "editing",
  );
  const [scopeDesc, setScopeDesc] = useState("");
  const [scopeAmount, setScopeAmount] = useState("350000");

  const fileInput = useRef<HTMLInputElement>(null);
  const coverBInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRejectOpen(false);
    setRejectReason("");
    setResultFile(null);
    setCoverBFile(null);
    setAdminNote("");
    setScopeOpen(false);
  }, [id, project?.status]);

  if (!project) {
    return (
      <AdminShell title="Proyek tidak ditemukan">
        <div className="border border-dashed border-border bg-background px-6 py-12 text-center">
          <AlertTriangle className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-semibold">Kode proyek tidak terdaftar.</p>
          <Button asChild className="mt-4 h-11">
            <Link to="/admin/proyek">Kembali ke daftar proyek</Link>
          </Button>
        </div>
      </AdminShell>
    );
  }

  const stageLabel = projectStatusLabel[project.status];
  const inProduction = ["editing", "layout_cover", "proof_cetak"].includes(project.status);
  const waitingAuthor = inProduction && project.stageStatus === "menunggu_approval";
  const inKurasi = project.status === "kurasi";
  const inVerification = project.status === "menunggu_verifikasi";
  const checklist = project.kurasiChecklist ?? [];
  const allKurasiDone = checklist.length > 0 && checklist.every((item) => item.done);
  const authorProfile = state.authorProfiles.find((a) =>
    a.userId && project.writer.userId
      ? a.userId === project.writer.userId
      : a.name === project.writer.name,
  );
  const isbnRecord = state.isbnRecords.find((r) => r.projectCode === project.code);
  const linkedBook = state.books.find(
    (b) =>
      b.proyekId === project.id ||
      (project.slug && b.slug === project.slug) ||
      (isbnRecord?.productSlug && b.slug === isbnRecord.productSlug),
  );
  const perpusnasReadiness = checkPerpusnasReadiness(linkedBook, state.settings.brandName);
  const exemplarOrder = state.orders.find(
    (o) => o.jenis === "eksemplar_penulis" && o.proyekId === project.id,
  );
  const canIssueScopeInvoice = ["layout_cover", "proof_cetak", "isbn", "siap_terbit"].includes(
    project.status,
  );

  const copyPerpusnasUrl = async (slug: string) => {
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://ruangnaskah.id";
    const fullUrl = buildPublicBookUrl(slug, origin);
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success("Link produk Perpusnas tersalin", { description: fullUrl });
    } catch {
      toast.info("Salin URL produk berikut", { description: fullUrl });
    }
  };

  const ukuranLabel = (file: File) =>
    file.size >= 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;

  const handleUploadStage = async () => {
    if (!resultFile || !adminNote.trim()) return;
    const coverOptions: CoverOption[] | undefined =
      project.status === "layout_cover"
        ? [
            {
              id: "cover-a",
              label: "Alternatif A",
              fileName: resultFile.name,
              size: ukuranLabel(resultFile),
              note: coverANote.trim() || undefined,
            },
            ...(coverBFile
              ? [
                  {
                    id: "cover-b",
                    label: "Alternatif B",
                    fileName: coverBFile.name,
                    size: ukuranLabel(coverBFile),
                    note: coverBNote.trim() || undefined,
                  },
                ]
              : []),
          ]
        : undefined;

    const result = await uploadStageResult(project.id, {
      file: resultFile,
      coverBFile: coverBFile ?? undefined,
      adminNote: adminNote.trim(),
      coverOptions,
    });
    if (!result.ok) {
      toast.error("Gagal mengunggah hasil tahap", { description: result.message });
      return;
    }
    setResultFile(null);
    setCoverBFile(null);
    setAdminNote("");
    toast.success("Hasil dikirim untuk approval penulis", {
      description: `Penulis ${project.writer.name} menerima notifikasi untuk meninjau ${stageLabel}.`,
    });
  };

  return (
    <AdminShell title={project.title}>
      <div key={project.id}>
        <Link
          to="/admin/proyek"
          className="-mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Daftar proyek
        </Link>

        <section className="mt-4 border border-border bg-background p-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-semibold">{project.code}</span>
            <span className="text-sm text-muted-foreground">
              {project.writer.name} · Paket {project.packageName}
              {project.addOns.length ? ` + ${project.addOns.join(", ")}` : ""}
            </span>
            <span className="ml-auto text-sm tabular-nums text-muted-foreground">
              Nilai:{" "}
              <span className="font-semibold text-foreground">
                {formatRupiah(project.invoice.amount)}
              </span>
            </span>
            <StatusBadge status={stageLabel} />
          </div>
          {project.estimation && (
            <p className="mt-3 text-sm text-muted-foreground">{project.estimation}</p>
          )}
          {canIssueScopeInvoice && (
            <div className="mt-4 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => setScopeOpen(true)}
              >
                <FilePlus2 className="size-4" aria-hidden="true" /> Terbitkan Invoice Perubahan
                Scope (Revisi Tahap Terkunci)
              </Button>
            </div>
          )}
        </section>

        <section
          aria-label="Timeline tahap"
          className="mt-5 border border-border bg-background p-5"
        >
          <h2 className="mb-5 font-semibold">Progres tahap</h2>
          <TimelineTahap stages={project.stages} />
        </section>

        {/* Panel draft */}
        {project.status === "draft" && (
          <section className="mt-5 border border-border bg-background p-5">
            <h2 className="font-semibold">Menunggu pembayaran penulis</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Invoice {project.invoice.code} ({formatRupiah(project.invoice.amount)}) aktif hingga{" "}
              {project.invoice.dueAt}. Produksi tidak boleh dimulai sebelum bukti transfer
              diverifikasi.
            </p>
          </section>
        )}

        {/* Panel menunggu verifikasi */}
        {inVerification && (
          <section className="mt-5 border border-warning/40 bg-warning/5 p-5">
            <h2 className="font-semibold text-warning">Menunggu verifikasi pembayaran</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Bukti transfer diupload {project.proofUploadedAt ?? "baru saja"} untuk{" "}
              {formatRupiah(project.invoice.amount)}. Verifikasi dilakukan di modul Verifikasi
              Pembayaran.
            </p>
            <Button asChild className="mt-3 h-11">
              <Link to="/admin/verifikasi">Buka antrean verifikasi</Link>
            </Button>
          </section>
        )}

        {/* Panel kurasi */}
        {inKurasi && (
          <section aria-label="Panel kurasi" className="mt-5 grid gap-5 lg:grid-cols-[1fr_300px]">
            <div className="border border-border bg-background p-5">
              <h2 className="text-lg font-semibold">Checklist kelayakan kurasi</h2>
              <ul className="mt-4 space-y-3">
                {checklist.map((item, index) => (
                  <li key={item.item} className="flex items-start gap-3">
                    <Checkbox
                      id={`kurasi-${index}`}
                      checked={item.done}
                      onCheckedChange={async (checked) => {
                        const res = await toggleKurasiCheck(project.id, index, checked === true);
                        if (!res.ok) toast.error(res.message);
                      }}
                    />
                    <Label htmlFor={`kurasi-${index}`} className="text-sm font-normal leading-6">
                      {item.item}
                    </Label>
                  </li>
                ))}
              </ul>
              <Separator className="my-5" />
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  className="h-12 flex-1"
                  disabled={!allKurasiDone}
                  onClick={async () => {
                    const res = await approveKurasi(project.id);
                    if (!res.ok) {
                      toast.error(res.message);
                      return;
                    }
                    toast.success("Kurasi diterima", {
                      description:
                        "Proyek otomatis masuk tahap Editing dan penulis mendapat notifikasi.",
                    });
                  }}
                >
                  <CheckCircle2 aria-hidden="true" /> Terima — mulai editing
                </Button>
                <Button
                  variant="outline"
                  className="h-12 flex-1 border-danger/40 text-danger hover:bg-danger/10"
                  onClick={() => setRejectOpen(true)}
                >
                  <XCircle aria-hidden="true" /> Tolak + Refund penuh
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {!allKurasiDone
                  ? "Selesaikan keempat poin checklist kelayakan untuk mengaktifkan tombol Terima."
                  : "Kurasi adalah satu-satunya titik refund — setelah diterima, kompensasi penulis adalah revisi unlimited."}
              </p>
            </div>

            <aside className="border border-border bg-background p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Draft penulis
              </h2>
              {project.files.map((file) => (
                <div
                  key={file.name}
                  className="mt-3 flex items-center gap-3 border border-border bg-surface p-3"
                >
                  <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {file.version} · {file.size}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-9 shrink-0"
                    aria-label={`Unduh ${file.name}`}
                    onClick={() => void downloadBerkas(file.key, file.name)}
                  >
                    <Download className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </aside>
          </section>
        )}

        {/* Panel produksi (editing / layout_cover / proof_cetak) */}
        {inProduction && (
          <section
            aria-label="Panel tahap aktif"
            className="mt-5 border border-border bg-background p-5"
          >
            <h2 className="text-lg font-semibold">
              Panel tahap aktif — {stageLabel} (Round {project.activeRound ?? 1})
            </h2>
            {waitingAuthor ? (
              <div className="mt-4 border border-success/40 bg-success/10 p-4">
                <p className="flex items-center gap-2 font-semibold text-success">
                  <CheckCircle2 className="size-5" aria-hidden="true" /> Hasil dikirim untuk
                  approval penulis
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Proyek menunggu {project.writer.name} menyetujui atau mengajukan revisi. Anda
                  tidak dapat melompati tahap sebelum penulis approve.
                </p>
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  {project.status === "layout_cover"
                    ? "Upload 1–2 alternatif desain sampul (layout interior internal + cover) beserta catatan, lalu minta Approval 2 penulis."
                    : project.status === "proof_cetak"
                      ? "Upload PDF proof cetak final persis seperti file produksi POD, lalu minta Approval 3 penulis."
                      : "Upload hasil editing naskah, tulis catatan perubahan untuk penulis, lalu minta Approval 1."}
                </p>
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="space-y-3">
                    <div>
                      <Label>
                        {project.status === "layout_cover"
                          ? "File Alternatif Cover A *"
                          : "File hasil tahap *"}
                      </Label>
                      <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        className="mt-1.5 grid w-full place-items-center border-2 border-dashed border-border bg-surface px-4 py-5 text-center transition-colors hover:border-primary/50"
                      >
                        <UploadCloud className="size-6 text-muted-foreground" aria-hidden="true" />
                        {resultFile ? (
                          <span className="mt-2 inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm">
                            <FileText className="size-4 text-primary" aria-hidden="true" />{" "}
                            {resultFile.name} · {ukuranLabel(resultFile)}
                          </span>
                        ) : (
                          <span className="mt-2 text-sm text-muted-foreground">
                            Klik untuk upload (DOCX/PDF/PNG/JPG)
                          </span>
                        )}
                      </button>
                      <input
                        ref={fileInput}
                        type="file"
                        className="hidden"
                        onChange={(event) => {
                          const f = event.target.files?.[0];
                          if (f) setResultFile(f);
                        }}
                      />
                    </div>

                    {project.status === "layout_cover" && (
                      <>
                        <Input
                          value={coverANote}
                          onChange={(e) => setCoverANote(e.target.value)}
                          placeholder="Catatan singkat Alternatif A"
                          className="h-10"
                        />
                        <div>
                          <Label>File Alternatif Cover B (opsional)</Label>
                          <button
                            type="button"
                            onClick={() => coverBInput.current?.click()}
                            className="mt-1.5 grid w-full place-items-center border-2 border-dashed border-border bg-surface px-4 py-4 text-center transition-colors hover:border-primary/50"
                          >
                            {coverBFile ? (
                              <span className="inline-flex items-center gap-2 text-sm">
                                <FileText className="size-4 text-primary" aria-hidden="true" />{" "}
                                {coverBFile.name} · {ukuranLabel(coverBFile)}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                + Upload alternatif desain sampul ke-2
                              </span>
                            )}
                          </button>
                          <input
                            ref={coverBInput}
                            type="file"
                            className="hidden"
                            onChange={(event) => {
                              const f = event.target.files?.[0];
                              if (f) setCoverBFile(f);
                            }}
                          />
                          {coverBFile && (
                            <Input
                              value={coverBNote}
                              onChange={(e) => setCoverBNote(e.target.value)}
                              placeholder="Catatan singkat Alternatif B"
                              className="mt-2 h-10"
                            />
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="catatan-penulis">Catatan ke penulis *</Label>
                    <Textarea
                      id="catatan-penulis"
                      value={adminNote}
                      onChange={(event) => setAdminNote(event.target.value)}
                      placeholder="Ringkasan perubahan, bagian yang perlu dicek penulis…"
                      className="mt-1.5 min-h-36"
                    />
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-end">
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={!resultFile}
                    onClick={() => {
                      setResultFile(null);
                      setCoverBFile(null);
                    }}
                  >
                    Hapus file
                  </Button>
                  <Button
                    className="h-12 px-6"
                    disabled={!resultFile || !adminNote.trim()}
                    onClick={() => void handleUploadStage()}
                  >
                    <Send aria-hidden="true" /> Minta Approval Penulis
                  </Button>
                </div>
              </>
            )}
          </section>
        )}

        {/* Panel ISBN */}
        {project.status === "isbn" && (
          <section className="mt-5 border border-info-soft bg-info-soft/40 p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <Library className="size-4 text-primary" aria-hidden="true" /> Tahap ISBN &amp; Legal
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              File siap-cetak terkunci ({project.printReadyFile ?? "tersedia"}). Status e-ISBN:{" "}
              <StatusBadge status={isbnRecord?.status ?? "Belum diajukan"} className="ml-1" />.
              Kelola pengajuan dan catat nomor ISBN cetak/digital untuk memajukan proyek ke Siap
              Terbit.
            </p>

            <div className="mt-4 border border-border bg-background p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">Link Produk Pra-Terbit (Syarat Perpusnas RI)</p>
                {linkedBook && perpusnasReadiness.ok ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" /> Siap Perpusnas
                  </span>
                ) : linkedBook ? (
                  <span className="text-xs font-medium text-warning">
                    Kurang: {perpusnasReadiness.missing.join(", ")}
                  </span>
                ) : null}
              </div>

              {linkedBook ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <code className="rounded bg-surface px-2.5 py-1 text-xs font-medium text-foreground">
                    /buku/{linkedBook.slug}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9"
                    onClick={() => copyPerpusnasUrl(linkedBook.slug)}
                  >
                    <Copy className="size-3.5" aria-hidden="true" /> Salin Link Perpusnas
                  </Button>
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <Link to="/buku/$slug" params={{ slug: linkedBook.slug }}>
                      <ExternalLink className="size-3.5" aria-hidden="true" /> Buka Halaman
                      Pra-Terbit
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost" className="h-9">
                    <Link to="/admin/toko/buku/$bukuId" params={{ bukuId: linkedBook.slug }}>
                      <Pencil className="size-3.5" aria-hidden="true" /> Edit Metadata
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <p className="text-xs text-muted-foreground">
                    Belum ada halaman pra-terbit untuk dilampirkan ke portal isbn.perpusnas.go.id.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9"
                    onClick={() => {
                      void ensurePrepublishListing(project.id).then((res) => {
                        if (res.ok) toast.success(res.message);
                        else toast.error(res.message);
                      });
                    }}
                  >
                    <Link2 className="size-3.5" aria-hidden="true" /> Buat Link Pra-Terbit
                  </Button>
                </div>
              )}
            </div>

            <Button asChild className="mt-4 h-11">
              <Link to="/admin/isbn">Kelola di modul ISBN</Link>
            </Button>
          </section>
        )}

        {/* Panel Siap Terbit -> Hand-off ke form Toko dengan prefill proyekId */}
        {project.status === "siap_terbit" && (
          <section className="mt-5 border border-primary/40 bg-primary/5 p-5">
            <h2 className="flex items-center gap-2 font-semibold text-primary">
              <BookUp className="size-5" aria-hidden="true" /> Proyek Siap Terbit!
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              ISBN cetak ({project.isbnCetak || "—"}) &amp; digital ({project.isbnDigital || "—"})
              telah tercatat. Lanjutkan ke form listing toko untuk menyetel harga jual, rate
              royalti, menerbitkan buku ke katalog, dan membuat pesanan eksemplar penulis otomatis.
            </p>
            <Button asChild className="mt-4 h-11">
              <Link
                to="/admin/toko/buku/$bukuId"
                params={{ bukuId: linkedBook?.slug ?? "baru" }}
                search={{ proyekId: project.id }}
              >
                Siapkan Listing &amp; Terbitkan Buku
              </Link>
            </Button>
          </section>
        )}

        {/* Panel Terbit */}
        {project.status === "terbit" && (
          <section className="mt-5 border border-success/40 bg-success/10 p-5">
            <h2 className="font-semibold text-success">Buku resmi terbit &amp; live di toko</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Rate royalti: cetak {project.royaltyRate?.cetak ?? 10}% · digital{" "}
              {project.royaltyRate?.digital ?? 40}%.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {project.storeLink && (
                <Button asChild variant="outline" size="sm" className="h-10 bg-background">
                  <Link to={project.storeLink}>Lihat di toko</Link>
                </Button>
              )}
              {exemplarOrder && (
                <Button asChild variant="outline" size="sm" className="h-10 bg-background">
                  <Link to="/admin/pesanan/$kode" params={{ kode: exemplarOrder.code }}>
                    Kelola eksemplar penulis ({exemplarOrder.code})
                  </Link>
                </Button>
              )}
            </div>
          </section>
        )}

        {/* Panel Ditolak Refund */}
        {project.status === "ditolak_refund" && (
          <section className="mt-5 border border-danger/40 bg-danger/5 p-5">
            <h2 className="font-semibold text-danger">Proyek ditolak di kurasi — Refund penuh</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Alasan: {project.rejection?.reason ?? "—"} · Status refund:{" "}
              <StatusBadge status={project.rejection?.refundStatus ?? "Diproses"} />
            </p>
            <Button asChild variant="outline" size="sm" className="mt-3 h-10 bg-background">
              <Link to="/admin/keuangan">Selesaikan bukti refund di Keuangan</Link>
            </Button>
          </section>
        )}

        {/* Thread revisi */}
        {(inProduction || project.thread.length > 0) && (
          <div className="mt-5">
            <ThreadRevisi
              messages={project.thread}
              actorRole="admin"
              locked={!inProduction}
              onSend={(text, file) => addThreadMessage(project.id, "admin", text, file)}
              label={`Thread revisi${project.activeRound ? ` (Round ${project.activeRound})` : ""}`}
            />
          </div>
        )}

        {/* Riwayat + data kontrak & file versi */}
        <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="border border-border bg-background p-5">
            <h2 className="font-semibold">Riwayat tahap</h2>
            {project.history.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Belum ada tahap yang selesai.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {project.history.map((entry, idx) => (
                  <li
                    key={`${entry.stage}-${entry.round}-${idx}`}
                    className="border border-border bg-surface p-4"
                  >
                    <p className="font-medium">
                      {entry.stage} · {entry.round}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{entry.summary}</p>
                    {entry.resultFile && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3 h-9"
                        onClick={() => void downloadBerkas(entry.resultFileKey, entry.resultFile)}
                      >
                        <Download aria-hidden="true" /> {entry.resultFile}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className="border border-border bg-background p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Data penulis (kontrak)
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Nama</dt>
                <dd className="text-right font-medium">{project.writer.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="text-right font-medium">{project.writer.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Telepon</dt>
                <dd className="text-right font-medium">{project.writer.phone}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">NIK</dt>
                <dd className="text-right font-medium tabular-nums">
                  {authorProfile?.nik || project.writer.nik || "Belum diisi"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Rekening</dt>
                <dd className="text-right font-medium">
                  {authorProfile?.bankNumber
                    ? `${authorProfile.bankName} ${authorProfile.bankNumber}`
                    : "Belum lengkap"}
                </dd>
              </div>
            </dl>
            <Separator className="my-4" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              File proyek ({project.files.length})
            </h2>
            <ul className="mt-3 space-y-2">
              {project.files.map((file, idx) => (
                <li
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <button
                    type="button"
                    onClick={() => void downloadBerkas(file.key, file.name)}
                    className="truncate text-left hover:text-primary hover:underline"
                  >
                    {file.name}
                  </button>
                  <span className="shrink-0 text-xs text-muted-foreground">{file.size}</span>
                </li>
              ))}
            </ul>
          </aside>
        </section>

        {/* Modal tolak + refund kurasi */}
        <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Tolak naskah + refund penuh</DialogTitle>
              <DialogDescription>
                Proyek ditutup (`ditolak_refund`) dan record refund penuh otomatis masuk antrean
                Keuangan untuk ditransfer beserta bukti.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-md bg-surface p-3 text-xs text-muted-foreground">
                Rekening tujuan refund:{" "}
                <strong className="text-foreground">
                  {authorProfile?.bankNumber
                    ? `${authorProfile.bankName} ${authorProfile.bankNumber} a.n. ${authorProfile.bankHolder}`
                    : "Belum dilengkapi penulis — konfirmasi manual di tab Refund"}
                </strong>
              </div>
              <div>
                <Label htmlFor="kurasi-reject-reason">Alasan penolakan *</Label>
                <Textarea
                  id="kurasi-reject-reason"
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  placeholder="Contoh: naskah masih berupa kerangka, belum memenuhi kriteria penerbit."
                  className="mt-1.5 min-h-24"
                />
              </div>
              <div>
                <Label htmlFor="refund-amount">Nominal refund (100% paket + add-on)</Label>
                <Input
                  id="refund-amount"
                  value={formatRupiah(project.invoice.amount)}
                  readOnly
                  aria-readonly="true"
                  className="mt-1.5 h-11 bg-muted text-muted-foreground"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" className="h-11" onClick={() => setRejectOpen(false)}>
                Batal
              </Button>
              <Button
                className="h-11 bg-danger text-white hover:bg-danger/90"
                disabled={!rejectReason.trim()}
                onClick={async () => {
                  const res = await rejectKurasiWithRefund(project.id, rejectReason.trim());
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setRejectOpen(false);
                  toast.error("Naskah ditolak — record refund masuk Keuangan", {
                    description: `Selesaikan transfer & upload bukti refund ${formatRupiah(project.invoice.amount)} di tab Refund.`,
                  });
                }}
              >
                Tolak &amp; buat refund
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal invoice perubahan scope (pasca-approval) */}
        <Dialog open={scopeOpen} onOpenChange={setScopeOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Invoice Perubahan Scope</DialogTitle>
              <DialogDescription>
                Untuk perubahan pada tahap yang sudah disetujui penulis. Tahap akan dibuka kembali
                otomatis setelah transfer diverifikasi.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="scope-stage">Tahap yang dibuka kembali</Label>
                <Select
                  value={scopeStage}
                  onValueChange={(v) => setScopeStage(v as typeof scopeStage)}
                >
                  <SelectTrigger id="scope-stage" className="mt-1.5 h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="editing">Editing</SelectItem>
                    <SelectItem value="layout_cover">Layout &amp; Cover</SelectItem>
                    <SelectItem value="proof_cetak">Proof Cetak</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="scope-desc">Deskripsi pekerjaan tambahan *</Label>
                <Textarea
                  id="scope-desc"
                  value={scopeDesc}
                  onChange={(e) => setScopeDesc(e.target.value)}
                  placeholder="Contoh: revisi isi bab 4–6 pasca approval editing"
                  className="mt-1.5 min-h-20"
                />
              </div>
              <div>
                <Label htmlFor="scope-amount">Nominal tagihan (Rp) *</Label>
                <Input
                  id="scope-amount"
                  value={scopeAmount}
                  onChange={(e) => setScopeAmount(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" className="h-11" onClick={() => setScopeOpen(false)}>
                Batal
              </Button>
              <Button
                className="h-11"
                disabled={!scopeDesc.trim() || Number(scopeAmount) <= 0}
                onClick={async () => {
                  const res = await createScopeChangeInvoice(project.id, {
                    targetStage: scopeStage,
                    description: scopeDesc.trim(),
                    amount: Number(scopeAmount),
                  });
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setScopeOpen(false);
                  setScopeDesc("");
                  toast.success("Invoice perubahan scope diterbitkan ke penulis.");
                }}
              >
                Terbitkan Invoice
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminShell>
  );
}
