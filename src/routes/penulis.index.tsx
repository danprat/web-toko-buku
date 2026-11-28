import { requireLogin } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookUp,
  Check,
  ExternalLink,
  PackageCheck,
  PenLine,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { AuthorShell } from "@/components/author-shell";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { orderStatusLabel } from "@/lib/admin-data";
import { projectStatusLabel, type AuthorProject } from "@/lib/author-data";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/penulis/")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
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

function projectCtaLabel(project: AuthorProject): string {
  if (project.status === "draft") {
    return project.invoice.lastRejectReason ? "Upload ulang bukti" : "Bayar & upload bukti";
  }
  if (
    ["editing", "layout_cover", "proof_cetak"].includes(project.status) &&
    project.stageStatus === "menunggu_approval" &&
    project.activeResult
  ) {
    return "Tinjau & setujui";
  }
  return "Lihat progres";
}

function AuthorDashboardPage() {
  const { state, markNotificationRead, confirmOrderReceived } = useAppStore();

  // Bundle penulis dari server sudah terfilter per sesi.
  const myProjects = state.projects;
  const activeProject =
    myProjects.find(
      (p) =>
        ["editing", "layout_cover", "proof_cetak"].includes(p.status) &&
        p.stageStatus === "menunggu_approval",
    ) ??
    myProjects.find(
      (project) => !["terbit", "dibatalkan", "ditolak_refund"].includes(project.status),
    );

  const activeStage = activeProject?.stages.find((stage) => stage.state === "aktif");

  const myLedger = state.royaltyLedger;
  const totalLedgerBalance = myLedger.reduce((sum, e) => sum + e.amount, 0);
  const inProcessingPayout = state.payouts
    .filter((p) => p.status === "Menunggu transfer")
    .reduce((sum, p) => sum + p.balance, 0);
  const availableBalance = totalLedgerBalance - inProcessingPayout;
  const minPayout = state.settings.minPayout;
  const royaltyPercent =
    minPayout <= 0
      ? availableBalance > 0
        ? 100
        : 0
      : Math.max(0, Math.min(100, Math.round((availableBalance / minPayout) * 100)));

  const myExemplars = state.orders.filter((o) => o.jenis === "eksemplar_penulis");
  const myNotifications = state.notifications;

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
                  {projectCtaLabel(activeProject)}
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
          <p className="mt-2 text-3xl font-semibold">{formatRupiah(totalLedgerBalance)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Min. payout {formatRupiah(minPayout)}
            {inProcessingPayout > 0
              ? ` · ${formatRupiah(inProcessingPayout)} sedang diproses payout`
              : ""}
          </p>
          <Progress
            value={royaltyPercent}
            className="mt-4 h-2.5"
            aria-label={`Progress menuju minimum payout ${royaltyPercent} persen`}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {availableBalance < 0
              ? `Saldo negatif ${formatRupiah(availableBalance)} akibat storno — otomatis dipotong dari penjualan berikutnya.`
              : availableBalance >= minPayout
                ? "Ambang terpenuhi — masuk payout periode ini."
                : `${formatRupiah(minPayout - availableBalance)} lagi menuju ambang payout.`}
          </p>
        </div>

        <div className="border border-border bg-background p-5">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <PackageCheck className="size-3.5" aria-hidden="true" /> Eksemplar saya (
            {myExemplars.length})
          </p>
          {myExemplars.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Eksemplar cetak paket akan muncul otomatis setelah buku Anda terbit.
            </p>
          ) : (
            <ul className="mt-2 space-y-3">
              {myExemplars.slice(0, 2).map((ex) => {
                const firstItem = ex.items[0];
                return (
                  <li
                    key={ex.code}
                    className="border-b border-border pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-semibold">{firstItem?.title ?? ex.code}</p>
                      <StatusBadge status={orderStatusLabel[ex.status]} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {firstItem?.qty ?? 0} eksemplar · {ex.courier ?? "Antrean POD"}
                      {ex.resi ? ` · Resi ${ex.resi}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {ex.trackingUrl && (
                        <a
                          href={ex.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          Lacak <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      )}
                      {ex.status === "dikirim" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await confirmOrderReceived(ex.code);
                            if (!res.ok) {
                              toast.error(res.message);
                              return;
                            }
                            toast.success("Eksemplar ditandai diterima");
                          }}
                          className="text-xs font-semibold text-success hover:underline"
                        >
                          Konfirmasi terima
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section id="proyek-saya" aria-label="Daftar proyek" className="mt-10 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Proyek Saya ({myProjects.length})</h2>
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
                  {stage?.meta ?? project.estimation ?? "Semua tahap selesai"}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button asChild variant="outline" size="sm" className="h-10">
                    <Link to="/penulis/proyek/$id" params={{ id: project.id }}>
                      {projectCtaLabel(project)}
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
          <h2 className="font-semibold">
            Baru di {state.settings.brandName}? Tiga langkah sampai terbit
          </h2>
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
        {myNotifications.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">Belum ada notifikasi.</p>
        ) : (
          <ul className="divide-y divide-border">
            {myNotifications.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.to}
                  onClick={() => markNotificationRead(item.id)}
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
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      {item.detail}
                    </span>
                  </span>
                  <ArrowRight
                    className="mt-1 size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AuthorShell>
  );
}
