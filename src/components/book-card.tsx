import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getActiveFormats, getLowestActivePrice } from "@/lib/domain/state-machine";
import { formatRupiah, type Book } from "@/lib/publishing-data";

export function BookCard({ book }: { book: Book }) {
  const isPrepublish = book.status === "pra_terbit";
  const activeFormats = getActiveFormats(book);
  const displayFormats = isPrepublish
    ? (book.plannedFormats ?? book.formats.map((f) => f.name))
    : activeFormats.map((f) => f.name);
  const lowestPrice = getLowestActivePrice(book);

  return (
    <article className="group min-w-0">
      <Link
        to="/buku/$slug"
        params={{ slug: book.slug }}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Lihat detail buku ${book.title}`}
      >
        <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-muted">
          <img
            src={book.cover}
            alt={`Sampul buku ${book.title}`}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {isPrepublish ? (
            <Badge className="absolute left-3 top-3 bg-info-soft text-info-foreground">
              Proses Pengajuan ISBN
            </Badge>
          ) : (
            book.highlight && (
              <Badge className="absolute left-3 top-3 bg-background/95 text-foreground">
                {book.highlight}
              </Badge>
            )
          )}
        </div>
        <div className="pt-3">
          <div className="flex flex-wrap gap-1.5">
            {displayFormats.map((format) => (
              <Badge key={format} variant="secondary" className="font-normal">
                {format}
              </Badge>
            ))}
          </div>
          <h3 className="mt-2 line-clamp-2 min-h-12 text-base font-semibold leading-6 group-hover:text-primary">
            {book.title}
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{book.author}</p>
          {isPrepublish ? (
            <div className="mt-3 space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-info-foreground">
                <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                Proses pengajuan ISBN · Belum bisa dibeli
              </p>
              {lowestPrice > 0 && (
                <p className="text-xs text-muted-foreground">
                  Estimasi mulai {formatRupiah(lowestPrice)}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-3 font-semibold">Mulai {formatRupiah(lowestPrice)}</p>
          )}
        </div>
      </Link>
      <Button asChild variant="outline" className="mt-3 h-11 w-full">
        <Link to="/buku/$slug" params={{ slug: book.slug }}>
          {isPrepublish ? "Lihat info buku" : "Lihat detail"} <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </article>
  );
}
