import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { AdminShell } from "@/components/admin-shell";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { authorProjects, projectStatusLabel } from "@/lib/author-data";
import { formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/proyek/")({
  head: () => ({
    meta: [
      { title: "Proyek — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Proyek — Panel Admin" },
      { property: "og:description", content: "Kurasi dan produksi naskah penulis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminProjectsPage,
});

const statusFilters = [
  "Butuh aksi",
  "Semua",
  "Menunggu Verifikasi",
  "Kurasi",
  "Produksi",
  "Siap Terbit",
  "ISBN",
  "Terbit",
  "Ditolak",
];

function needsAdminAction(project: (typeof authorProjects)[number]) {
  return (
    ["menunggu_verifikasi", "kurasi"].includes(project.status) ||
    (["editing", "layout_cover", "proof_cetak"].includes(project.status) && !project.activeResult)
  );
}

function matchFilter(project: (typeof authorProjects)[number], filter: string) {
  switch (filter) {
    case "Semua":
      return true;
    case "Butuh aksi":
      return needsAdminAction(project);
    case "Menunggu Verifikasi":
      return project.status === "menunggu_verifikasi";
    case "Kurasi":
      return project.status === "kurasi";
    case "Produksi":
      return ["editing", "layout_cover", "proof_cetak"].includes(project.status);
    case "Siap Terbit":
      return project.status === "siap_terbit";
    case "ISBN":
      return project.status === "isbn";
    case "Terbit":
      return project.status === "terbit";
    case "Ditolak":
      return project.status === "ditolak_refund";
    default:
      return true;
  }
}

function AdminProjectsPage() {
  const [filter, setFilter] = useState("Butuh aksi");
  const projects = authorProjects.filter((project) => matchFilter(project, filter));

  return (
    <AdminShell title="Proyek">
      <p className="text-sm text-muted-foreground">
        Kurasi & produksi naskah. Filter default "Butuh aksi" = pekerjaan yang memblokir tahap
        berikutnya.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" aria-label="Filter status proyek">
        {statusFilters.map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={filter === item ? "default" : "outline"}
            className="h-9"
            onClick={() => setFilter(item)}
          >
            {item}
          </Button>
        ))}
      </div>

      {projects.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={ArrowRight}
          title="Tidak ada proyek untuk filter ini"
          description="Coba filter lain — proyek baru muncul saat penulis menyelesaikan pembayaran."
          action={
            <Button variant="outline" className="h-11" onClick={() => setFilter("Semua")}>
              Tampilkan semua
            </Button>
          }
        />
      ) : (
        <div className="mt-6 overflow-x-auto border border-border bg-background">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-left">
                <th className="px-4 py-3 font-medium text-muted-foreground">Kode</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Judul</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Penulis</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Paket</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Nilai</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {projects.map((project) => (
                <tr key={project.id} className="h-11 hover:bg-surface/60">
                  <td className="whitespace-nowrap px-4 py-2 font-medium">{project.code}</td>
                  <td className="px-4 py-2">{project.title}</td>
                  <td className="px-4 py-2">{project.writer.name}</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {project.packageName}
                    {project.addOns.length ? ` +${project.addOns.length} add-on` : ""}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 tabular-nums">
                    {formatRupiah(project.invoice.amount)}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={projectStatusLabel[project.status]} />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button asChild size="sm" className="h-9">
                      <Link to="/admin/proyek/$id" params={{ id: project.id }}>
                        Buka <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
