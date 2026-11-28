import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Droplets,
  Info,
  Library as LibraryIcon,
  Lock,
  Printer,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/storefront-shell";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/empty-state";
import {
  getActiveFormats,
  getEffectiveFormatPrice,
  isBookPubliclyViewable,
} from "@/lib/domain/state-machine";
import { getPublicBookBySlug } from "@/functions/api/state";
import { formatRupiah, type BookFormatName } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/buku/$slug")({
  loader: ({ params }) => getPublicBookBySlug({ data: { slug: params.slug } }),
  head: ({ loaderData }) => {
    const book = loaderData ?? undefined;
    const isPrepublish = book?.status === "pra_terbit";
    const titleSuffix = isPrepublish ? " (Proses Pengajuan ISBN)" : "";
    const pageTitle = `${book ? `${book.title}${titleSuffix}` : "Buku"} — Ruang Naskah`;
    const publisherNote = book?.publisher ? ` Penerbit: ${book.publisher}.` : "";
    const statusNote = isPrepublish
      ? " Buku sedang dalam proses pengajuan ISBN Perpusnas RI dan belum bisa dibeli."
      : book
        ? ` Tersedia dalam format ${book.format.join(", ")} di Ruang Naskah.`
        : "";
    const description = book?.synopsis
      ? `${book.title} oleh ${book.author}. ${book.synopsis}${publisherNote}${statusNote}`
      : "Detail buku cetak print-on-demand dan e-book PDF/EPUB di katalog Ruang Naskah.";
    return {
      meta: [
        { title: pageTitle },
        { name: "description", content: description },
        { property: "og:title", content: pageTitle },
        { property: "og:description", content: description },
        { property: "og:type", content: "book" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: pageTitle },
        { name: "twitter:description", content: description },
      ],
    };
  },
  component: BookDetailPage,
});

function BookDetailPage() {
  const { slug } = Route.useParams();
  const loadedBook = Route.useLoaderData();
  const { state, addToCart } = useAppStore();
  const navigate = useNavigate();

  const book =
    state.books.find((entry) => entry.slug === slug && isBookPubliclyViewable(entry)) ??
    (loadedBook && isBookPubliclyViewable(loadedBook) ? loadedBook : undefined);
  const isPrepublish = book?.status === "pra_terbit";
  const activeFormats = book ? getActiveFormats(book) : [];
  const [chosenFormat, setChosenFormat] = useState<BookFormatName | "">(
    activeFormats[0]?.name ?? "",
  );
  const [expanded, setExpanded] = useState(false);
  // Sampul aktif untuk galeri (harus sebelum early-return agar urutan hook konsisten)
  const [coverAktif, setCoverAktif] = useState("");
  useEffect(() => {
    setCoverAktif(book?.cover ?? "");
  }, [book?.cover, book?.slug]);

  // Reset pilihan format & expand ketika berpindah antar buku ($slug)
  useEffect(() => {
    setChosenFormat(activeFormats[0]?.name ?? "");
    setExpanded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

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

  const publisherName = book.publisher?.trim() || state.settings.brandName;
  const plannedFormatNames: BookFormatName[] = book.plannedFormats?.length
    ? book.plannedFormats
    : ["Cetak", "PDF", "EPUB"];

  const chosen = activeFormats.find((format) => format.name === chosenFormat) ?? activeFormats[0];
  const isPhysical = chosen?.name === "Cetak";
  const alreadyLicensed =
    !isPrepublish && chosen && !isPhysical
      ? state.licenses.some((l) => l.slug === book.slug && l.format === chosen.name && l.active)
      : false;

  const handleAddToCart = (goToCheckout: boolean) => {
    if (isPrepublish || !chosen) return;
    const result = addToCart(book.slug, chosen.name);
    if (!result.ok) {
      toast.info(result.message);
      if (goToCheckout && !alreadyLicensed) navigate({ to: "/checkout" });
      return;
    }
    toast.success("Ditambahkan ke keranjang", { description: result.message });
    if (goToCheckout) navigate({ to: "/checkout" });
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

        {isPrepublish && (
          <div
            role="status"
            className="mt-5 flex items-start gap-3 border border-info-foreground/30 bg-info-soft p-4 text-sm"
          >
            <Info className="mt-0.5 size-5 shrink-0 text-info-foreground" aria-hidden="true" />
            <div>
              <p className="font-semibold text-info-foreground">
                Proses Pengajuan ISBN (Perpusnas RI) — Belum Bisa Dibeli
              </p>
              <p className="mt-1 leading-6 text-muted-foreground">
                Buku ini sedang dalam proses pengajuan ISBN/e-ISBN di Perpustakaan Nasional RI dan
                belum dapat dibeli. Pemesanan akan dibuka otomatis segera setelah nomor ISBN terbit
                dan buku resmi dirilis.
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 grid gap-10 lg:grid-cols-[380px_1fr]">
          <div className="flex gap-4">
            <div
              className="hidden w-20 shrink-0 flex-col gap-3 sm:flex"
              aria-label="Thumbnail sampul"
            >
              {(book.coverGallery ?? []).map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setCoverAktif(url)}
                  className={cn(
                    "overflow-hidden border transition-colors",
                    coverAktif === url
                      ? "border-primary ring-1 ring-primary"
                      : "border-border hover:border-primary/50",
                  )}
                  title="Lihat sampul ini"
                >
                  <img
                    src={url}
                    alt={`Alternatif sampul ${book.title}`}
                    className="aspect-[2/3] w-20 object-cover"
                  />
                </button>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="aspect-[2/3] overflow-hidden border border-border bg-muted">
                <img
                  src={coverAktif}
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
              {isPrepublish && <StatusBadge status="Proses Pengajuan ISBN" />}
              {book.highlight && (
                <span className="rounded-full bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
                  {book.highlight}
                </span>
              )}
            </div>
            <h1 className="mt-4 text-3xl font-semibold leading-tight sm:text-4xl">{book.title}</h1>
            <p className="mt-2 text-lg text-muted-foreground">oleh {book.author}</p>

            <dl className="mt-5 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Penerbit</dt>
                <dd className="font-medium">{publisherName}</dd>
              </div>
              {book.isbnCetak ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">ISBN cetak</dt>
                  <dd className="font-medium">{book.isbnCetak}</dd>
                </div>
              ) : isPrepublish && plannedFormatNames.includes("Cetak") ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">ISBN cetak</dt>
                  <dd className="font-medium text-info-foreground">Dalam pengajuan Perpusnas RI</dd>
                </div>
              ) : null}
              {book.isbnDigital ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">e-ISBN digital</dt>
                  <dd className="font-medium">{book.isbnDigital}</dd>
                </div>
              ) : isPrepublish &&
                (plannedFormatNames.includes("PDF") || plannedFormatNames.includes("EPUB")) ? (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">e-ISBN digital</dt>
                  <dd className="font-medium text-info-foreground">Dalam pengajuan Perpusnas RI</dd>
                </div>
              ) : null}
              {book.pages && (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Halaman</dt>
                  <dd className="font-medium">
                    {book.pages} hlm{book.dimensions ? ` · ${book.dimensions}` : ""}
                  </dd>
                </div>
              )}
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Terbit</dt>
                <dd className="font-medium">
                  {isPrepublish
                    ? "Segera terbit (menunggu ISBN)"
                    : book.publishedAt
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

            {isPrepublish ? (
              <>
                <div className="mt-7">
                  <h2 className="text-sm font-semibold">Rencana format terbit</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {plannedFormatNames.map((formatName) => {
                      const fmt = book.formats.find((f) => f.name === formatName);
                      const estPrice = fmt && fmt.price > 0 ? getEffectiveFormatPrice(fmt) : 0;
                      return (
                        <div
                          key={formatName}
                          className="flex flex-col border border-border bg-surface p-4 text-left"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{formatName}</span>
                            <Clock className="size-4 text-info-foreground" aria-hidden="true" />
                          </span>
                          <span className="mt-2 text-sm font-semibold text-foreground">
                            {estPrice > 0
                              ? `Estimasi ${formatRupiah(estPrice)}`
                              : "Harga diumumkan saat terbit"}
                          </span>
                          <span className="mt-1 text-xs leading-5 text-muted-foreground">
                            {formatName === "Cetak"
                              ? "Cetak print-on-demand (POD)"
                              : formatName === "PDF"
                                ? "E-book PDF dengan kode lisensi"
                                : "E-book EPUB untuk e-reader"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5 text-sm">
                    <Lock
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-foreground">
                        Belum bisa dibeli — Proses pengajuan ISBN
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                        Buku ini masih menunggu penerbitan nomor ISBN dari Perpusnas RI. Tautan
                        halaman ini permanen dan pembelian akan dibuka otomatis saat buku resmi
                        terbit.
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="outline" className="h-11 shrink-0">
                    <Link to="/katalog">Lihat buku tersedia</Link>
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="mt-7">
                  <h2 className="text-sm font-semibold">Pilih format</h2>
                  <div
                    role="radiogroup"
                    aria-label="Format buku"
                    className="mt-3 grid gap-3 sm:grid-cols-3"
                  >
                    {activeFormats.map((format) => {
                      const selected = chosen?.name === format.name;
                      const effectivePrice = getEffectiveFormatPrice(format);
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
                                <span
                                  className="size-2.5 rounded-full bg-primary"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                          </span>
                          <span className="mt-2 text-lg font-semibold">
                            {formatRupiah(effectivePrice)}
                          </span>
                          {effectivePrice < format.price && (
                            <span className="text-xs text-muted-foreground line-through">
                              {formatRupiah(format.price)}
                            </span>
                          )}
                          <span className="mt-1 text-xs leading-5 text-muted-foreground">
                            {format.name === "Cetak"
                              ? "Stok tak terbatas (POD)"
                              : format.name === "PDF"
                                ? "Baca di perangkat apa pun"
                                : "Nyaman untuk e-reader"}
                          </span>
                          {format.name === "Cetak" ? (
                            <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Truck className="size-3.5" aria-hidden="true" /> Dikirim via kurir
                            </span>
                          ) : (
                            <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Droplets className="size-3.5" aria-hidden="true" /> Kode lisensi per
                              pembeli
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
                    Dicetak setelah pesanan dibayar — lead time cetak {state.settings.leadTimeCetak}
                    .
                  </p>
                )}

                <div className="mt-6 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">
                      Format {chosen?.name ?? "—"} ·{" "}
                      <span className="text-lg font-semibold text-foreground">
                        {chosen ? formatRupiah(getEffectiveFormatPrice(chosen)) : "—"}
                      </span>
                    </p>
                  </div>
                  {alreadyLicensed ? (
                    <Button asChild variant="secondary" className="h-12 px-6">
                      <Link to="/library">
                        <LibraryIcon aria-hidden="true" /> Sudah dimiliki — Buka Library
                      </Link>
                    </Button>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        variant="outline"
                        className="h-12 px-5"
                        onClick={() => handleAddToCart(false)}
                        disabled={!chosen}
                      >
                        <ShoppingBag aria-hidden="true" /> Tambah ke Keranjang
                      </Button>
                      <Button
                        className="h-12 px-6"
                        onClick={() => handleAddToCart(true)}
                        disabled={!chosen}
                      >
                        Beli Sekarang
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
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
                Penerbit resmi: {publisherName}.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Cetak print-on-demand — tidak ada stok gudang, setiap pesanan dibuat baru.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Ukuran {book.dimensions ?? "13 × 19 cm"} · {book.pages ?? "—"} halaman · kertas isi
                bookpaper 70 gsm.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Lead time cetak: {state.settings.leadTimeCetak} setelah pembayaran terverifikasi.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Berat sekitar {book.formats.find((f) => f.name === "Cetak")?.weightGram ?? 300} gram
                — ongkir dihitung otomatis saat checkout.
              </li>
            </ul>
          </TabsContent>
          <TabsContent value="cara-digital" className="mt-5 max-w-3xl">
            <ul className="grid gap-3 text-sm leading-6 text-muted-foreground">
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Setelah pembayaran terverifikasi, lisensi digital langsung aktif di Library Anda
                (meski buku cetak dalam pesanan sama masih diproses POD).
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Berkas digital diberi nama dengan kode lisensi dan nama pembeli, serta hanya dapat
                diunduh dari akun Anda.
              </li>
              <li className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Kuota unduh {state.settings.maxDownloadDigital}× per format; habis kuota dapat
                meminta reset ke admin.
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
