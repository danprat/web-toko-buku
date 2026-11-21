import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRupiah, type Book } from "@/lib/publishing-data";

export function BookCard({ book }: { book: Book }) {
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
          {book.highlight && (
            <Badge className="absolute left-3 top-3 bg-background/95 text-foreground">
              {book.highlight}
            </Badge>
          )}
        </div>
        <div className="pt-3">
          <div className="flex flex-wrap gap-1.5">
            {book.format.map((format) => (
              <Badge key={format} variant="secondary" className="font-normal">
                {format}
              </Badge>
            ))}
          </div>
          <h3 className="mt-2 line-clamp-2 min-h-12 text-base font-semibold leading-6 group-hover:text-primary">
            {book.title}
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{book.author}</p>
          <p className="mt-3 font-semibold">Mulai {formatRupiah(book.price)}</p>
        </div>
      </Link>
      <Button asChild variant="outline" className="mt-3 h-11 w-full">
        <Link to="/buku/$slug" params={{ slug: book.slug }}>
          Lihat detail <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </article>
  );
}
