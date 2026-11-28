import { requireLogin } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Package, ReceiptText } from "lucide-react";

import { StorefrontShell } from "@/components/storefront-shell";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { orderStatusLabel } from "@/lib/admin-data";
import { hasDigitalLicenseActive } from "@/lib/domain/state-machine";
import { formatDate, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/pesanan/")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
  head: () => ({
    meta: [
      { title: "Pesanan Saya — Ruang Naskah" },
      {
        name: "description",
        content:
          "Pantau riwayat pembelian, verifikasi transfer, proses cetak POD, dan resi pengiriman buku Anda di Ruang Naskah.",
      },
      { property: "og:title", content: "Pesanan Saya — Ruang Naskah" },
      {
        property: "og:description",
        content:
          "Pantau riwayat pembelian, verifikasi transfer, proses cetak POD, dan resi pengiriman buku Anda di Ruang Naskah.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderListPage,
});

function OrderListPage() {
  const { state } = useAppStore();
  // Bundle pembaca dari server sudah terfilter per sesi.
  const readerOrders = state.orders.filter((order) => order.jenis === "pembaca");

  return (
    <StorefrontShell activePath="/pesanan">
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <h1 className="text-2xl font-semibold sm:text-3xl">Pesanan Saya</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Status pesanan untuk{" "}
          <span className="font-medium text-foreground">{state.user?.nama ?? ""}</span> diperbarui
          otomatis — dari verifikasi transfer sampai pengiriman.
        </p>

        {readerOrders.length === 0 ? (
          <EmptyState
            className="mt-8"
            icon={Package}
            title="Belum ada pesanan"
            description="Pesanan buku cetak dan digital Anda akan tampil di sini."
            action={
              <Button asChild className="h-11">
                <Link to="/katalog">Mulai belanja</Link>
              </Button>
            }
          />
        ) : (
          <ul className="mt-8 space-y-4">
            {readerOrders.map((order) => (
              <li key={order.code}>
                <Link
                  to="/pesanan/$kode"
                  params={{ kode: order.code }}
                  className="block border border-border bg-background p-4 transition-colors hover:border-primary/50 sm:p-5"
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="font-semibold">{order.code}</span>
                    <span className="text-sm text-muted-foreground">{formatDate(order.date)}</span>
                    <StatusBadge status={orderStatusLabel[order.status]} className="ml-auto" />
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex -space-x-3">
                      {order.items.slice(0, 3).map((item) => {
                        const book = state.books.find((entry) => entry.slug === item.slug);
                        return (
                          <img
                            key={item.id}
                            src={book?.cover}
                            alt={`Sampul ${item.title}`}
                            className="size-12 border-2 border-background object-cover"
                          />
                        );
                      })}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        {order.items
                          .map((item) => `${item.title} (${item.format}) ×${item.qty}`)
                          .join(", ")}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {order.status === "menunggu_pembayaran" && order.lastRejectReason
                          ? `Bukti ditolak (${order.rejectCount}/2) — klik untuk upload ulang`
                          : order.items.some((item) => item.jenis === "digital")
                            ? hasDigitalLicenseActive(order.status)
                              ? "Lisensi digital sudah aktif di Library Digital"
                              : "Termasuk buku digital — aktif setelah pembayaran terverifikasi"
                            : "Pengiriman cetak (POD)"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatRupiah(order.total)}</p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        <ReceiptText className="size-3.5" aria-hidden="true" /> Detail
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </p>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </StorefrontShell>
  );
}
