import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Check, Droplets, Printer, ShoppingBag, Truck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/empty-state";
import { getBook, POD_NOTICE, formatRupiah } from "@/lib/publishing-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/buku/$slug")({
  head: ({ params }) => {
    const book = getBook(params.slug);
    return {
      meta: [
        { title: `${book ? book.title : "Buku"} — Ruang Naskah` },
        { name: "description", content: book?.synopsis ?? "Detail buku di katalog Ruang Naskah." },
        { property: "og:title", content: `${book ? book.title : "Buku"} — Ruang Naskah` },
        {
          property: "og:description",
          content: book?.synopsis ?? "Detail buku di katalog Ruang Naskah.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: BookDetailPage,
});

function BookDetailPage() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const book = getBook(slug);
  const [chosenFormat, setChosenFormat] = useState(
    book?.formats.find((format) => format.active)?.name ?? "",
  );
  const [expanded, setExpanded] = useState(false);

  if (!book) {
    return (
      <StorefrontShell activePath="/katalog">
        <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            icon={BookOpen}
            title="Buku tidak ditemukan"
            description="Judul ini mungkin sudah tidak tersedia. Jelajahi katalog untuk menemukan bacaan lain."
            action={
              <Button asChild className="h-11">
                <Link to="/katalog">Kembali ke katalog</Link>
              </Button>
            }
          />
        </main>
      </StorefrontShell>
    );
  }

  const chosen = book.formats.find((format) => format.name === chosenFormat);
  const isPhysical = chosen?.name === "Cetak";

  const addToCart = () => {
    toast.success("Ditambahkan ke keranjang", {
      description: `${book.title} (${chosenFormat}) — pratinjau antarmuka.`,
    });
    navigate({ to: "/checkout" });
  };

  return (
    <StorefrontShell activePath="/katalog">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Link
          to="/katalog"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Kembali ke katalog
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-[380px_1fr]">
          <div className="flex gap-4">
            <div
              className="hidden w-20 shrink-0 flex-col gap-3 sm:flex"
              aria-label="Thumbnail sampul"
            >
              <img
                src={book.cover}
                alt={`Sampul ${book.title}`}
                className="w-20 aspect-[2/3] border border-border object-cover"
              />
              <div className="grid aspect-[2/3] w-20 place-items-center border border-dashed border-border bg-surface text-center text-[10px] leading-4 text-muted-foreground">
                Pratinjau
                <br /> isi
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="aspect-[2/3] overflow-hidden border border-border bg-muted">
                <img
                  src={book.cover}
                  alt={`Sampul buku ${book.title}`}
                  className="size-full object-cover"
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground sm:hidden">
                {book.pages} halaman · {book.dimensions}
              </p>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-info-soft px-3 py-1 text-xs font-semibold text-info-foreground">
                {book.category}
              </span>
              {book.highlight && (
                <span className="rounded-full bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
                  {book.highlight}
                </span>
              )}
            </div>
            <h1 className="mt-4 text-3xl font-semibold leading-tight sm:text-4xl">{book.title}</h1>
            <p className="mt-2 text-lg text-muted-foreground">oleh {book.author}</p>

            <dl className="mt-5 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              {book.isbnCetak && (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">ISBN cetak</dt>
                  <dd className="font-medium">{book.isbnCetak}</dd>
                </div>
              )}
              {book.pages && (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Halaman</dt>
                  <dd className="font-medium">
                    {book.pages} hlm · {book.dimensions}
                  </dd>
                </div>
              )}
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Terbit</dt>
                <dd className="font-medium">
                  {book.publishedAt
                    ? new Date(book.publishedAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                    : "—"}
                </dd>
              </div>
            </dl>

            <div className="mt-6">
              <h2 className="text-sm font-semibold">Sinopsis</h2>
              <p
                className={cn(
                  "mt-2 text-sm leading-7 text-muted-foreground",
                  !expanded && "line-clamp-3",
                )}
              >
                {book.synopsis}
              </p>
              <button
                type="button"
                className="mt-1.5 text-sm font-semibold text-primary hover:underline"
                aria-expanded={expanded}
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? "Tutup" : "Baca selengkapnya"}
              </button>
            </div>

            <div className="mt-7">
              <h2 className="text-sm font-semibold">Pilih format</h2>
              <div
                role="radiogroup"
                aria-label="Format buku"
                className="mt-3 grid gap-3 sm:grid-cols-3"
              >
                {book.formats.map((format) => {
                  const selected = chosenFormat === format.name;
                  return (
                    <button
                      key={format.name}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setChosenFormat(format.name)}
                      className={cn(
                        "relative flex min-h-44 flex-col border p-4 text-left transition-colors",
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-border bg-background hover:border-primary/40",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{format.name}</span>
                        <span
                          className={cn(
                            "grid size-5 place-items-center rounded-full border-2",
                            selected ? "border-primary" : "border-input",
                          )}
                        >
                          {selected && (
                            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                          )}
                        </span>
                      </span>
                      <span className="mt-2 text-lg font-semibold">
                        {formatRupiah(format.price)}
                      </span>
                      <span className="mt-1 text-xs leading-5 text-muted-foreground">
                        {format.name === "Cetak"
                          ? "Stok tak terbatas (POD)"
                          : format.name === "PDF"
                            ? "Baca di perangkat apa pun"
                            : "Nyaman untuk e-reader"}
                      </span>
                      {format.name === "Cetak" && (
                        <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Truck className="size-3.5" aria-hidden="true" /> Dikirim via kurir
                        </span>
                      )}
                      {format.name !== "Cetak" && (
                        <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Droplets className="size-3.5" aria-hidden="true" /> Ber-watermark pembeli
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {isPhysical && (
              <p className="mt-4 flex items-start gap-2 border-l-2 border-warning bg-warning/5 px-3 py-2.5 text-sm text-muted-foreground">
                <Printer className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                {POD_NOTICE}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">
                  Format {chosenFormat} ·{" "}
                  <span className="text-lg font-semibold text-foreground">
                    {chosen ? formatRupiah(chosen.price) : "—"}
                  </span>
                </p>
              </div>
              <Button className="h-12 px-6" onClick={addToCart} disabled={!chosen}>
                <ShoppingBag aria-hidden="true" /> Tambah ke Keranjang
              </Button>
            </div>
          </div>
        </div>

        <Tabs defaultValue="deskripsi" className="mt-14">
          <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="deskripsi" className="px-4">
              Deskripsi lengkap
            </TabsTrigger>
            <TabsTrigger value="detail-cetak" className="px-4">
              Detail cetak
            </TabsTrigger>
            <TabsTrigger value="cara-digital" className="px-4">
              Cara digital
            </TabsTrigger>
          </TabsList>
          <TabsContent value="deskripsi" className="mt-5 max-w-3xl">
            <p className="text-sm leading-7 text-muted-foreground">{book.description}</p>
          </TabsContent>
          <TabsContent value="detail-cetak" className="mt-5 max-w-3xl">
            <ul className="grid gap-3 text-sm leading-6 text-muted-foreground">
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Cetak print-on-demand — tidak ada stok gudang, setiap pesanan dibuat baru.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Ukuran {book.dimensions} · {book.pages} halaman · kertas isi bookpaper 70 gsm.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                {POD_NOTICE}
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Berat sekitar {book.formats.find((f) => f.name === "Cetak")?.weightGram ?? 300} gram
                — ongkir dihitung saat checkout.
              </li>
            </ul>
          </TabsContent>
          <TabsContent value="cara-digital" className="mt-5 max-w-3xl">
            <ul className="grid gap-3 text-sm leading-6 text-muted-foreground">
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Setelah pembayaran terverifikasi, lisensi digital langsung aktif di Library Anda.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Setiap halaman diberi watermark nama dan email pembeli — file disajikan khusus untuk
                Anda.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Kuota unduh 3× per format; habis kuota dapat meminta reset ke admin.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Lisensi terikat satu akun dan tidak dapat dipindahkan.
              </li>
            </ul>
          </TabsContent>
        </Tabs>
      </main>
    </StorefrontShell>
  );
}
