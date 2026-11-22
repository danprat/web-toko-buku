import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { BookCard } from "@/components/book-card";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getActiveFormats,
  getLowestActivePrice,
  isBookPubliclyViewable,
  isBookPurchasable,
} from "@/lib/domain/state-machine";
import { BOOK_CATEGORIES } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/katalog")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["kategori"] === "string" ? { kategori: search["kategori"] } : {}),
    ...(typeof search["q"] === "string" ? { q: search["q"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Katalog Buku — Ruang Naskah" },
      {
        name: "description",
        content:
          "Temukan buku fiksi, nonfiksi, esai, puisi, dan buku anak dalam format cetak print-on-demand, PDF, dan EPUB — termasuk judul terbaru yang sedang dalam proses pengajuan ISBN di Ruang Naskah.",
      },
      { property: "og:title", content: "Katalog Buku — Ruang Naskah" },
      {
        property: "og:description",
        content:
          "Temukan buku fiksi, nonfiksi, esai, puisi, dan buku anak dalam format cetak print-on-demand, PDF, dan EPUB — termasuk judul terbaru yang sedang dalam proses pengajuan ISBN di Ruang Naskah.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CatalogPage,
});

function CatalogPage() {
  const { state } = useAppStore();
  const { kategori: kategoriParam, q: queryParam } = Route.useSearch();
  const navigate = useNavigate();

  const [query, setQuery] = useState(queryParam ?? "");
  const [category, setCategory] = useState(kategoriParam ?? "Semua");
  const [format, setFormat] = useState("Semua format");
  const [availability, setAvailability] = useState<"semua" | "terbit" | "pra_terbit">("semua");
  const [sort, setSort] = useState("Terbaru");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Sinkronkan perubahan URL search params (mis. dari header search atau tombol kategori beranda)
  useEffect(() => {
    setCategory(kategoriParam ?? "Semua");
  }, [kategoriParam]);

  useEffect(() => {
    if (queryParam !== undefined) setQuery(queryParam);
  }, [queryParam]);

  const categories = ["Semua", ...BOOK_CATEGORIES];
  const formats = ["Semua format", "Cetak", "PDF", "EPUB"];

  const salesCountBySlug = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of state.orders) {
      if (
        order.jenis !== "pembaca" ||
        ["menunggu_pembayaran", "menunggu_verifikasi", "dibatalkan", "direfund"].includes(
          order.status,
        )
      ) {
        continue;
      }
      for (const item of order.items) {
        if (!item.refunded) {
          map.set(item.slug, (map.get(item.slug) ?? 0) + item.qty);
        }
      }
    }
    return map;
  }, [state.orders]);

  const changeCategory = (item: string) => {
    setCategory(item);
    navigate({
      to: "/katalog",
      search: {
        ...(item === "Semua" ? {} : { kategori: item }),
        ...(query.trim() ? { q: query.trim() } : {}),
      },
      replace: true,
    });
  };

  const prepublishCount = useMemo(
    () => state.books.filter((book) => book.status === "pra_terbit").length,
    [state.books],
  );

  const filteredBooks = useMemo(() => {
    const visible = state.books.filter((book) => {
      if (availability === "terbit") return isBookPurchasable(book);
      if (availability === "pra_terbit") return book.status === "pra_terbit";
      return isBookPubliclyViewable(book);
    });
    const filtered = visible.filter((book) => {
      const matchesQuery = `${book.title} ${book.author} ${book.category}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const availableFormats: string[] =
        book.status === "pra_terbit"
          ? (book.plannedFormats ?? book.formats.map((f) => f.name))
          : getActiveFormats(book).map((f) => f.name);
      return (
        matchesQuery &&
        (category === "Semua" || book.category === category) &&
        (format === "Semua format" || availableFormats.includes(format))
      );
    });

    if (sort === "Harga terendah") {
      return [...filtered].sort((a, b) => {
        const priceA = getLowestActivePrice(a) || Number.MAX_SAFE_INTEGER;
        const priceB = getLowestActivePrice(b) || Number.MAX_SAFE_INTEGER;
        return priceA - priceB;
      });
    }
    if (sort === "Terlaris") {
      return [...filtered].sort(
        (a, b) => (salesCountBySlug.get(b.slug) ?? 0) - (salesCountBySlug.get(a.slug) ?? 0),
      );
    }
    return [...filtered].sort((a, b) => {
      if (a.status !== b.status) return a.status === "terbit" ? -1 : 1;
      return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
    });
  }, [state.books, availability, category, format, query, sort, salesCountBySlug]);

  const resetFilters = () => {
    setQuery("");
    setCategory("Semua");
    setFormat("Semua format");
    setAvailability("semua");
    setSort("Terbaru");
    navigate({ to: "/katalog", search: {}, replace: true });
  };

  return (
    <StorefrontShell activePath="/katalog" onSearch={setQuery}>
      <main className="mx-auto min-h-[65vh] max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-primary">Katalog {state.settings.brandName}</p>
            <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Buku untuk dibawa pulang</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Pilih bacaan cetak atau digital dari penulis independen Indonesia.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2 lg:hidden"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
          >
            {filtersOpen ? <X aria-hidden="true" /> : <SlidersHorizontal aria-hidden="true" />}
            {filtersOpen ? "Tutup filter" : "Filter buku"}
          </Button>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[13rem_1fr]">
          <aside
            className={`${filtersOpen ? "block" : "hidden"} border-b border-border pb-5 lg:block lg:border-b-0 lg:pb-0`}
            aria-label="Filter katalog"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Filter buku</h2>
              <Button type="button" variant="link" className="h-9 px-0" onClick={resetFilters}>
                Reset
              </Button>
            </div>
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold">Kategori</legend>
              <div className="mt-2 grid gap-1">
                {categories.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    variant={category === item ? "secondary" : "ghost"}
                    className="h-10 justify-start px-3"
                    onClick={() => changeCategory(item)}
                    aria-pressed={category === item}
                  >
                    {item}
                  </Button>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold">Format</legend>
              <div className="mt-2 grid gap-1">
                {formats.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    variant={format === item ? "secondary" : "ghost"}
                    className="h-10 justify-start px-3"
                    onClick={() => setFormat(item)}
                    aria-pressed={format === item}
                  >
                    {item}
                  </Button>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold">Ketersediaan</legend>
              <div className="mt-2 grid gap-1">
                {(
                  [
                    { id: "semua", label: "Semua buku" },
                    { id: "terbit", label: "Tersedia dibeli" },
                    {
                      id: "pra_terbit",
                      label: `Proses ISBN${prepublishCount > 0 ? ` (${prepublishCount})` : ""}`,
                    },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    variant={availability === item.id ? "secondary" : "ghost"}
                    className="h-10 justify-start px-3"
                    onClick={() => setAvailability(item.id)}
                    aria-pressed={availability === item.id}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </fieldset>
            <div className="mt-6 rounded-md bg-info-soft p-4 text-sm">
              <p className="font-semibold text-info-foreground">Cetak sesuai pesanan</p>
              <p className="mt-1 leading-5 text-muted-foreground">
                Buku fisik mulai dicetak setelah pembayaran dikonfirmasi (lead time{" "}
                {state.settings.leadTimeCetak}).
              </p>
            </div>
          </aside>

          <section aria-label="Daftar buku">
            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{filteredBooks.length}</span> buku
                ditemukan
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <label className="relative block sm:w-64">
                  <span className="sr-only">Cari judul atau penulis</span>
                  <Search
                    className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Cari judul atau penulis"
                    className="h-11 pl-9"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <span className="whitespace-nowrap text-muted-foreground">Urutkan</span>
                  <select
                    className="h-11 min-w-36 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={sort}
                    onChange={(event) => setSort(event.target.value)}
                    aria-label="Urutkan buku"
                  >
                    <option>Terbaru</option>
                    <option>Terlaris</option>
                    <option>Harga terendah</option>
                  </select>
                </label>
              </div>
            </div>

            {filteredBooks.length ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 pt-6 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
                {filteredBooks.map((book) => (
                  <BookCard key={book.slug} book={book} />
                ))}
              </div>
            ) : (
              <div className="border-b border-border py-20 text-center">
                <Search className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
                <h2 className="mt-4 text-lg font-semibold">Tidak ada buku untuk filter ini</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ubah kata pencarian, kategori, atau format.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-5 h-11"
                  onClick={resetFilters}
                >
                  Hapus semua filter
                </Button>
              </div>
            )}
          </section>
        </div>
      </main>
    </StorefrontShell>
  );
}
