import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  ExternalLink,
  Printer,
  PackageCheck,
  PackageOpen,
  RotateCcw,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { TimelineTahap } from "@/components/timeline-tahap";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { getAdminOrder, orderStatusLabel, type AdminOrder } from "@/lib/admin-data";
import { formatRupiah, shippingRates } from "@/lib/publishing-data";
import type { Tahap } from "@/lib/author-data";

export const Route = createFileRoute("/admin/pesanan/$kode")({
  head: () => ({
    meta: [
      { title: "Detail Pesanan — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Detail Pesanan — Panel Admin" },
      { property: "og:description", content: "POD, shipment, refund, dan info pembeli." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminOrderDetailPage,
});

function timelineFor(order: AdminOrder): Tahap[] {
  const labels = ["Dibayar", "Diproses Cetak", "Dikemas", "Dikirim", "Selesai"];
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
  return labels.map((label, i) => ({
    label,
    state: i < index ? "selesai" : i === index ? "aktif" : "menunggu",
    ...(i === index ? { meta: orderStatusLabel[order.status] } : {}),
  }));
}

function AdminOrderDetailPage() {
  const { kode } = Route.useParams();
  const order = getAdminOrder(kode);
  const [status, setStatus] = useState(order?.status);
  const [shipmentOpen, setShipmentOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [refundAmount, setRefundAmount] = useState(String(order?.total ?? 0));
  const [courierPick, setCourierPick] = useState("");

  if (!order) {
    return (
      <AdminShell title="Pesanan tidak ditemukan">
        <div className="border border-dashed border-border bg-background px-6 py-12 text-center">
          <AlertTriangle className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-semibold">Kode pesanan tidak terdaftar.</p>
          <Button asChild className="mt-4 h-11">
            <Link to="/admin/pesanan">Kembali ke daftar pesanan</Link>
          </Button>
        </div>
      </AdminShell>
    );
  }

  const currentStatus = status ?? order.status;
  const physical = order.items.filter((item) => item.jenis === "fisik");
  const digital = order.items.filter((item) => item.jenis === "digital");

  const advance = () => {
    const flow: Record<string, string> = {
      dibayar: "diproses_cetak",
      diproses_cetak: "dikemas",
      dikemas: "dikirim",
    };
    const next = flow[currentStatus];
    if (!next) return;
    setStatus(next as AdminOrder["status"]);
    toast.success(`Status order: ${orderStatusLabel[next as AdminOrder["status"]]}`, {
      description:
        next === "dikemas"
          ? "Eksemplar jadi — siap pickup."
          : "Pembeli melihat status terbaru di halaman pesanan.",
    });
  };

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Tersalin ke clipboard");
    } catch {
      toast.error("Gagal menyalin");
    }
  };

  return (
    <AdminShell title={order.code}>
      <Link
        to="/admin/pesanan"
        className="-mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Daftar pesanan
      </Link>

      <section className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border border-border bg-background p-5">
        <span className="font-semibold">{order.code}</span>
        {order.jenis === "eksemplar_penulis" && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            Pesanan internal — eksemplar penulis, tanpa tagihan
          </span>
        )}
        <span className="text-sm text-muted-foreground">{order.buyer.name}</span>
        <StatusBadge status={orderStatusLabel[currentStatus]} className="ml-auto" />
        <span className="text-sm tabular-nums">
          Total: <span className="font-semibold">{formatRupiah(order.total)}</span>
        </span>
      </section>

      <section aria-label="Timeline order" className="mt-5 border border-border bg-background p-5">
        <h2 className="mb-5 font-semibold">Status pesanan</h2>
        <TimelineTahap stages={timelineFor({ ...order, status: currentStatus })} />
      </section>

      {/* Panel aksi sesuai status */}
      {currentStatus === "menunggu_verifikasi" && order.payment && (
        <section className="mt-5 border border-warning/40 bg-warning/5 p-5">
          <h2 className="font-semibold text-warning">Menunggu verifikasi pembayaran</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Bukti transfer diupload {order.payment.uploadedAt} (
            {formatRupiah(order.payment.reported)}). Verifikasi dilakukan di modul Verifikasi
            Pembayaran.
          </p>
          <Button asChild className="mt-3 h-11">
            <Link to="/admin/verifikasi">Buka antrean verifikasi</Link>
          </Button>
        </section>
      )}

      {["dibayar", "diproses_cetak", "dikemas"].includes(currentStatus) && (
        <section className="mt-5 border border-border bg-background p-5">
          <h2 className="text-lg font-semibold">Aksi produksi</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {currentStatus === "dibayar" &&
              "Order lunas — kirim file produksi ke percetakan lalu tandai mulai cetak (lead time 3–5 hari kerja)."}
            {currentStatus === "diproses_cetak" &&
              "Cetak berjalan — tandai selesai bila eksemplar sudah diterima dari percetakan."}
            {currentStatus === "dikemas" &&
              "Eksemplar siap — buat shipment untuk mendapat resi otomatis dari API kurir."}
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button className="h-12 flex-1" onClick={advance}>
              <Printer aria-hidden="true" />
              {currentStatus === "dibayar" && "Mulai cetak"}
              {currentStatus === "diproses_cetak" && "Cetak selesai → dikemas"}
              {currentStatus === "dikemas" && "Buat Shipment"}
            </Button>
            {currentStatus === "dikemas" && (
              <Button
                variant="outline"
                className="h-12 flex-1"
                onClick={() => setShipmentOpen(true)}
              >
                <Truck aria-hidden="true" /> Pilih kurir & buat resi
              </Button>
            )}
          </div>
        </section>
      )}

      {currentStatus === "dikirim" && (
        <section className="mt-5 border border-info-soft bg-info-soft/40 p-5">
          <h2 className="font-semibold">Paket dalam perjalanan</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span>
              {order.courier} — resi <span className="font-semibold">{order.resi}</span>
            </span>
            {order.trackingUrl && (
              <a
                href={order.trackingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
              >
                Lacak <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            )}
            <Button
              size="sm"
              className="ml-auto h-10"
              onClick={() => {
                setStatus("selesai");
                toast.success("Order ditandai selesai", {
                  description: "Terjadi via webhook tracking atau konfirmasi pembaca.",
                });
              }}
            >
              <PackageCheck aria-hidden="true" /> Tandai selesai
            </Button>
          </div>
        </section>
      )}

      {currentStatus === "direfund" && order.refund && (
        <section className="mt-5 border border-danger/40 bg-danger/5 p-5">
          <h2 className="font-semibold text-danger">Order direfund</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Refund {formatRupiah(order.refund.amount)} — {order.refund.reason} Status bukti:{" "}
            {order.refund.status}.
          </p>
        </section>
      )}

      {/* Komplain */}
      {["dikirim", "selesai"].includes(currentStatus) && (
        <section className="mt-5 border border-border bg-background p-5">
          <h2 className="text-lg font-semibold">Komplain pembaca</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Buku rusak / gagal antar? Buat kirim ulang POD baru (tanpa bayar ulang) atau refund
            item.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button
              variant="outline"
              className="h-11 flex-1"
              onClick={() => {
                setStatus("diproses_cetak");
                toast.success("Kirim ulang dibuat", {
                  description: "POD baru masuk antrian cetak dengan ongkir platform.",
                });
              }}
            >
              <RotateCcw aria-hidden="true" /> Buat kirim ulang (POD baru)
            </Button>
            <Button
              variant="outline"
              className="h-11 flex-1 border-danger/40 text-danger hover:bg-danger/10"
              onClick={() => setRefundOpen(true)}
            >
              <PackageOpen aria-hidden="true" /> Refund
            </Button>
          </div>
        </section>
      )}

      <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          <div className="border border-border bg-background">
            <h2 className="border-b border-border px-5 py-3.5 font-semibold">Item pesanan</h2>
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li
                  key={`${item.title}-${item.format}`}
                  className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {item.title} · {item.format} × {item.qty}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.jenis === "fisik"
                        ? "Fisik (POD)"
                        : `Digital — lisensi: ${item.license?.status ?? "—"}`}
                      {item.license ? ` · sisa kuota ${item.license.quotaLeft}×` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 tabular-nums">
                    {formatRupiah(item.price * item.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-border px-5 py-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{formatRupiah(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Ongkir</dt>
                <dd>{order.shipping ? formatRupiah(order.shipping) : "—"}</dd>
              </div>
              <Separator />
              <div className="flex justify-between gap-3 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatRupiah(order.total)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="border border-border bg-background p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Pembeli
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Nama</dt>
                <dd className="font-medium">{order.buyer.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium">{order.buyer.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Telepon</dt>
                <dd className="font-medium">{order.buyer.phone}</dd>
              </div>
            </dl>
          </div>

          {order.address && (
            <div className="border border-border bg-background p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Alamat kirim
                </h2>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 gap-1.5"
                  onClick={() =>
                    copyValue(
                      `${order.address?.full}, ${order.address?.kecamatan}, ${order.address?.kota} ${order.address?.postal}`,
                    )
                  }
                >
                  <Copy className="size-3.5" aria-hidden="true" /> Salin
                </Button>
              </div>
              <p className="mt-2 text-sm leading-6">
                {order.address.full}
                <br />
                {order.address.kecamatan}, {order.address.kota} {order.address.postal}
              </p>
              {physical.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Berat total: {physical.reduce((sum, item) => sum + item.qty, 0) * 380} g · kurir
                  pilihan pembaca: {order.courier ?? "—"}
                </p>
              )}
            </div>
          )}

          {digital.length > 0 && (
            <div className="border border-border bg-background p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Lisensi digital
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {digital.map((item) => (
                  <li
                    key={`${item.title}-${item.format}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate">
                      {item.title} ({item.format})
                    </span>
                    <StatusBadge status={item.license?.status ?? "Menunggu Pembayaran"} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </section>

      {/* Modal shipment */}
      <Dialog open={shipmentOpen} onOpenChange={setShipmentOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Buat shipment</DialogTitle>
            <DialogDescription>
              Kurir mengikuti pilihan pembaca. Resi otomatis dari API kurir begitu booking dibuat.
            </DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Pilih layanan kurir" className="grid gap-2.5">
            {shippingRates.map((rate) => {
              const selected = courierPick === `${rate.courier} ${rate.service}`;
              return (
                <button
                  key={`${rate.courier}-${rate.service}`}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setCourierPick(`${rate.courier} ${rate.service}`)}
                  className={`flex items-center justify-between gap-3 border p-3 text-left text-sm transition-colors ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  <span>
                    <span className="block font-semibold">
                      {rate.courier} · {rate.service}
                    </span>
                    <span className="text-xs text-muted-foreground">Estimasi {rate.eta}</span>
                  </span>
                  <span className="font-semibold">{formatRupiah(rate.price)}</span>
                </button>
              );
            })}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setShipmentOpen(false)}>
              Batal
            </Button>
            <Button
              className="h-11"
              disabled={!courierPick}
              onClick={() => {
                setShipmentOpen(false);
                setStatus("dikirim");
                toast.success("Shipment dibuat", {
                  description: `Resi JNE8812009901 (API) — pembeli mendapat notifikasi + link tracking.`,
                });
              }}
            >
              Buat booking & dapat resi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal refund */}
      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Buat refund</DialogTitle>
            <DialogDescription>
              Refund dicatat di Keuangan dengan bukti transfer keluar. Alasan wajib diisi.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {digital.length > 0 && (
              <p className="rounded-md bg-info-soft p-3 text-sm leading-6 text-info-foreground">
                Order ini punya {digital.length} item digital — lisensinya dinonaktifkan otomatis
                saat refund disetujui.
              </p>
            )}
            <div>
              <Label htmlFor="order-refund-reason">Alasan refund</Label>
              <Textarea
                id="order-refund-reason"
                value={refundReason}
                onChange={(event) => setRefundReason(event.target.value)}
                placeholder="Contoh: buku rusak saat pengiriman."
                className="mt-1.5 min-h-24"
              />
            </div>
            <div>
              <Label htmlFor="order-refund-amount">Nominal refund</Label>
              <Input
                id="order-refund-amount"
                value={refundAmount}
                onChange={(event) => setRefundAmount(event.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setRefundOpen(false)}>
              Batal
            </Button>
            <Button
              className="h-11 bg-danger text-white hover:bg-danger/90"
              disabled={!refundReason.trim() || !refundAmount}
              onClick={() => {
                setRefundOpen(false);
                setStatus("direfund");
                toast.error("Refund dibuat", {
                  description: `Refund ${formatRupiah(Number(refundAmount))} masuk antrean Keuangan.`,
                });
              }}
            >
              Proses refund
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
