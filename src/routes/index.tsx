import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Check, Clock3, PenLine, Sparkles } from "lucide-react";
import { useState } from "react";

import { BookCard } from "@/components/book-card";
import { StorefrontShell } from "@/components/storefront-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getLowestActivePrice,
  isBookPubliclyViewable,
  isBookPurchasable,
} from "@/lib/domain/state-machine";
import { BOOK_CATEGORIES, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ruang Naskah — Toko Buku & Penerbitan Independen Indonesia" },
      {
        name: "description",
        content:
          "Jelajahi buku cetak print-on-demand dan e-book PDF/EPUB karya penulis independen Indonesia, atau terbitkan naskah Anda bersama Ruang Naskah lengkap dengan ISBN resmi Perpusnas RI dan royalti transparan.",
      },
      {
        property: "og:title",
        content: "Ruang Naskah — Toko Buku & Penerbitan Independen Indonesia",
      },
      {
        property: "og:description",
        content:
          "Jelajahi buku cetak print-on-demand dan e-book PDF/EPUB karya penulis independen Indonesia, atau terbitkan naskah Anda bersama Ruang Naskah lengkap dengan ISBN resmi Perpusnas RI dan royalti transparan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "Ruang Naskah — Toko Buku & Penerbitan Independen Indonesia",
      },
      {
        name: "twitter:description",
        content:
          "Buku cetak print-on-demand, e-book PDF/EPUB, dan layanan penerbitan independen dengan ISBN resmi Perpusnas RI.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { state } = useAppStore();
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  const publicBooks = state.books.filter(isBookPubliclyViewable);
  const purchasableBooks = state.books.filter(isBookPurchasable);
  const visibleBooks = publicBooks.filter((book) =>
    `${book.title} ${book.author} ${book.category}`.toLowerCase().includes(search.toLowerCase()),
  );
  const featured = purchasableBooks.find((b) => b.slug === "fiksi-fajar") ?? purchasableBooks[0];

  return (
    <StorefrontShell activePath="/" onSearch={setSearch}>
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 pb-14 pt-10 sm:px-6 sm:pb-20 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-16">
          <div className="max-w-2xl">
            <Badge
              variant="secondary"
              className="gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
            >
              <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
              Toko buku &amp; penerbitan independen
            </Badge>
            <h1 className="mt-6 text-4xl font-semibold leading-tight sm:text-5xl lg:text-6xl">
              {state.settings.brandName}
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-8 text-muted-foreground sm:text-xl">
              Ruang untuk cerita tumbuh, diterbitkan dengan baik, dan menemukan pembacanya.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 justify-between px-5 sm:justify-center">
                <Link to="/jasa-penerbitan">
                  Mulai terbitkan buku <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 px-5">
                <Link to="/katalog">
                  Jelajahi katalog <BookOpen aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <Check className="size-4 text-success" aria-hidden="true" /> ISBN resmi
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="size-4 text-success" aria-hidden="true" /> Royalti transparan
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="size-4 text-success" aria-hidden="true" /> Cetak sesuai pesanan
              </span>
            </div>
          </div>
          {featured && (
            <div className="relative mx-auto w-full max-w-xl">
              <div className="absolute -left-2 top-8 h-4/5 w-4/5 rounded-xl bg-info-soft sm:-left-5" />
              <Link
                to="/buku/$slug"
                params={{ slug: featured.slug }}
                className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Lihat detail ${featured.title}`}
              >
                <img
                  src={featured.cover}
                  alt={`Ilustrasi sampul ${featured.title}, buku pilihan ${state.settings.brandName}`}
                  className="relative ml-auto aspect-[4/3] w-[88%] rounded-lg object-cover shadow-sm sm:aspect-[5/3]"
                />
                <div className="absolute bottom-4 left-0 max-w-[16rem] border border-border bg-background p-4 transition-colors hover:border-primary sm:bottom-8 sm:left-2">
                  <span className="text-xs font-semibold uppercase text-primary">
                    Cerita pilihan bulan ini
                  </span>
                  <p className="mt-1 font-semibold">{featured.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {featured.author} · mulai {formatRupiah(getLowestActivePrice(featured))}
                  </p>
                </div>
              </Link>
            </div>
          )}
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-primary">Terbit bersama kami</p>
                <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
                  Paket penerbitan yang jelas
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  Pilih dukungan yang sesuai dengan kebutuhan naskah Anda.
                </p>
              </div>
              <Button asChild variant="ghost" className="h-11 px-3">
                <Link to="/jasa-penerbitan">
                  Lihat semua paket <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <div
              className={`mt-7 grid gap-4 ${
                state.settings.packages.length === 1
                  ? "mx-auto max-w-lg md:grid-cols-1"
                  : state.settings.packages.length === 2
                    ? "mx-auto max-w-4xl md:grid-cols-2"
                    : "md:grid-cols-3"
              }`}
            >
              {state.settings.packages.map((plan) => (
                <article
                  key={plan.name}
                  className={`relative border bg-background p-5 sm:p-6 ${plan.popular ? "border-primary" : "border-border"}`}
                >
                  {plan.popular && <Badge className="absolute -top-3 left-5">Paling dipilih</Badge>}
                  <p className="text-sm font-medium text-muted-foreground">{plan.name}</p>
                  <p className="mt-2 text-2xl font-semibold">{formatRupiah(plan.price)}</p>
                  <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">
                    {plan.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-sm">
                    <span>Termasuk {plan.exemplarCopies} eksemplar cetak</span>
                    <Link
                      to="/penulis/pengajuan"
                      search={{ paket: plan.name }}
                      className="font-semibold text-primary hover:underline"
                    >
                      Pilih
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-primary">Dari penulis Indonesia</p>
              <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
                {search ? `Hasil pencarian “${search}”` : "Buku baru untuk Anda"}
              </h2>
            </div>
            <Button asChild variant="ghost" className="h-11 px-3">
              <Link to="/katalog">
                Lihat katalog <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          {visibleBooks.length ? (
            <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
              {visibleBooks.map((book) => (
                <BookCard key={book.slug} book={book} />
              ))}
            </div>
          ) : (
            <div className="mt-7 border border-dashed border-border px-6 py-12 text-center">
              <BookOpen className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">Buku belum ditemukan</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Coba kata kunci lain atau lihat semua bacaan.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4 h-11"
                onClick={() => setSearch("")}
              >
                Hapus pencarian
              </Button>
            </div>
          )}
        </section>

        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8 lg:py-14">
            <div className="max-w-2xl">
              <Badge
                variant="secondary"
                className="bg-primary-foreground/15 text-primary-foreground"
              >
                Untuk penulis
              </Badge>
              <h2 className="mt-4 text-2xl font-semibold sm:text-3xl">
                Naskah Anda pantas sampai ke tangan pembaca.
              </h2>
              <p className="mt-3 max-w-xl leading-7 text-primary-foreground/80">
                Dapatkan pendampingan produksi, pantau setiap tahap, dan lihat royalti dalam satu
                ruang kerja.
              </p>
            </div>
            <Button asChild variant="secondary" className="h-12 shrink-0 px-5">
              <Link to="/penulis">
                Masuk ke ruang penulis <PenLine aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-primary">Bacaan pilihan</p>
              <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
                Temukan cerita yang terasa dekat
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <Clock3 className="size-4" aria-hidden="true" /> Dibaca pelan-pelan, disimpan lama
            </span>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {BOOK_CATEGORIES.map((category) => (
              <Button
                key={category}
                type="button"
                variant="outline"
                className="h-10 rounded-full"
                onClick={() => navigate({ to: "/katalog", search: { kategori: category } })}
              >
                {category}
              </Button>
            ))}
          </div>
        </section>
      </main>
    </StorefrontShell>
  );
}
