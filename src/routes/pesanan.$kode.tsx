import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Library as LibraryIcon,
  PackageCheck,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/storefront-shell";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { TimelineTahap } from "@/components/timeline-tahap";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getAdminOrder, orderStatusLabel, type AdminOrder } from "@/lib/admin-data";
import { books, formatRupiah } from "@/lib/publishing-data";
import type { Tahap } from "@/lib/author-data";

export const Route = createFileRoute("/pesanan/$kode")({
  head: () => ({
    meta: [
      { title: "Detail Pesanan — Ruang Naskah" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Detail Pesanan — Ruang Naskah" },
      {
        property: "og:description",
        content: "Pantau status pesanan Anda dari pembayaran sampai selesai.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderDetailPage,
});

function timelineFor(order: AdminOrder): Tahap[] {
  const labels = ["Dibayar", "Dicetak", "Dikemas", "Dikirim", "Selesai"];
  const reached: Record<string, number> = {
    menunggu_pembayaran: -1,
    menunggu_verifikasi: -1,
    dibayar: 0,
    diproses_cetak: 1,
    dikemas: 2,
    dikirim: 3,
    selesai: 4,
    direfund: -1,
    dibatalkan: -1,
  };
  const index = reached[order.status] ?? -1;
  return labels.map((label, i) => {
    const meta =
      i === index && order.status === "selesai"
        ? "Pesanan selesai"
        : i === 3 && order.resi
          ? `Resi ${order.resi}`
          : i === 4
            ? "Sampai tujuan / dikonfirmasi pembaca"
            : undefined;
    return {
      label,
      state: i < index ? "selesai" : i === index ? "aktif" : "menunggu",
      ...(meta ? { meta } : {}),
    } satisfies Tahap;
  });
}

function OrderDetailPage() {
  const { kode } = Route.useParams();
  const order = getAdminOrder(kode);
  const [status, setStatus] = useState(order?.status);

  if (!order || order.buyer.name !== "Dewi Anggraini") {
    return (
      <StorefrontShell activePath="/pesanan">
        <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            icon={PackageCheck}
            title="Pesanan tidak ditemukan"
            description="Kode pesanan tidak terdaftar pada akun Anda."
            action={
              <Button asChild className="h-11">
                <Link to="/pesanan">Kembali ke daftar pesanan</Link>
              </Button>
            }
          />
        </main>
      </StorefrontShell>
    );
  }

  const currentStatus = status ?? order.status;
  const digitalItems = order.items.filter((item) => item.jenis === "digital");

  return (
    <StorefrontShell activePath="/pesanan">
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Link
          to="/pesanan"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Kembali ke daftar pesanan
        </Link>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold sm:text-3xl">{order.code}</h1>
          <StatusBadge status={orderStatusLabel[currentStatus]} />
          <span className="text-sm text-muted-foreground">
            Dibuat{" "}
            {new Date(order.date).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
        </div>

        <section
          aria-label="Timeline status"
          className="mt-8 border border-border bg-background p-5"
        >
          <h2 className="font-semibold">Status pesanan</h2>
          <div className="mt-5">
            <TimelineTahap stages={timelineFor({ ...order, status: currentStatus })} />
          </div>
          {currentStatus === "menunggu_verifikasi" && order.payment && (
            <p className="mt-4 rounded-md bg-warning/10 p-3 text-sm leading-6 text-warning">
              Bukti transfer diupload {order.payment.uploadedAt} — admin memverifikasi maksimal 24
              jam. Setelah lunas, item digital langsung aktif dan buku cetak mulai diproses.
            </p>
          )}
          {currentStatus === "dikirim" && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md bg-info-soft p-3.5 text-sm text-info-foreground">
              <Truck className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">
                Paket dalam perjalanan via {order.courier} — resi{" "}
                <span className="font-semibold">{order.resi}</span>
              </span>
              {order.trackingUrl && (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold underline"
                >
                  Lacak paket <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
              <Button
                size="sm"
                className="h-10"
                onClick={() => {
                  setStatus("selesai");
                  toast.success("Terima kasih!", {
                    description: "Pesanan ditandai selesai — paket telah Anda terima.",
                  });
                }}
              >
                <PackageCheck aria-hidden="true" /> Konfirmasi terima
              </Button>
            </div>
          )}
        </section>

        <section aria-label="Item pesanan" className="mt-5 border border-border bg-background">
          <h2 className="border-b border-border px-5 py-3.5 font-semibold">Item pesanan</h2>
          <ul className="divide-y divide-border">
            {order.items.map((item) => {
              const book = books.find((entry) => entry.title === item.title);
              return (
                <li
                  key={`${item.title}-${item.format}`}
                  className="flex items-center gap-4 px-5 py-4"
                >
                  <img
                    src={book?.cover}
                    alt={`Sampul ${item.title}`}
                    className="size-14 shrink-0 border border-border object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Format {item.format} ·{" "}
                      {item.jenis === "fisik" ? "Dikirim via kurir" : "Digital ber-watermark"} ×{" "}
                      {item.qty}
                    </p>
                    {item.license && currentStatus === "selesai" && (
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        Lisensi: <StatusBadge status={item.license.status} /> · sisa kuota{" "}
                        {item.license.quotaLeft}×
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 font-semibold">{formatRupiah(item.price * item.qty)}</p>
                </li>
              );
            })}
          </ul>
          {digitalItems.length > 0 && currentStatus === "selesai" && (
            <div className="border-t border-border px-5 py-4">
              <Button asChild variant="outline" className="h-11">
                <Link to="/library">
                  <LibraryIcon aria-hidden="true" /> Buka Library Digital
                </Link>
              </Button>
            </div>
          )}
        </section>

        <section aria-label="Rincian biaya" className="mt-5 border border-border bg-background p-5">
          <h2 className="font-semibold">Rincian biaya</h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{formatRupiah(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                Ongkir {order.courier ? `(${order.courier})` : ""}
              </dt>
              <dd>{order.shipping ? formatRupiah(order.shipping) : "Gratis (digital)"}</dd>
            </div>
            <Separator />
            <div className="flex justify-between gap-3 text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatRupiah(order.total)}</dd>
            </div>
          </dl>
          {order.refund && (
            <p className="mt-4 rounded-md bg-danger/10 p-3 text-sm leading-6 text-danger">
              Refund {formatRupiah(order.refund.amount)} — {order.refund.reason} Status:{" "}
              {order.refund.status}.
            </p>
          )}
        </section>

        {order.address && (
          <section
            aria-label="Alamat pengiriman"
            className="mt-5 border border-border bg-background p-5"
          >
            <h2 className="font-semibold">Alamat pengiriman</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {order.buyer.name} · {order.buyer.phone}
              <br />
              {order.address.full}, {order.address.kecamatan}, {order.address.kota}{" "}
              {order.address.postal}
            </p>
          </section>
        )}
      </main>
    </StorefrontShell>
  );
}
