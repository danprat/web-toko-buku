import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Download,
  ExternalLink,
  PackageCheck,
  PackageOpen,
  Printer,
  RefreshCw,
  RotateCcw,
  Truck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { TimelineTahap } from "@/components/timeline-tahap";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { orderStatusLabel } from "@/lib/admin-data";
import {
  buildOrderTimeline,
  calculateShippingRates,
  calculateWeightGram,
} from "@/lib/domain/state-machine";
import { downloadBerkas } from "@/lib/download-berkas";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/pesanan/$kode")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  head: () => ({
    meta: [
      { title: "Detail Pesanan — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Detail Pesanan — Panel Admin" },
      {
        property: "og:description",
        content: "POD, shipment, refund, reset kuota, dan info pembeli.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminOrderDetailPage,
});

function AdminOrderDetailPage() {
  const { kode } = Route.useParams();
  const {
    state,
    advanceOrderStatus,
    createOrderShipment,
    markOrderCompleted,
    createReplacementShipment,
    updateReplacementShipment,
    createOrderRefund,
    resetLicenseQuota,
  } = useAppStore();

  const order = state.orders.find((o) => o.code.toUpperCase() === kode.toUpperCase());

  const [shipmentOpen, setShipmentOpen] = useState(false);
  const [shippingReplacementId, setShippingReplacementId] = useState<string | null>(null);
  const [replacementOpen, setReplacementOpen] = useState(false);
  const [replacementReason, setReplacementReason] = useState("");
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [refundItemIds, setRefundItemIds] = useState<string[]>([]);
  const [refundAmount, setRefundAmount] = useState("");
  const [courierPick, setCourierPick] = useState("");

  useEffect(() => {
    setShipmentOpen(false);
    setShippingReplacementId(null);
    setReplacementOpen(false);
    setReplacementReason("");
    setRefundOpen(false);
    setRefundReason("");
    setCourierPick(order?.courier ?? "");
    const refundableIds = order?.items.filter((i) => !i.refunded).map((i) => i.id) ?? [];
    setRefundItemIds(refundableIds);
    setRefundAmount(String(order?.total ?? 0));
  }, [kode, order?.code, order?.courier, order?.total, order?.items]);

  const actualWeightGram = useMemo(
    () => (order ? calculateWeightGram(order.items, state.books) : 0),
    [order, state.books],
  );

  const shipmentRates = useMemo(
    () =>
      calculateShippingRates(
        order?.address?.kota ?? "Jakarta Pusat",
        actualWeightGram,
        state.settings.couriers,
      ),
    [order?.address?.kota, actualWeightGram, state.settings.couriers],
  );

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

  const physical = order.items.filter((item) => item.jenis === "fisik");
  const digital = order.items.filter((item) => item.jenis === "digital");
  const isAuthorExemplar = order.jenis === "eksemplar_penulis";
  const refundableItems = order.items.filter((i) => !i.refunded);
  const canRefund =
    !isAuthorExemplar &&
    refundableItems.length > 0 &&
    ["dibayar", "diproses_cetak", "dikemas", "dikirim", "selesai", "direfund_sebagian"].includes(
      order.status,
    );

  const toggleRefundItem = (itemId: string, checked: boolean) => {
    const nextIds = checked
      ? [...refundItemIds, itemId]
      : refundItemIds.filter((id) => id !== itemId);
    setRefundItemIds(nextIds);
    const itemsTotal = order.items
      .filter((i) => nextIds.includes(i.id))
      .reduce((sum, i) => sum + i.price * i.qty, 0);
    const allSelected = nextIds.length === refundableItems.length;
    setRefundAmount(String(allSelected ? itemsTotal + order.shipping : itemsTotal));
  };

  const refundNum = Number(refundAmount.replace(/[^\d]/g, ""));
  const refundInvalid = refundNum <= 0 || refundNum > order.total;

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
      <div key={order.code}>
        <Link
          to="/admin/pesanan"
          className="-mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Daftar pesanan
        </Link>

        <section className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border border-border bg-background p-5">
          <span className="font-semibold">{order.code}</span>
          {isAuthorExemplar && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
              Pesanan internal — eksemplar penulis, tanpa tagihan
            </span>
          )}
          <span className="text-sm text-muted-foreground">{order.buyer.name}</span>
          <StatusBadge status={orderStatusLabel[order.status]} className="ml-auto" />
          <span className="text-sm tabular-nums">
            Total: <span className="font-semibold">{formatRupiah(order.total)}</span>
          </span>
        </section>

        <section
          aria-label="Timeline order"
          className="mt-5 border border-border bg-background p-5"
        >
          <h2 className="mb-5 font-semibold">Status pesanan</h2>
          <TimelineTahap stages={buildOrderTimeline(order)} />
        </section>

        {/* Komplain terbuka dari pembaca */}
        {order.complaints && order.complaints.length > 0 && (
          <section className="mt-5 border border-warning/40 bg-warning/5 p-5">
            <h2 className="font-semibold text-warning">Laporan komplain pembaca</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {order.complaints.map((cmp) => (
                <li
                  key={cmp.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-border bg-background p-3"
                >
                  <div>
                    <p className="font-medium">{cmp.reason}</p>
                    <p className="text-xs text-muted-foreground">
                      {cmp.id} · {cmp.createdAt}
                      {cmp.resolution ? ` · Solusi: ${cmp.resolution}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={cmp.status === "terbuka" ? "Menunggu Review" : "Selesai"} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Panel menunggu verifikasi */}
        {order.status === "menunggu_verifikasi" && order.payment && (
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

        {/* Panel aksi produksi POD — hanya untuk order yang punya item fisik */}
        {physical.length > 0 && ["dibayar", "diproses_cetak", "dikemas"].includes(order.status) && (
          <section className="mt-5 border border-border bg-background p-5">
            <h2 className="text-lg font-semibold">Aksi produksi POD</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {order.status === "dibayar" &&
                `Order lunas — kirim file siap-cetak ke percetakan lalu tandai mulai cetak (lead time ${state.settings.leadTimeCetak}).`}
              {order.status === "diproses_cetak" &&
                "Cetak berjalan — tandai selesai bila eksemplar sudah diterima & dikemas."}
              {order.status === "dikemas" &&
                "Eksemplar siap — pilih kurir untuk membuat booking shipment & mendapat resi otomatis."}
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              {order.status === "dikemas" ? (
                <Button
                  className="h-12 flex-1"
                  onClick={() => {
                    setShippingReplacementId(null);
                    setCourierPick(
                      order.courier ||
                        (shipmentRates[0]
                          ? `${shipmentRates[0].courier} ${shipmentRates[0].service}`
                          : ""),
                    );
                    setShipmentOpen(true);
                  }}
                >
                  <Truck aria-hidden="true" /> Pilih kurir &amp; buat shipment (resi)
                </Button>
              ) : (
                <Button
                  className="h-12 flex-1"
                  onClick={async () => {
                    const prevStatus = order.status;
                    const res = await advanceOrderStatus(order.code);
                    if (!res.ok) {
                      toast.error(res.message);
                      return;
                    }
                    toast.success(
                      prevStatus === "dibayar"
                        ? "Status order: Diproses Cetak"
                        : "Status order: Dikemas — siap buat shipment",
                    );
                  }}
                >
                  <Printer aria-hidden="true" />
                  {order.status === "dibayar" ? "Mulai cetak" : "Cetak selesai → Dikemas"}
                </Button>
              )}
            </div>
          </section>
        )}

        {order.status === "dikirim" && (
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
                onClick={async () => {
                  const res = await markOrderCompleted(order.code);
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  toast.success("Order ditandai selesai");
                }}
              >
                <PackageCheck aria-hidden="true" /> Tandai selesai
              </Button>
            </div>
          </section>
        )}

        {(order.status === "direfund" || order.status === "direfund_sebagian") && order.refund && (
          <section className="mt-5 border border-danger/40 bg-danger/5 p-5">
            <h2 className="font-semibold text-danger">
              {order.status === "direfund" ? "Order direfund penuh" : "Order direfund sebagian"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Refund {formatRupiah(order.refund.amount)} ({order.refund.code ?? "—"}) —{" "}
              {order.refund.reason} Status bukti: <StatusBadge status={order.refund.status} />.
            </p>
          </section>
        )}

        {/* Pengiriman ulang POD (record terpisah tanpa menimpa resi awal) */}
        {order.replacements && order.replacements.length > 0 && (
          <section className="mt-5 border border-border bg-background p-5">
            <h2 className="font-semibold">Riwayat pengiriman ulang POD</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {order.replacements.map((rep) => (
                <li
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {rep.id} · {rep.reason}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Dibuat {rep.createdAt}
                      {rep.courier ? ` · ${rep.courier}` : ""}
                      {rep.resi ? ` · Resi ${rep.resi}` : ""}
                      {rep.trackingUrl && (
                        <>
                          {" · "}
                          <a
                            href={rep.trackingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-primary hover:underline"
                          >
                            Lacak
                          </a>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={orderStatusLabel[rep.status]} />
                    {rep.status === "diproses_cetak" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={async () => {
                          const res = await updateReplacementShipment(rep.id, "dikemas");
                          if (!res.ok) toast.error(res.message);
                          else toast.success(res.message);
                        }}
                      >
                        <Printer className="size-3.5" aria-hidden="true" /> Cetak selesai → Dikemas
                      </Button>
                    )}
                    {rep.status === "dikemas" && (
                      <Button
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => {
                          setShippingReplacementId(rep.id);
                          setCourierPick(
                            order.courier ||
                              (shipmentRates[0]
                                ? `${shipmentRates[0].courier} ${shipmentRates[0].service}`
                                : ""),
                          );
                          setShipmentOpen(true);
                        }}
                      >
                        <Truck className="size-3.5" aria-hidden="true" /> Pilih kurir &amp; kirim
                      </Button>
                    )}
                    {rep.status === "dikirim" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={async () => {
                          const res = await updateReplacementShipment(rep.id, "selesai");
                          if (!res.ok) toast.error(res.message);
                          else toast.success(res.message);
                        }}
                      >
                        <PackageCheck className="size-3.5" aria-hidden="true" /> Tandai selesai
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Panel Exception: Kirim Ulang POD & Refund (terbuka sejak dibayar untuk gagal fulfill, & tanpa Refund untuk eksemplar penulis Rp0!) */}
        {(canRefund || (physical.length > 0 && ["dikirim", "selesai"].includes(order.status))) && (
          <section className="mt-5 border border-border bg-background p-5">
            <h2 className="text-lg font-semibold">Penanganan kendala &amp; komplain</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {isAuthorExemplar
                ? "Eksemplar penulis (Rp0): buat pengiriman ulang POD baru bila paket rusak saat kirim."
                : "Gagal fulfill atau buku rusak saat kirim? Buat pengiriman ulang POD terpisah (tanpa menimpa resi awal) atau proses refund penuh/sebagian per item."}
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              {physical.length > 0 && ["dikirim", "selesai"].includes(order.status) && (
                <Button
                  variant="outline"
                  className="h-11 flex-1"
                  onClick={() => setReplacementOpen(true)}
                >
                  <RotateCcw aria-hidden="true" /> Buat kirim ulang (POD baru)
                </Button>
              )}
              {canRefund && (
                <Button
                  variant="outline"
                  className="h-11 flex-1 border-danger/40 text-danger hover:bg-danger/10"
                  onClick={() => setRefundOpen(true)}
                >
                  <PackageOpen aria-hidden="true" /> Proses Refund (Penuh / Sebagian)
                </Button>
              )}
            </div>
          </section>
        )}

        <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-5">
            <div className="border border-border bg-background">
              <h2 className="border-b border-border px-5 py-3.5 font-semibold">Item pesanan</h2>
              <ul className="divide-y divide-border">
                {order.items.map((item) => {
                  const book = state.books.find((b) => b.slug === item.slug);
                  const formatObj = book?.formats.find((f) => f.name === item.format);
                  const masterFile = formatObj?.masterFile;
                  const masterFileKey = formatObj?.masterFileKey ?? masterFile;
                  const liveLicense = item.license?.id
                    ? state.licenses.find((l) => l.id === item.license?.id)
                    : undefined;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {item.title} · {item.format} × {item.qty}{" "}
                          {item.refunded && <StatusBadge status="Refund" className="ml-1.5" />}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.jenis === "fisik"
                            ? `Fisik (POD) · ${book?.formats.find((f) => f.name === "Cetak")?.weightGram ?? 300} g/eks`
                            : `Digital — lisensi: ${liveLicense ? (liveLicense.active ? "Aktif" : "Nonaktif") : (item.license?.status ?? "—")} · sisa kuota ${liveLicense?.quotaLeft ?? item.license?.quotaLeft ?? 0}×`}
                        </p>
                        {item.jenis === "fisik" && masterFile && (
                          <button
                            type="button"
                            onClick={() => void downloadBerkas(masterFileKey, masterFile)}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <Download className="size-3" aria-hidden="true" /> Unduh file cetak (
                            {masterFile})
                          </button>
                        )}
                      </div>
                      <span className="shrink-0 tabular-nums">
                        {formatRupiah(item.price * item.qty)}
                      </span>
                    </li>
                  );
                })}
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
                    Berat aktual: <strong>{actualWeightGram} g</strong> · kurir pilihan pembaca:{" "}
                    {order.courier ?? "—"}
                  </p>
                )}
              </div>
            )}

            {/* Lisensi digital + tombol Reset Kuota Admin (menutup PH-04) */}
            {digital.length > 0 && (
              <div className="border border-border bg-background p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Lisensi digital
                </h2>
                <ul className="mt-3 space-y-3 text-sm">
                  {digital.map((item) => {
                    const liveLic = item.license?.id
                      ? state.licenses.find((l) => l.id === item.license?.id)
                      : undefined;
                    return (
                      <li key={item.id} className="border border-border bg-surface p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">
                            {item.title} ({item.format})
                          </span>
                          <StatusBadge
                            status={
                              liveLic
                                ? liveLic.active
                                  ? "Aktif"
                                  : "Nonaktif"
                                : (item.license?.status ?? "Menunggu Pembayaran")
                            }
                          />
                        </div>
                        {liveLic && liveLic.active && (
                          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                            <span className="text-muted-foreground">
                              Sisa kuota: <strong>{liveLic.quotaLeft}×</strong> / {liveLic.maxQuota}
                              ×
                              {liveLic.resetRequested && (
                                <span className="ml-1 font-semibold text-warning">
                                  (Diminta reset!)
                                </span>
                              )}
                            </span>
                            <Button
                              size="sm"
                              variant={liveLic.resetRequested ? "default" : "outline"}
                              className="h-7 px-2 text-xs"
                              onClick={async () => {
                                const res = await resetLicenseQuota(liveLic.id);
                                if (!res.ok) {
                                  toast.error(res.message);
                                  return;
                                }
                                toast.success(
                                  `Kuota ${liveLic.title} (${liveLic.format}) direset ke ${state.settings.maxDownloadDigital}×`,
                                );
                              }}
                            >
                              <RefreshCw className="size-3" aria-hidden="true" /> Reset Kuota
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </aside>
        </section>

        {/* Modal shipment (untuk pesanan utama maupun pengiriman ulang POD) */}
        <Dialog
          open={shipmentOpen}
          onOpenChange={(open) => {
            setShipmentOpen(open);
            if (!open) setShippingReplacementId(null);
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {shippingReplacementId
                  ? `Kirim ulang ${shippingReplacementId}`
                  : "Buat shipment & resi"}
              </DialogTitle>
              <DialogDescription>
                Kurir mengikuti pilihan pembaca ({order.courier ?? "bebas"}). Resi dan link tracking
                otomatis tersimpan
                {shippingReplacementId ? " pada pengiriman ulang" : " pada pesanan"}.
              </DialogDescription>
            </DialogHeader>
            <div role="radiogroup" aria-label="Pilih layanan kurir" className="grid gap-2.5">
              {shipmentRates.map((rate) => {
                const label = `${rate.courier} ${rate.service}`;
                const selected = courierPick === label;
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setCourierPick(label)}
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
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  setShipmentOpen(false);
                  setShippingReplacementId(null);
                }}
              >
                Batal
              </Button>
              <Button
                className="h-11"
                disabled={!courierPick}
                onClick={() => {
                  if (shippingReplacementId) {
                    void updateReplacementShipment(
                      shippingReplacementId,
                      "dikirim",
                      courierPick,
                    ).then((result) => {
                      if (!result.ok) {
                        toast.error("Gagal membuat resi kirim ulang", {
                          description: result.message,
                        });
                        return;
                      }
                      setShipmentOpen(false);
                      setShippingReplacementId(null);
                      toast.success("Kirim ulang POD dikirim", {
                        description: `${courierPick} — resi ${result.resi ?? ""} tersimpan & pembeli dinotifikasi.`,
                      });
                    });
                    return;
                  }
                  void createOrderShipment(order.code, courierPick).then((result) => {
                    if (!result.ok) {
                      toast.error("Gagal membuat shipment", { description: result.message });
                      return;
                    }
                    setShipmentOpen(false);
                    toast.success("Shipment dibuat", {
                      description: `${courierPick} — resi ${result.resi ?? ""} tersimpan & pembeli dinotifikasi.`,
                    });
                  });
                }}
              >
                Buat booking &amp; dapat resi
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal kirim ulang POD baru (tidak menimpa order lama) */}
        <Dialog open={replacementOpen} onOpenChange={setReplacementOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Buat pengiriman ulang POD baru</DialogTitle>
              <DialogDescription>
                Membuat record shipment pengganti (Rp0, ongkir platform) tanpa menghapus riwayat
                resi awal ({order.resi ?? "—"}).
              </DialogDescription>
            </DialogHeader>
            <div>
              <Label htmlFor="rep-reason">Alasan kirim ulang *</Label>
              <Textarea
                id="rep-reason"
                value={replacementReason}
                onChange={(e) => setReplacementReason(e.target.value)}
                placeholder="Contoh: sampul rusak saat pengiriman JNE, cetak ulang 1 eks."
                className="mt-1.5 min-h-24"
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" className="h-11" onClick={() => setReplacementOpen(false)}>
                Batal
              </Button>
              <Button
                className="h-11"
                disabled={!replacementReason.trim()}
                onClick={async () => {
                  const res = await createReplacementShipment(order.code, replacementReason.trim());
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setReplacementOpen(false);
                  setReplacementReason("");
                  toast.success("Pengiriman ulang POD baru tercatat");
                }}
              >
                Buat kirim ulang
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal refund (mendukung partial per item + storno selektif + validasi batas nominal) */}
        <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Buat refund pesanan</DialogTitle>
              <DialogDescription>
                Pilih item yang direfund. Hanya lisensi digital &amp; royalti item terpilih yang
                dinonaktifkan/di-storno.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Item yang direfund</Label>
                {refundableItems.map((item) => (
                  <label key={item.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2">
                      <Checkbox
                        checked={refundItemIds.includes(item.id)}
                        onCheckedChange={(checked) => toggleRefundItem(item.id, checked === true)}
                      />
                      <span>
                        {item.title} ({item.format}) ×{item.qty}
                      </span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatRupiah(item.price * item.qty)}
                    </span>
                  </label>
                ))}
              </div>
              <div>
                <Label htmlFor="order-refund-reason">Alasan refund *</Label>
                <Textarea
                  id="order-refund-reason"
                  value={refundReason}
                  onChange={(event) => setRefundReason(event.target.value)}
                  placeholder="Contoh: buku cetak rusak saat pengiriman."
                  className="mt-1.5 min-h-20"
                />
              </div>
              <div>
                <Label htmlFor="order-refund-amount">
                  Nominal refund (maks. {formatRupiah(order.total)}) *
                </Label>
                <Input
                  id="order-refund-amount"
                  value={refundAmount}
                  onChange={(event) => setRefundAmount(event.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
                {refundInvalid && (
                  <p className="mt-1 text-xs text-danger">
                    Nominal harus antara Rp1 sampai {formatRupiah(order.total)}.
                  </p>
                )}
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" className="h-11" onClick={() => setRefundOpen(false)}>
                Batal
              </Button>
              <Button
                className="h-11 bg-danger text-white hover:bg-danger/90"
                disabled={!refundReason.trim() || refundItemIds.length === 0 || refundInvalid}
                onClick={async () => {
                  const res = await createOrderRefund(order.code, {
                    reason: refundReason.trim(),
                    amount: refundNum,
                    itemIds: refundItemIds,
                  });
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setRefundOpen(false);
                  toast.error("Refund dibuat & masuk Keuangan", {
                    description: `Refund ${formatRupiah(refundNum)} + storno royalti item terkait tercatat. Selesaikan transfer di tab Refund.`,
                  });
                }}
              >
                Proses refund
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminShell>
  );
}
