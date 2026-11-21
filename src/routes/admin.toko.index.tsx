import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Plus } from "lucide-react";

import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { books, formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/toko/")({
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
  return (
    <AdminShell title="Toko">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Dua sumber judul: hasil tahap Siap Terbit dan input manual admin. Format tanpa ISBN/file
          produksi diblokir dari status aktif.
        </p>
        <Button asChild className="h-11">
          <Link to="/admin/toko/buku/$bukuId" params={{ bukuId: "baru" }}>
            <Plus aria-hidden="true" /> Tambah buku
          </Link>
        </Button>
      </div>

      <div className="mt-6 overflow-x-auto border border-border bg-background">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-left">
              <th className="px-4 py-3 font-medium text-muted-foreground">Buku</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Format aktif</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Harga termurah</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {books.map((book) => (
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
                    {book.formats
                      .filter((f) => f.active)
                      .map((f) => f.name)
                      .join(", ")}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                  {formatRupiah(book.price)}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
                    Terbit
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <Link to="/admin/toko/buku/$bukuId" params={{ bukuId: book.slug }}>
                      Kelola <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-sm text-muted-foreground">
        Proyek yang mencapai tahap <span className="font-medium text-foreground">Siap Terbit</span>{" "}
        muncul otomatis di sini dengan form yang sama — admin hanya perlu mengisi harga & rate
        royalti per format sebelum menerbitkan.
      </p>
    </AdminShell>
  );
}
