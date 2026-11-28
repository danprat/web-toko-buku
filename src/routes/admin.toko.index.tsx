import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookUp, Copy, Plus } from "lucide-react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  buildPublicBookUrl,
  getActiveFormats,
  getLowestActivePrice,
} from "@/lib/domain/state-machine";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/toko/")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  head: () => ({
    meta: [
      { title: "Toko — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Toko — Panel Admin" },
      { property: "og:description", content: "Kelola listing buku, harga, dan format aktif." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminStorePage,
});

function AdminStorePage() {
  const { state } = useAppStore();
  const readyProjects = state.projects.filter((p) => p.status === "siap_terbit");

  const copyBookUrl = async (slug: string) => {
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://ruangnaskah.id";
    const fullUrl = buildPublicBookUrl(slug, origin);
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success("Link produk tersalin", { description: fullUrl });
    } catch {
      toast.info("Salin URL produk berikut", { description: fullUrl });
    }
  };

  return (
    <AdminShell title="Toko">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Dua sumber judul: proyek penerbitan (termasuk listing Pra-Terbit untuk pengajuan ISBN
          Perpusnas RI) dan input manual admin. Format tanpa ISBN &amp; file produksi diblokir dari
          status aktif.
        </p>
        <Button asChild className="h-11">
          <Link to="/admin/toko/buku/$bukuId" params={{ bukuId: "baru" }}>
            <Plus aria-hidden="true" /> Tambah buku manual
          </Link>
        </Button>
      </div>

      {/* Antrean proyek Siap Terbit (handoff dari ISBN -> Toko) */}
      {readyProjects.length > 0 && (
        <section
          aria-label="Proyek siap terbit"
          className="mt-6 border border-primary/40 bg-primary/5 p-5"
        >
          <h2 className="flex items-center gap-2 font-semibold text-primary">
            <BookUp className="size-4" aria-hidden="true" /> Proyek Siap Terbit (
            {readyProjects.length})
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Data metadata, halaman pra-terbit (slug terkunci), ISBN, dan file siap-cetak otomatis
            ter-prefill. Setel harga &amp; rate royalti untuk menerbitkan ke katalog dan membuat
            pesanan eksemplar penulis.
          </p>
          <ul className="mt-4 space-y-2.5">
            {readyProjects.map((project) => {
              const linkedBook = state.books.find(
                (b) => b.proyekId === project.id || (project.slug && b.slug === project.slug),
              );
              return (
                <li
                  key={project.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-border bg-background p-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {project.title}{" "}
                      <span className="font-normal text-muted-foreground">({project.code})</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {project.writer.name} · Paket {project.packageName} · ISBN cetak:{" "}
                      {project.isbnCetak || "—"} · digital: {project.isbnDigital || "—"}
                      {linkedBook ? ` · Link: /buku/${linkedBook.slug}` : ""}
                    </p>
                  </div>
                  <Button asChild size="sm" className="h-9">
                    <Link
                      to="/admin/toko/buku/$bukuId"
                      params={{ bukuId: linkedBook?.slug ?? "baru" }}
                      search={{ proyekId: project.id }}
                    >
                      Siapkan Listing &amp; Terbitkan <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="mt-6 overflow-x-auto border border-border bg-background">
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-left">
              <th className="px-4 py-3 font-medium text-muted-foreground">Buku</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Format aktif</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Harga termurah</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Royalti</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {state.books.map((book) => {
              const activeFormats = getActiveFormats(book);
              const lowestPrice = getLowestActivePrice(book);
              const isPrepublish = book.status === "pra_terbit";
              const statusLabel =
                book.status === "terbit"
                  ? "Terbit"
                  : book.status === "pra_terbit"
                    ? "Pra-Terbit (ISBN)"
                    : book.status === "draft"
                      ? "Draft"
                      : "Arsip";
              return (
                <tr key={book.slug} className="hover:bg-surface/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={book.cover}
                        alt={`Sampul ${book.title}`}
                        className="h-14 w-10 shrink-0 border border-border object-cover"
                      />
                      <div>
                        <p className="font-semibold">{book.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {book.author} · {book.category}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-muted-foreground">
                      {isPrepublish
                        ? `Rencana: ${(book.plannedFormats ?? ["Cetak", "PDF", "EPUB"]).join(", ")}`
                        : activeFormats.length
                          ? activeFormats.map((f) => f.name).join(", ")
                          : "Belum ada format aktif"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                    {isPrepublish
                      ? lowestPrice > 0
                        ? `Est. ${formatRupiah(lowestPrice)}`
                        : "Saat terbit"
                      : formatRupiah(lowestPrice)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {book.royaltyRate.cetak}% cetak · {book.royaltyRate.digital}% digital
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={statusLabel} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {isPrepublish && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-9"
                          onClick={() => copyBookUrl(book.slug)}
                        >
                          <Copy className="size-3.5" aria-hidden="true" /> Salin Link
                        </Button>
                      )}
                      <Button asChild size="sm" variant="outline" className="h-9">
                        <Link to="/admin/toko/buku/$bukuId" params={{ bukuId: book.slug }}>
                          Kelola <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
