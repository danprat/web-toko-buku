import { requireLogin } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Download, FileText, Library as LibraryIcon, Lock } from "lucide-react";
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
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/library")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
  head: () => ({
    meta: [
      { title: "Library Digital — Ruang Naskah" },
      {
        name: "description",
        content:
          "Akses dan unduh ulang koleksi buku digital PDF dan EPUB yang telah Anda beli di Ruang Naskah — setiap berkas membawa kode lisensi dan nama pemiliknya.",
      },
      { property: "og:title", content: "Library Digital — Ruang Naskah" },
      {
        property: "og:description",
        content:
          "Akses dan unduh ulang koleksi buku digital PDF dan EPUB yang telah Anda beli di Ruang Naskah — setiap berkas membawa kode lisensi dan nama pemiliknya.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LibraryPage,
});

function LibraryPage() {
  const { state, downloadLicense, requestQuotaReset } = useAppStore();

  // Bundle pembaca dari server sudah terfilter per sesi.
  const myLicenses = state.licenses.filter((lic) => lic.active);

  return (
    <StorefrontShell activePath="/library">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <h1 className="text-2xl font-semibold sm:text-3xl">Library Digital</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Setiap format digital memiliki lisensi dan kuota unduh sendiri (
          {state.settings.maxDownloadDigital}× per format). Berkas yang Anda unduh diberi nama{" "}
          <span className="font-medium text-foreground">
            judul · kode lisensi · {state.user?.nama}
          </span>{" "}
          — sehingga jejak kepemilikan selalu terbawa.
        </p>

        {myLicenses.length === 0 ? (
          <EmptyState
            className="mt-8"
            icon={LibraryIcon}
            title="Buku digital yang Anda beli akan muncul di sini"
            description="Lisensi aktif otomatis segera setelah pembayaran pesanan terverifikasi."
            action={
              <Button asChild className="h-11">
                <Link to="/katalog">Jelajahi katalog</Link>
              </Button>
            }
          />
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myLicenses.map((lic) => (
              <article key={lic.id} className="flex gap-4 border border-border bg-background p-4">
                <img
                  src={lic.cover}
                  alt={`Sampul ${lic.title}`}
                  className="size-24 shrink-0 border border-border object-cover sm:size-28"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <h2 className="line-clamp-2 font-semibold leading-6">{lic.title}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{lic.author}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="font-normal">
                      {lic.format}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">{lic.id}</span>
                    <Badge
                      variant="outline"
                      className="border-info-foreground/30 bg-info-soft font-normal text-info-foreground"
                      title="Berkas unduhan diberi nama dengan kode lisensi dan nama Anda"
                    >
                      <Lock className="mr-1 size-3" aria-hidden="true" /> Kode lisensi
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Order{" "}
                    <Link
                      to="/pesanan/$kode"
                      params={{ kode: lic.orderCode }}
                      className="text-primary hover:underline"
                    >
                      {lic.orderCode}
                    </Link>{" "}
                    · {lic.licensedAt}
                  </p>

                  <div className="mt-auto pt-3">
                    {lic.quotaLeft > 0 ? (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button className="h-11 w-full">
                            <Download aria-hidden="true" /> Download {lic.format}
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader>
                            <DialogTitle>
                              Unduh {lic.title} ({lic.format})
                            </DialogTitle>
                            <DialogDescription>
                              Sisa kuota unduh format {lic.format}:{" "}
                              <span className="font-semibold text-foreground">
                                {lic.quotaLeft}× lagi
                              </span>{" "}
                              (maks. {lic.maxQuota}× per lisensi).
                            </DialogDescription>
                          </DialogHeader>
                          <Button
                            className="h-12 w-full"
                            disabled={lic.quotaLeft <= 0}
                            onClick={() => {
                              void downloadLicense(lic.id).then((res) => {
                                if (res.ok) {
                                  toast.success(`Unduhan ${lic.format} dimulai`, {
                                    description: `Berkas atas nama ${state.user?.nama ?? "Anda"} · sisa kuota ${res.quotaLeft}×.`,
                                  });
                                } else {
                                  toast.error(res.message ?? "Kuota unduh habis");
                                }
                              });
                            }}
                          >
                            <FileText aria-hidden="true" /> Konfirmasi &amp; Unduh {lic.format}
                          </Button>
                          <p className="flex gap-2 rounded-md bg-info-soft p-3 text-sm leading-6 text-info-foreground">
                            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            Berkas ini diberi nama dengan kode lisensi dan nama Anda (
                            {state.user?.nama}). Mohon tidak mendistribusikan ulang.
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
                    ) : lic.resetRequested ? (
                      <p
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-md bg-info-soft px-3 py-3 text-xs font-medium text-info-foreground",
                        )}
                      >
                        <BookOpen className="size-4 shrink-0" aria-hidden="true" /> Permintaan reset
                        terkirim — menunggu admin
                      </p>
                    ) : (
                      <Button
                        variant="outline"
                        className="h-11 w-full border-warning/40 text-warning hover:bg-warning/10"
                        onClick={async () => {
                          const res = await requestQuotaReset(lic.id);
                          if (!res.ok) {
                            toast.error(res.message);
                            return;
                          }
                          toast.success("Permintaan reset kuota terkirim", {
                            description: `Tiket reset untuk "${lic.title} (${lic.format})" masuk antrean admin.`,
                          });
                        }}
                      >
                        Minta reset kuota
                      </Button>
                    )}
                    {lic.quotaLeft > 0 && (
                      <p className="mt-2 text-center text-xs text-muted-foreground">
                        Sisa kuota:{" "}
                        <span className="font-semibold text-foreground">{lic.quotaLeft}× lagi</span>
                      </p>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </StorefrontShell>
  );
}
