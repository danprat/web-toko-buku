import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FileText, Save, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { books } from "@/lib/publishing-data";
import { formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/toko/buku/$bukuId")({
  head: () => ({
    meta: [
      { title: "Form Buku — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Form Buku — Panel Admin" },
      { property: "og:description", content: "Metadata buku dan kelola format & harga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookFormPage,
});

function BookFormPage() {
  const { bukuId } = Route.useParams();
  const book = books.find((entry) => entry.slug === bukuId);
  const isNew = bukuId === "baru";
  const [formatFiles, setFormatFiles] = useState<Record<string, string>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState("");

  const pickFile = (formatName: string) => {
    setUploadTarget(formatName);
    fileInput.current?.click();
  };

  return (
    <AdminShell title={isNew ? "Tambah Buku" : `Kelola: ${book?.title ?? "Buku"}`}>
      <Link
        to="/admin/toko"
        className="-mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Daftar buku toko
      </Link>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          toast.success(isNew ? "Buku dibuat sebagai draft" : "Perubahan tersimpan", {
            description: "Format hanya bisa aktif setelah ISBN & file produksi valid.",
          });
        }}
        className="mt-4 grid gap-6 xl:grid-cols-[1fr_300px]"
      >
        <div className="min-w-0 space-y-6">
          <section aria-label="Metadata buku" className="border border-border bg-background p-5">
            <h2 className="font-semibold">Metadata</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="store-title">Judul</Label>
                <Input
                  id="store-title"
                  defaultValue={book?.title}
                  className="mt-1.5 h-11"
                  placeholder="Judul buku"
                  required
                />
              </div>
              <div>
                <Label htmlFor="store-author">Penulis</Label>
                <Input
                  id="store-author"
                  defaultValue={book?.author}
                  className="mt-1.5 h-11"
                  placeholder="Nama tampil"
                />
              </div>
              <div>
                <Label htmlFor="store-category">Kategori</Label>
                <Input
                  id="store-category"
                  defaultValue={book?.category}
                  className="mt-1.5 h-11"
                  placeholder="Fiksi / Nonfiksi / Puisi"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="store-description">Deskripsi</Label>
                <textarea
                  id="store-description"
                  defaultValue={book?.description}
                  rows={4}
                  className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Deskripsi lengkap untuk halaman produk"
                />
              </div>
              <div>
                <Label htmlFor="store-pages">Halaman</Label>
                <Input
                  id="store-pages"
                  defaultValue={book?.pages}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="store-dimensions">Dimensi cetak</Label>
                <Input
                  id="store-dimensions"
                  defaultValue={book?.dimensions}
                  className="mt-1.5 h-11"
                  placeholder="13 × 19 cm"
                />
              </div>
            </div>
          </section>

          <section aria-label="Kelola format" className="border border-border bg-background">
            <h2 className="border-b border-border px-5 py-3.5 font-semibold">
              Kelola format{" "}
              <span className="text-sm font-normal text-muted-foreground">
                — harga, berat, ISBN, file master, status
              </span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface text-left">
                    <th className="px-4 py-3 font-medium text-muted-foreground">Format</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Harga</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Berat (cetak)</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">ISBN format</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">File master</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Aktif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(
                    book?.formats ?? [
                      { name: "Cetak", price: 0, isbn: "", active: false },
                      { name: "PDF", price: 0, isbn: "", active: false },
                      { name: "EPUB", price: 0, isbn: "", active: false },
                    ]
                  ).map((format) => (
                    <tr key={format.name} className="align-middle">
                      <td className="px-4 py-3 font-semibold">{format.name}</td>
                      <td className="px-4 py-3">
                        <Input
                          defaultValue={format.price}
                          inputMode="numeric"
                          aria-label={`Harga format ${format.name}`}
                          className="h-9 w-28"
                        />
                      </td>
                      <td className="px-4 py-3">
                        {format.name === "Cetak" ? (
                          <Input
                            defaultValue={format.weightGram ?? 0}
                            inputMode="numeric"
                            aria-label={`Berat format cetak`}
                            className="h-9 w-24"
                          />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          defaultValue={format.isbn ?? ""}
                          aria-label={`ISBN format ${format.name}`}
                          className="h-9 w-44"
                          placeholder="978-…"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9"
                            onClick={() => pickFile(format.name)}
                          >
                            <UploadCloud aria-hidden="true" /> Upload
                          </Button>
                          {formatFiles[format.name] ? (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <FileText className="size-3.5 text-primary" aria-hidden="true" />
                              {formatFiles[format.name]}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Belum ada</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            defaultChecked={format.active}
                            aria-label={`Aktifkan format ${format.name}`}
                            onCheckedChange={(checked) => {
                              if (checked && !(format.isbn || formatFiles[format.name])) {
                                toast.error("Tidak bisa mengaktifkan", {
                                  description: `Format ${format.name} butuh ISBN ${format.name === "Cetak" ? "cetak" : "digital"} & file master.`,
                                });
                                return;
                              }
                              toast.success(
                                `Format ${format.name} ${checked ? "aktif" : "dinonaktifkan"}`,
                              );
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
              Validasi penerbitan: format cetak tanpa ISBN & file siap-cetak tidak boleh aktif;
              format digital tanpa ISBN digital & file master juga diblokir.
            </p>
          </section>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" className="h-11" onClick={() => history.back()}>
              Batal
            </Button>
            <Button type="submit" className="h-12 px-6">
              <Save aria-hidden="true" /> Simpan buku
            </Button>
          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <div className="border border-border bg-background p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Sampul
            </h2>
            {book ? (
              <img
                src={book.cover}
                alt={`Sampul ${book.title}`}
                className="mt-3 w-full max-w-40 border border-border"
              />
            ) : (
              <div className="mt-3 grid aspect-[2/3] w-full max-w-40 place-items-center border-2 border-dashed border-border bg-surface text-center text-xs text-muted-foreground">
                Upload sampul
              </div>
            )}
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-10 w-full"
              onClick={() => pickFile("sampul")}
            >
              <UploadCloud aria-hidden="true" /> Ganti sampul
            </Button>
          </div>

          <div className="border border-border bg-surface p-5 text-sm leading-6 text-muted-foreground">
            <h2 className="font-semibold text-foreground">Siap Terbit (dari proyek)</h2>
            <p className="mt-2">
              Bila form ini dibuka dari proyek, data terprefill otomatis dan admin tinggal menyetel
              harga + <span className="font-medium text-foreground">rate royalti per format</span>{" "}
              (field terakhir sebelum terbit).
            </p>
            <div className="mt-3 grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <span>Royalti cetak</span>
                <Input
                  defaultValue="10"
                  aria-label="Rate royalti cetak persen"
                  className="h-9 w-20"
                />
                <span>%</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Royalti digital</span>
                <Input
                  defaultValue="40"
                  aria-label="Rate royalti digital persen"
                  className="h-9 w-20"
                />
                <span>%</span>
              </div>
            </div>
            {book && (
              <p className="mt-3">
                Harga termurah sekarang:{" "}
                <span className="font-semibold text-foreground">{formatRupiah(book.price)}</span>
              </p>
            )}
          </div>

          {book && (
            <div className="border border-border bg-background p-5 text-sm">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </h2>
              <div className="mt-2 flex items-center gap-2">
                <StatusBadge status="Terbit" /> sejak{" "}
                {book.publishedAt ? new Date(book.publishedAt).toLocaleDateString("id-ID") : "—"}
              </div>
            </div>
          )}
        </aside>
      </form>

      <input
        ref={fileInput}
        type="file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file && uploadTarget)
            setFormatFiles((current) => ({ ...current, [uploadTarget]: file.name }));
        }}
        aria-label="Pilih file master format"
      />
    </AdminShell>
  );
}
