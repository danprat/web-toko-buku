import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  BookUp,
  Check,
  CircleHelp,
  Download,
  FileText,
  PencilLine,
  Wallet,
} from "lucide-react";
import { useRef, useState } from "react";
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
import { getAuthorProject, projectStatusLabel } from "@/lib/author-data";
import { bankAccounts, formatDate, formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/penulis/proyek/$id")({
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

function ProjectDetailPage() {
  const { id } = Route.useParams();
  const project = getAuthorProject(id);
  const [approved, setApproved] = useState(false);
  const [revisiOpen, setRevisiOpen] = useState(false);
  const [revisiText, setRevisiText] = useState("");
  const [revisiFile, setRevisiFile] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  if (!project || project.writer.name !== "Nadia Pramesti") {
    return (
      <AuthorShell title="Proyek tidak ditemukan">
        <div className="border border-dashed border-border bg-surface px-6 py-12 text-center">
          <AlertTriangle className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-semibold">Proyek tidak ditemukan atau bukan milik Anda.</p>
          <Button asChild className="mt-4 h-11">
            <Link to="/penulis">Kembali ke ringkasan</Link>
          </Button>
        </div>
      </AuthorShell>
    );
  }

  const stageLabel = projectStatusLabel[project.status];
  const awaitingApproval = ["editing", "layout_cover", "proof_cetak"].includes(project.status);
  const activeResult = project.activeResult;

  const submitApproval = () => {
    setApproved(true);
    toast.success("Persetujuan terkirim", {
      description: "Tahap terkunci. Tahap berikutnya langsung dikerjakan tim produksi.",
    });
  };

  const submitRevisi = () => {
    setRevisiOpen(false);
    toast.success("Pengajuan revisi terkirim", {
      description: "Round revisi tidak dibatasi selama tahap masih aktif.",
    });
    setRevisiText("");
    setRevisiFile("");
  };

  return (
    <AuthorShell title={project.title}>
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
            status={
              awaitingApproval && !approved
                ? `${stageLabel} — menunggu persetujuan Anda`
                : stageLabel
            }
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

      {/* State: draft — invoice aktif menunggu transfer */}
      {project.status === "draft" && (
        <section className="mt-5 space-y-5">
          <div className="border border-border bg-background p-5">
            <h2 className="font-semibold">Instruksi pembayaran</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Transfer{" "}
              <span className="font-semibold text-foreground">
                {formatRupiah(project.invoice.amount)}
              </span>{" "}
              ke salah satu rekening berikut sebelum{" "}
              <span className="font-semibold text-foreground">
                {formatDate(project.invoice.dueAt)}
              </span>
              . Produksi dimulai setelah verifikasi. Lewat batas waktu, pengajuan dibatalkan
              otomatis.
            </p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {bankAccounts.map((account) => (
                <li key={account.number} className="border border-border bg-surface p-3.5">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    {account.bank}
                  </p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">{account.number}</p>
                  <p className="text-xs text-muted-foreground">a.n. {account.holder}</p>
                </li>
              ))}
            </ul>
          </div>
          <UploadBukti amount={project.invoice.amount} reference={project.invoice.code} />
        </section>
      )}

      {/* State: menunggu verifikasi — bukti sudah diupload */}
      {project.status === "menunggu_verifikasi" && (
        <section className="mt-5 border border-warning/40 bg-warning/5 p-5">
          <h2 className="font-semibold text-warning">Bukti transfer diterima</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Bukti diupload {project.proofUploadedAt ?? "baru saja"} — admin memverifikasi maksimal
            24 jam. Jika ditolak, Anda diminta upload ulang dengan catatan alasan; tagihan batal
            bila batas waktu lewat.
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
            Invoice {project.invoice.code} lewat batas waktu atau dibatalkan sebelum verifikasi.
            Ajukan terbit kembali untuk memulai alur baru.
          </p>
          <Button asChild className="mt-3 h-11">
            <Link to="/penulis/pengajuan">Ajukan terbit lagi</Link>
          </Button>
        </section>
      )}

      {/* State: ditolak kurasi */}
      {project.status === "ditolak_refund" && (
        <section className="mt-5 border border-danger/40 bg-danger/5 p-5" role="alert">
          <h2 className="flex items-center gap-2 font-semibold text-danger">
            <AlertTriangle className="size-5" aria-hidden="true" /> Naskah tidak lolos kurasi
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Alasan: naskah masih berbentuk kerangka dan belum layak disunting.{" "}
            <span className="font-medium text-foreground">Refund penuh</span> diproses ke rekening
            Anda — status: <StatusBadge status="Bukti terkirim" />.
          </p>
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
            cetak {project.royaltyRate?.cetak}% · digital {project.royaltyRate?.digital}%.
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

      {/* 3. Panel tahap aktif */}
      {awaitingApproval && activeResult && !approved && (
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
          <p className="mt-4 text-sm leading-6">
            <span className="font-semibold">Catatan admin:</span> {activeResult.adminNote}
          </p>

          <Separator className="my-5" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button className="h-12 flex-1">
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
                          : "proof"}
                    </span>{" "}
                    memerlukan biaya tambahan. Tahap berikutnya langsung dikerjakan tim produksi.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Periksa lagi</AlertDialogCancel>
                  <AlertDialogAction onClick={submitApproval}>Ya, setuju</AlertDialogAction>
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
                  onChange={(event) => setRevisiFile(event.target.files?.[0]?.name ?? "")}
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
                    <span className="truncate text-sm text-muted-foreground">{revisiFile}</span>
                  )}
                </div>
                <DialogFooter>
                  <Button variant="outline" className="h-11" onClick={() => setRevisiOpen(false)}>
                    Batal
                  </Button>
                  <Button className="h-11" disabled={!revisiText.trim()} onClick={submitRevisi}>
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

      {awaitingApproval && approved && (
        <section className="mt-5 border border-success/40 bg-success/10 p-5">
          <h2 className="flex items-center gap-2 font-semibold text-success">
            <Check className="size-5" aria-hidden="true" /> {stageLabel} disetujui
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tahap terkunci. Tim produksi mulai bekerja pada tahap berikutnya — pantau notifikasi di
            halaman ini.
          </p>
        </section>
      )}

      {project.status === "kurasi" && (
        <section className="mt-5 border border-border bg-background p-5">
          <h2 className="font-semibold">Kurasi naskah sedang berjalan</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Tim admin menilai kelayakan naskah: kelengkapan, orisinalitas, dan kesesuaian kriteria
            penerbit. Hasil kurasi maksimal 3 hari kerja. Jika ditolak, pembayaran direfund penuh.
          </p>
        </section>
      )}

      {/* 4. ThreadRevisi */}
      {(project.thread.length > 0 || awaitingApproval) && (
        <div className="mt-5">
          <ThreadRevisi
            messages={project.thread}
            actorRole="penulis"
            label={`Diskusi revisi${project.activeRound ? ` (${project.activeRound})` : ""}`}
          />
        </div>
      )}

      {/* 5. Riwayat tahap */}
      {project.history.length > 0 && (
        <section aria-label="Riwayat tahap" className="mt-5 border border-border bg-background p-5">
          <h2 className="font-semibold">Riwayat tahap</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tahap sebelumnya — read-only, file masih dapat diunduh.
          </p>
          <ul className="mt-4 space-y-3">
            {project.history.map((entry) => (
              <li key={entry.round} className="border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge status="Selesai" />
                  <p className="font-medium">{entry.round}</p>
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
    </AuthorShell>
  );
}
