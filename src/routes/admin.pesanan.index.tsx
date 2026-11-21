import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";
import { useState } from "react";

import { AdminShell } from "@/components/admin-shell";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminOrders, orderStatusLabel, type OrderStatus } from "@/lib/admin-data";
import { formatDate, formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/pesanan/")({
  head: () => ({
    meta: [
      { title: "Pesanan — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Pesanan — Panel Admin" },
      { property: "og:description", content: "Order POD, pengiriman, dan komplain pembaca." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminOrdersPage,
});

const statusFilters: Array<{ label: string; value: OrderStatus | "Semua" }> = [
  { label: "Semua", value: "Semua" },
  { label: "Menunggu Verifikasi", value: "menunggu_verifikasi" },
  { label: "Dibayar", value: "dibayar" },
  { label: "Diproses Cetak", value: "diproses_cetak" },
  { label: "Dikemas", value: "dikemas" },
  { label: "Dikirim", value: "dikirim" },
  { label: "Selesai", value: "selesai" },
  { label: "Refund", value: "direfund" },
];

function AdminOrdersPage() {
  const [status, setStatus] = useState<OrderStatus | "Semua">("Semua");
  const [query, setQuery] = useState("");

  const orders = adminOrders.filter((order) => {
    const matchStatus = status === "Semua" || order.status === status;
    const matchQuery = `${order.code} ${order.buyer.name}`
      .toLowerCase()
      .includes(query.toLowerCase());
    return matchStatus && matchQuery;
  });

  return (
    <AdminShell title="Pesanan">
      <p className="text-sm text-muted-foreground">
        Alur POD: dibayar → diproses cetak → dikemas → dikirim → selesai. Item digital aktif sejak
        dibayar.
      </p>

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" aria-label="Filter status pesanan">
          {statusFilters.map((item) => (
            <Button
              key={item.label}
              type="button"
              size="sm"
              variant={status === item.value ? "default" : "outline"}
              className="h-9"
              onClick={() => setStatus(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <label className="relative block lg:w-72">
          <span className="sr-only">Cari kode pesanan atau pembeli</span>
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari kode / pembeli"
            className="h-10 pl-9"
          />
        </label>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={Search}
          title="Tidak ada pesanan untuk filter ini"
          description="Ubah filter status atau kata pencarian."
          action={
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setStatus("Semua");
                setQuery("");
              }}
            >
              Reset filter
            </Button>
          }
        />
      ) : (
        <div className="mt-6 overflow-x-auto border border-border bg-background">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-left">
                <th className="px-4 py-3 font-medium text-muted-foreground">Kode</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Tanggal</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Pembeli</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Item</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Total</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => (
                <tr key={order.code} className="h-11 hover:bg-surface/60">
                  <td className="whitespace-nowrap px-4 py-2 font-medium">
                    {order.code}
                    {order.jenis === "eksemplar_penulis" && (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        Eksemplar penulis
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                    {formatDate(order.date)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2">{order.buyer.name}</td>
                  <td className="max-w-56 truncate px-4 py-2 text-muted-foreground">
                    {order.items
                      .map((item) => `${item.title} (${item.format}) ×${item.qty}`)
                      .join(", ")}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 tabular-nums">
                    {formatRupiah(order.total)}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={orderStatusLabel[order.status]} />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button asChild size="sm" variant="outline" className="h-9">
                      <Link to="/admin/pesanan/$kode" params={{ kode: order.code }}>
                        Detail <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Menampilkan {orders.length} dari {adminOrders.length} pesanan — pagination 25/baris (data
        pratinjau).
      </p>
    </AdminShell>
  );
}
