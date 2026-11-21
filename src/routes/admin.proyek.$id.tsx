import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Send,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { useRef, useState } from "react";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { getAuthorProject, projectStatusLabel } from "@/lib/author-data";
import { formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/proyek/$id")({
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
  const project = getAuthorProject(id);
  const [checklist, setChecklist] = useState(() => project?.kurasiChecklist ?? []);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [resultFile, setResultFile] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [sentForApproval, setSentForApproval] = useState(Boolean(project?.activeResult));
  const fileInput = useRef<HTMLInputElement>(null);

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
  const inKurasi = project.status === "kurasi";
  const inVerification = project.status === "menunggu_verifikasi";

  return (
    <AdminShell title={project.title}>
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
      </section>

      <section aria-label="Timeline tahap" className="mt-5 border border-border bg-background p-5">
        <h2 className="mb-5 font-semibold">Progres tahap</h2>
        <TimelineTahap stages={project.stages} />
      </section>

      {/* Panel kurasi */}
      {inKurasi && (
        <section aria-label="Panel kurasi" className="mt-5 grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="border border-border bg-background p-5">
            <h2 className="text-lg font-semibold">Checklist kelayakan kurasi</h2>
            <ul className="mt-4 space-y-3">
              {(checklist.length ? checklist : (project.kurasiChecklist ?? [])).map(
                (item, index) => (
                  <li key={item.item} className="flex items-start gap-3">
                    <Checkbox
                      id={`kurasi-${index}`}
                      checked={item.done}
                      onCheckedChange={(checked) =>
                        setChecklist((current) =>
                          current.map((entry, i) =>
                            i === index ? { ...entry, done: checked === true } : entry,
                          ),
                        )
                      }
                    />
                    <Label htmlFor={`kurasi-${index}`} className="text-sm font-normal leading-6">
                      {item.item}
                    </Label>
                  </li>
                ),
              )}
            </ul>
            <Separator className="my-5" />
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                className="h-12 flex-1"
                onClick={() =>
                  toast.success("Kurasi diterima", {
                    description: "Proyek lanjut ke tahap Editing — penulis dinotifikasi.",
                  })
                }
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
              Kurasi adalah satu-satunya titik refund — setelah diterima, kompensasi penulis adalah
              revisi unlimited.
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
                  onClick={() => toast.success("Unduhan dimulai", { description: file.name })}
                >
                  <Download className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </aside>
        </section>
      )}

      {/* Panel menunggu verifikasi */}
      {inVerification && (
        <section className="mt-5 border border-warning/40 bg-warning/5 p-5">
          <h2 className="font-semibold text-warning">Menunggu verifikasi pembayaran</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Bukti transfer diupload {project.proofUploadedAt ?? "baru saja"} untuk{" "}
            {formatRupiah(project.invoice.amount)}. Produksi baru boleh dimulai setelah transfer
            terverifikasi — proses di modul Verifikasi Pembayaran.
          </p>
          <Button asChild className="mt-3 h-11">
            <Link to="/admin/verifikasi">Buka antrean verifikasi</Link>
          </Button>
        </section>
      )}

      {/* Panel produksi */}
      {inProduction && (
        <section
          aria-label="Panel tahap aktif"
          className="mt-5 border border-border bg-background p-5"
        >
          <h2 className="text-lg font-semibold">Panel tahap aktif — {stageLabel}</h2>
          {sentForApproval ? (
            <div className="mt-4 border border-success/40 bg-success/10 p-4">
              <p className="flex items-center gap-2 font-semibold text-success">
                <CheckCircle2 className="size-5" aria-hidden="true" /> Hasil dikirim untuk approval
                penulis
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Proyek menunggu penulis menyetujui atau mengajukan revisi. Anda tidak dapat
                melanjutkan tahap berikutnya sebelum penulis approve.
              </p>
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                Upload hasil tahap ini, tulis catatan untuk penulis, lalu minta approval.
              </p>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div>
                  <Label htmlFor="hasil-file">File hasil tahap</Label>
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className="mt-1.5 grid w-full place-items-center border-2 border-dashed border-border bg-surface px-4 py-6 text-center transition-colors hover:border-primary/50"
                  >
                    <UploadCloud className="size-6 text-muted-foreground" aria-hidden="true" />
                    {resultFile ? (
                      <span className="mt-2 inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm">
                        <FileText className="size-4 text-primary" aria-hidden="true" /> {resultFile}
                      </span>
                    ) : (
                      <span className="mt-2 text-sm text-muted-foreground">
                        Klik untuk upload (DOCX/PDF/JPG)
                      </span>
                    )}
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    className="hidden"
                    onChange={(event) => setResultFile(event.target.files?.[0]?.name ?? "")}
                    aria-label="Pilih file hasil tahap"
                  />
                </div>
                <div>
                  <Label htmlFor="catatan-penulis">Catatan ke penulis</Label>
                  <Textarea
                    id="catatan-penulis"
                    value={adminNote}
                    onChange={(event) => setAdminNote(event.target.value)}
                    placeholder="Ringkasan perubahan, bagian yang perlu dicek penulis…"
                    className="mt-1.5 min-h-32"
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  className="h-11"
                  disabled={!resultFile}
                  onClick={() => setResultFile("")}
                >
                  Hapus file
                </Button>
                <Button
                  className="h-12 px-6"
                  disabled={!resultFile || !adminNote.trim()}
                  onClick={() => {
                    setSentForApproval(true);
                    toast.success("Minta approval terkirim", {
                      description: `Penulis ${project.writer.name} dinotifikasi untuk meninjau hasil ${stageLabel}.`,
                    });
                  }}
                >
                  <Send aria-hidden="true" /> Minta Approval Penulis
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {/* Thread revisi */}
      {inProduction && (
        <div className="mt-5">
          <ThreadRevisi
            messages={project.thread}
            actorRole="admin"
            label={`Thread revisi${project.activeRound ? ` (${project.activeRound})` : ""}`}
          />
        </div>
      )}

      {/* Riwayat + file versi */}
      <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="border border-border bg-background p-5">
          <h2 className="font-semibold">Riwayat tahap</h2>
          {project.history.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Belum ada tahap yang selesai.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {project.history.map((entry) => (
                <li key={entry.round} className="border border-border bg-surface p-4">
                  <p className="font-medium">{entry.round}</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{entry.summary}</p>
                  {entry.resultFile && (
                    <Button
                      size="sm"
                      variant="outline"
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
              <dd className="text-right font-medium tabular-nums">{project.writer.nik}</dd>
            </div>
          </dl>
          <Separator className="my-4" />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            File proyek
          </h2>
          <ul className="mt-3 space-y-2">
            {project.files.map((file) => (
              <li key={file.name} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{file.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{file.size}</span>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            className="mt-4 h-10 w-full"
            onClick={() => toast.info("Sidetab lengkap — pratinjau")}
          >
            <ArrowRight aria-hidden="true" /> Semua versi file
          </Button>
        </aside>
      </section>

      {/* Modal tolak + refund */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak naskah + refund penuh</DialogTitle>
            <DialogDescription>
              Pengajuan ditutup dan seluruh pembayaran dikembalikan. Alasan wajib — dikirim ke
              penulis.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="kurasi-reject-reason">Alasan penolakan</Label>
              <Textarea
                id="kurasi-reject-reason"
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                placeholder="Contoh: naskah masih berupa kerangka, belum memenuhi kriteria penerbit."
                className="mt-1.5 min-h-24"
              />
            </div>
            <div>
              <Label htmlFor="refund-amount">Nominal refund</Label>
              <Input
                id="refund-amount"
                value={project.invoice.amount}
                readOnly
                aria-readonly="true"
                className="mt-1.5 h-11 bg-muted text-muted-foreground"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Tagihan terverifikasi: {formatRupiah(project.invoice.amount)} — kurasi memicu refund
                penuh, nominal tidak dapat diubah.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setRejectOpen(false)}>
              Batal
            </Button>
            <Button
              className="h-11 bg-danger text-white hover:bg-danger/90"
              disabled={!rejectReason.trim()}
              onClick={() => {
                setRejectOpen(false);
                toast.error("Naskah ditolak — refund diproses", {
                  description: `Refund ${formatRupiah(project.invoice.amount)} dibuat dengan bukti transfer. Penulis menerima alasan penolakan.`,
                });
              }}
            >
              Tolak & proses refund
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
