import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Download, Printer, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orderStatusLabel, type OrderStatus } from "@/lib/admin-data";
import { downloadBerkas } from "@/lib/download-berkas";
import { formatDate, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/pesanan/")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  head: () => ({
    meta: [
      { title: "Pesanan — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Pesanan — Panel Admin" },
      { property: "og:description", content: "Order POD, worklist cetak, dan komplain pembaca." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminOrdersPage,
});

const statusFilters: Array<{ label: string; value: OrderStatus | "Semua" }> = [
  { label: "Semua", value: "Semua" },
  { label: "Menunggu Bayar", value: "menunggu_pembayaran" },
  { label: "Menunggu Verifikasi", value: "menunggu_verifikasi" },
  { label: "Dibayar", value: "dibayar" },
  { label: "Diproses Cetak", value: "diproses_cetak" },
  { label: "Dikemas", value: "dikemas" },
  { label: "Dikirim", value: "dikirim" },
  { label: "Selesai", value: "selesai" },
  { label: "Refund Sebagian", value: "direfund_sebagian" },
  { label: "Refund", value: "direfund" },
  { label: "Dibatalkan", value: "dibatalkan" },
];

function AdminOrdersPage() {
  const { state, toggleOrderItemPrinted } = useAppStore();
  const [status, setStatus] = useState<OrderStatus | "Semua">("Semua");
  const [query, setQuery] = useState("");

  const orders = state.orders.filter((order) => {
    const matchStatus = status === "Semua" || order.status === status;
    const matchQuery = `${order.code} ${order.buyer.name}`
      .toLowerCase()
      .includes(query.toLowerCase());
    return matchStatus && matchQuery;
  });

  // Worklist percetakan gabungan: seluruh item fisik dari order dibayar / diproses_cetak (termasuk eksemplar_penulis)
  const podWorklist = state.orders
    .filter((o) => ["dibayar", "diproses_cetak"].includes(o.status))
    .flatMap((order) =>
      order.items
        .filter((item) => item.jenis === "fisik" && !item.refunded)
        .map((item) => {
          const book = state.books.find((b) => b.slug === item.slug);
          const printFmt = book?.formats.find((f) => f.name === "Cetak");
          const printFile = printFmt?.masterFile;
          const printFileKey = printFmt?.masterFileKey ?? printFile;
          return { order, item, printFile, printFileKey };
        }),
    );

  return (
    <AdminShell title="Pesanan">
      <p className="text-sm text-muted-foreground">
        Alur POD: dibayar → diproses cetak → dikemas → dikirim → selesai. Item digital aktif sejak
        dibayar.
      </p>

      <Tabs defaultValue="daftar" className="mt-6">
        <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="daftar" className="px-4">
            Semua Pesanan ({state.orders.length})
          </TabsTrigger>
          <TabsTrigger value="worklist" className="px-4">
            <Printer className="mr-1.5 size-4" aria-hidden="true" /> Worklist Cetak POD (
            {podWorklist.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="daftar" className="mt-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                  {orders.map((order) => {
                    const hasOpenComplaint = order.complaints?.some((c) => c.status === "terbuka");
                    const hasQuotaTicket = state.licenses.some(
                      (l) => l.orderCode === order.code && l.resetRequested && l.active,
                    );
                    return (
                      <tr key={order.code} className="h-11 hover:bg-surface/60">
                        <td className="whitespace-nowrap px-4 py-2 font-medium">
                          {order.code}
                          {order.jenis === "eksemplar_penulis" && (
                            <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                              Eksemplar penulis
                            </span>
                          )}
                          {hasOpenComplaint && (
                            <span className="ml-1.5 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-semibold text-danger">
                              Komplain
                            </span>
                          )}
                          {hasQuotaTicket && (
                            <span className="ml-1.5 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">
                              Reset kuota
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Tab Worklist Cetak POD (doc 03 §3.1-3.2) */}
        <TabsContent value="worklist" className="mt-5">
          {podWorklist.length === 0 ? (
            <EmptyState
              icon={Printer}
              title="Antrean cetak POD kosong"
              description="Semua item fisik dari pesanan terbayar telah selesai dicetak."
            />
          ) : (
            <div className="overflow-x-auto border border-border bg-background">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface text-left">
                    <th className="px-4 py-3 font-medium text-muted-foreground">Dicetak</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Order</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Judul &amp; Qty</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">File siap-cetak</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Status order</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {podWorklist.map(({ order, item, printFile, printFileKey }) => (
                    <tr key={item.id} className="hover:bg-surface/60">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={Boolean(item.printed)}
                          aria-label={`Tandai ${item.title} dicetak`}
                          onCheckedChange={async (checked) => {
                            const res = await toggleOrderItemPrinted(
                              order.code,
                              item.id,
                              checked === true,
                            );
                            if (!res.ok) {
                              toast.error(res.message);
                              return;
                            }
                            toast.success(
                              checked
                                ? `${item.title} ditandai sedang/sudah dicetak`
                                : "Status cetak dibatalkan",
                            );
                          }}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {order.code}
                        <p className="text-xs font-normal text-muted-foreground">
                          {order.buyer.name}
                          {order.jenis === "eksemplar_penulis" ? " (Eksemplar penulis)" : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium">{item.title}</span> × {item.qty} eks
                      </td>
                      <td className="px-4 py-3">
                        {printFile ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => void downloadBerkas(printFileKey, printFile)}
                          >
                            <Download className="size-3.5" aria-hidden="true" /> {printFile}
                          </Button>
                        ) : (
                          <span className="text-xs text-danger">File cetak belum diatur</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={orderStatusLabel[order.status]} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild size="sm" variant="outline" className="h-9">
                          <Link to="/admin/pesanan/$kode" params={{ kode: order.code }}>
                            Kelola <ArrowRight aria-hidden="true" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </AdminShell>
  );
}
