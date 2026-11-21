import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Download, FileText, Library as LibraryIcon, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/storefront-shell";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { libraryItems } from "@/lib/publishing-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "Library Digital — Ruang Naskah" },
      {
        name: "description",
        content: "Unduh ulang buku digital yang telah Anda beli, lengkap dengan kuota unduhan.",
      },
      { property: "og:title", content: "Library Digital — Ruang Naskah" },
      { property: "og:description", content: "Unduh ulang buku digital yang telah Anda beli." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LibraryPage,
});

function LibraryPage() {
  const [quotaState, setQuotaState] = useState(() =>
    Object.fromEntries(libraryItems.map((item) => [item.slug, item.quotaLeft])),
  );
  const [resetRequested, setResetRequested] = useState<string[]>([]);

  const requestReset = (slug: string, title: string) => {
    setResetRequested((current) => [...current, slug]);
    toast.success("Permintaan reset kuota terkirim", {
      description: `Permintaan untuk "${title}" masuk antrean admin — kuota dipulihkan maks. 24 jam.`,
    });
  };

  return (
    <StorefrontShell activePath="/library">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <h1 className="text-2xl font-semibold sm:text-3xl">Library Digital</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Buku digital yang Anda beli tersimpan di sini. Setiap file diberi watermark{" "}
          <span className="font-medium text-foreground">Dewi Anggraini · dewi.a@mail.com</span> —
          khusus untuk akun Anda.
        </p>

        {libraryItems.length === 0 ? (
          <EmptyState
            className="mt-8"
            icon={LibraryIcon}
            title="Buku digital yang Anda beli akan muncul di sini"
            description="Lisensi aktif otomatis setelah pembayaran pesanan terverifikasi."
            action={
              <Button asChild className="h-11">
                <Link to="/katalog">Jelajahi katalog</Link>
              </Button>
            }
          />
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {libraryItems.map((item) => {
              const quota = quotaState[item.slug] ?? 0;
              const requested = resetRequested.includes(item.slug);
              return (
                <article
                  key={item.slug}
                  className="flex gap-4 border border-border bg-background p-4"
                >
                  <img
                    src={item.cover}
                    alt={`Sampul ${item.title}`}
                    className="size-24 shrink-0 border border-border object-cover sm:size-28"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <h2 className="line-clamp-2 font-semibold leading-6">{item.title}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">{item.author}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {item.formats.map((format) => (
                        <Badge key={format} variant="secondary" className="font-normal">
                          {format}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Lisensi aktif · {item.licensedAt}
                    </p>

                    <div className="mt-auto pt-3">
                      {quota > 0 ? (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button className="h-11 w-full">
                              <Download aria-hidden="true" /> Download
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-md">
                            <DialogHeader>
                              <DialogTitle>Unduh {item.title}</DialogTitle>
                              <DialogDescription>
                                Sisa kuota unduh:{" "}
                                <span className="font-semibold text-foreground">{quota}× lagi</span>{" "}
                                (kuota per lisensi 3×).
                              </DialogDescription>
                            </DialogHeader>
                            <div className="flex gap-3">
                              {item.formats.map((format) => (
                                <Button
                                  key={format}
                                  variant="outline"
                                  className="h-12 flex-1"
                                  onClick={() => {
                                    setQuotaState((state) => ({
                                      ...state,
                                      [item.slug]: Math.max(0, (state[item.slug] ?? 0) - 1),
                                    }));
                                    toast.success(`Unduhan ${format} dimulai`, {
                                      description: "File ber-watermark nama & email akun Anda.",
                                    });
                                  }}
                                >
                                  <FileText aria-hidden="true" /> {format}
                                </Button>
                              ))}
                            </div>
                            <p className="flex gap-2 rounded-md bg-info-soft p-3 text-sm leading-6 text-info-foreground">
                              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                              Setiap halaman diberi watermark nama dan email Anda. File tidak untuk
                              didistribusikan ulang.
                            </p>
                            <DialogFooter>
                              <DialogClose asChild>
                                <Button variant="secondary" className="h-11 w-full sm:w-auto">
                                  Tutup
                                </Button>
                              </DialogClose>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      ) : requested ? (
                        <p
                          className={cn(
                            "flex items-center justify-center gap-2 rounded-md bg-info-soft px-3 py-3 text-sm font-medium text-info-foreground",
                          )}
                        >
                          <BookOpen className="size-4" aria-hidden="true" /> Permintaan reset
                          dikirim — menunggu admin
                        </p>
                      ) : (
                        <Button
                          variant="outline"
                          className="h-11 w-full border-warning/40 text-warning hover:bg-warning/10"
                          onClick={() => requestReset(item.slug, item.title)}
                        >
                          Minta reset kuota
                        </Button>
                      )}
                      {quota > 0 && (
                        <p className="mt-2 text-center text-xs text-muted-foreground">
                          Sisa kuota:{" "}
                          <span className="font-semibold text-foreground">{quota}× lagi</span>
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </StorefrontShell>
  );
}
