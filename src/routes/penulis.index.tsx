import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookUp, Check, PackageCheck, PenLine, Wallet } from "lucide-react";

import { AuthorShell } from "@/components/author-shell";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  authorExemplar,
  authorProjects,
  authorRoyalty,
  projectStatusLabel,
} from "@/lib/author-data";
import { formatRupiah } from "@/lib/publishing-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/penulis/")({
  head: () => ({
    meta: [
      { title: "Ruang Penulis — Ringkasan" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Ruang Penulis — Ringkasan" },
      {
        property: "og:description",
        content: "Pantau proyek penerbitan, royalti, dan eksemplar Anda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthorDashboardPage,
});

const onboardingSteps = [
  "Pilih paket & add-on",
  "Submit data buku & draft",
  "Setelah kurasi diterima — produksi dimulai",
];

const dashboardNotifications = [
  {
    title: "Rumah Angin menunggu persetujuan Anda",
    detail: "Hasil editing round 2 siap ditinjau — tim produksi menunggu keputusan Anda.",
    to: "/penulis/proyek/prj-2026-014",
    unread: true,
  },
  {
    title: "ISBN Kota di Balik Hujan tercatat",
    detail: "ISBN cetak & digital tercatat — buku terbit 30 Okt dengan rate royalti aktif.",
    to: "/penulis/proyek/prj-2026-006",
    unread: false,
  },
  {
    title: "Eksemplar cetak dalam perjalanan",
    detail: "5 eksemplar dikirim via JNE 8812003456 (2 Nov).",
    to: "/penulis",
    unread: false,
  },
];

function AuthorDashboardPage() {
  const myProjects = authorProjects.filter((project) => project.writer.name === "Nadia Pramesti");
  const activeProject = myProjects.find((project) => project.status !== "terbit");
  const activeStage = activeProject?.stages.find((stage) => stage.state === "aktif");
  const royaltyPercent = Math.min(
    100,
    Math.round((authorRoyalty.balance / authorRoyalty.minPayout) * 100),
  );

  return (
    <AuthorShell title="Ringkasan">
      <section aria-label="Kartu status utama" className="grid gap-4 md:grid-cols-3">
        <div className="border border-border bg-background p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Proyek aktif
          </p>
          {activeProject ? (
            <>
              <p className="mt-2 text-lg font-semibold">{activeProject.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {activeStage?.meta ?? activeStage?.label}
              </p>
              <div className="mt-3">
                <StatusBadge status={projectStatusLabel[activeProject.status]} />
              </div>
              <Button asChild className="mt-4 h-11 w-full">
                <Link to="/penulis/proyek/$id" params={{ id: activeProject.id }}>
                  {activeProject.status === "editing" ||
                  activeProject.status === "layout_cover" ||
                  activeProject.status === "proof_cetak"
                    ? "Tinjau naskah"
                    : "Lihat progres"}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted-foreground">Tidak ada proyek berjalan.</p>
              <Button asChild className="mt-4 h-11 w-full">
                <Link to="/penulis/pengajuan">Ajukan terbit</Link>
              </Button>
            </>
          )}
        </div>

        <div className="border border-border bg-background p-5">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Wallet className="size-3.5" aria-hidden="true" /> Saldo royalti
          </p>
          <p className="mt-2 text-3xl font-semibold">{formatRupiah(authorRoyalty.balance)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Payout diproses saat saldo ≥ {formatRupiah(authorRoyalty.minPayout)} · periode{" "}
            {authorRoyalty.period}
          </p>
          <Progress
            value={royaltyPercent}
            className="mt-4 h-2.5"
            aria-label={`Progress menuju minimum payout ${royaltyPercent} persen`}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {authorRoyalty.balance >= authorRoyalty.minPayout
              ? "Ambang terpenuhi — masuk payout bulan ini."
              : `${authorRoyalty.minPayout - authorRoyalty.balance} lagi menuju payout.`}
          </p>
        </div>

        <div className="border border-border bg-background p-5">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <PackageCheck className="size-3.5" aria-hidden="true" /> Eksemplar saya
          </p>
          <p className="mt-2 font-semibold">{authorExemplar.project}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {authorExemplar.copies} eksemplar · {authorExemplar.courier}
          </p>
          <div className="mt-3">
            <StatusBadge status={authorExemplar.status} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Resi {authorExemplar.resi} · dikirim {authorExemplar.shippedAt}
          </p>
        </div>
      </section>

      <section id="proyek-saya" aria-label="Daftar proyek" className="mt-10 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Proyek Saya</h2>
          <Button asChild className="h-11">
            <Link to="/penulis/pengajuan">
              <PenLine aria-hidden="true" /> Ajukan Terbit
            </Link>
          </Button>
        </div>
        <ul className="mt-5 space-y-4">
          {myProjects.map((project) => {
            const stage = project.stages.find((item) => item.state === "aktif");
            return (
              <li key={project.id} className="border border-border bg-background p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="font-semibold">{project.title}</p>
                  <span className="text-sm text-muted-foreground">
                    {project.code} · Paket {project.packageName}
                  </span>
                  <StatusBadge status={projectStatusLabel[project.status]} className="ml-auto" />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {stage?.meta ?? "Semua tahap selesai"}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button asChild variant="outline" size="sm" className="h-10">
                    <Link to="/penulis/proyek/$id" params={{ id: project.id }}>
                      {stage && stage.state !== "selesai" && project.status !== "terbit"
                        ? "Tinjau & setujui"
                        : "Lihat progres"}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                  {project.storeLink && (
                    <Button asChild variant="ghost" size="sm" className="h-10 text-primary">
                      <Link to={project.storeLink}>
                        <BookUp aria-hidden="true" /> Lihat di toko
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {myProjects.length === 0 && (
        <section aria-label="Panduan mulai" className="mt-10 border border-border bg-surface p-5">
          <h2 className="font-semibold">Baru di Ruang Naskah? Tiga langkah sampai terbit</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {onboardingSteps.map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-info-soft text-sm font-semibold text-info-foreground">
                  {index + 1}
                </span>
                <span className="text-sm leading-6 text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Check className="size-4 text-success" aria-hidden="true" />
            Revisi unlimited di setiap tahap selama tahap masih berjalan.
          </p>
        </section>
      )}

      <section
        id="notifikasi"
        aria-label="Notifikasi"
        className="mt-10 scroll-mt-24 border border-border bg-background"
      >
        <h2 className="border-b border-border px-5 py-3.5 font-semibold">Notifikasi</h2>
        <ul className="divide-y divide-border">
          {dashboardNotifications.map((item) => (
            <li key={item.title}>
              <Link
                to={item.to}
                className="flex items-start gap-3 px-5 py-4 transition-colors hover:bg-surface"
              >
                <span
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    item.unread ? "bg-warning" : "bg-muted-foreground/30",
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm", item.unread && "font-semibold")}>
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{item.detail}</span>
                </span>
                <ArrowRight
                  className="mt-1 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </AuthorShell>
  );
}
