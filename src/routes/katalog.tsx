import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";

import { BookCard } from "@/components/book-card";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { books } from "@/lib/publishing-data";

export const Route = createFileRoute("/katalog")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["kategori"] === "string" ? { kategori: search["kategori"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Katalog Buku — Ruang Naskah" },
      {
        name: "description",
        content: "Jelajahi buku cetak, PDF, dan EPUB karya penulis Indonesia.",
      },
      { property: "og:title", content: "Katalog Buku — Ruang Naskah" },
      {
        property: "og:description",
        content: "Jelajahi buku cetak, PDF, dan EPUB karya penulis Indonesia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CatalogPage,
});

function CatalogPage() {
  const { kategori: kategoriParam } = Route.useSearch();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(kategoriParam ?? "Semua");
  const [format, setFormat] = useState("Semua format");
  const [sort, setSort] = useState("Terbaru");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const categories = ["Semua", "Fiksi", "Nonfiksi", "Puisi"];
  const formats = ["Semua format", "Cetak", "PDF", "EPUB"];

  const changeCategory = (item: string) => {
    setCategory(item);
    navigate({ to: "/katalog", search: item === "Semua" ? {} : { kategori: item }, replace: true });
  };

  const filteredBooks = useMemo(() => {
    const filtered = books.filter((book) => {
      const matchesQuery = `${book.title} ${book.author}`
        .toLowerCase()
        .includes(query.toLowerCase());
      return (
        matchesQuery &&
        (category === "Semua" || book.category === category) &&
        (format === "Semua format" || book.format.includes(format))
      );
    });
    return sort === "Harga terendah" ? [...filtered].sort((a, b) => a.price - b.price) : filtered;
  }, [category, format, query, sort]);

  const resetFilters = () => {
    setQuery("");
    setCategory("Semua");
    setFormat("Semua format");
    setSort("Terbaru");
    navigate({ to: "/katalog", search: {}, replace: true });
  };

  return (
    <StorefrontShell activePath="/katalog" onSearch={setQuery}>
      <main className="mx-auto min-h-[65vh] max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-primary">Katalog Ruang Naskah</p>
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
            <div className="mt-6 rounded-md bg-info-soft p-4 text-sm">
              <p className="font-semibold text-info-foreground">Cetak sesuai pesanan</p>
              <p className="mt-1 leading-5 text-muted-foreground">
                Buku fisik mulai dicetak setelah pembayaran dikonfirmasi.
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
                  <BookCard key={book.title} book={book} />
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
