import { requireLogin } from "@/lib/guard";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Library as LibraryIcon,
  MessageSquareWarning,
  PackageCheck,
  RotateCcw,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/storefront-shell";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { TimelineTahap } from "@/components/timeline-tahap";
import { UploadBukti } from "@/components/upload-bukti";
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
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { orderStatusLabel } from "@/lib/admin-data";
import { buildOrderTimeline, hasDigitalLicenseActive } from "@/lib/domain/state-machine";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/pesanan/$kode")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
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

function OrderDetailPage() {
  const { kode } = Route.useParams();
  const navigate = useNavigate();
  const {
    state,
    submitOrderPaymentProof,
    cancelOrder,
    reorderFromOrder,
    confirmOrderReceived,
    submitOrderComplaint,
  } = useAppStore();

  const [copied, setCopied] = useState("");
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [complaintReason, setComplaintReason] = useState("");
  const [complaintItems, setComplaintItems] = useState<string[]>([]);

  // Bundle pembaca dari server sudah terfilter per sesi.
  const order = state.orders.find((o) => o.code.toUpperCase() === kode.toUpperCase());

  if (!order) {
    return (
      <StorefrontShell activePath="/pesanan">
        <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            icon={PackageCheck}
            title="Pesanan tidak ditemukan"
            description="Kode pesanan tidak terdaftar pada akun aktif Anda."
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

  const digitalItems = order.items.filter((item) => item.jenis === "digital");
  const licensesActive = hasDigitalLicenseActive(order.status);
  const activeBankAccounts = state.settings.bankAccounts.filter((b) => b.active);

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ""));
      setCopied(value);
      toast.success(`${label} tersalin`);
    } catch {
      toast.error("Gagal menyalin");
    }
  };

  return (
    <StorefrontShell activePath="/pesanan">
      <main key={order.code} className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Link
          to="/pesanan"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Kembali ke daftar pesanan
        </Link>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold sm:text-3xl">{order.code}</h1>
          <StatusBadge status={orderStatusLabel[order.status]} />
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
            <TimelineTahap stages={buildOrderTimeline(order)} />
          </div>

          {order.status === "menunggu_verifikasi" && order.payment && (
            <p className="mt-4 rounded-md bg-warning/10 p-3 text-sm leading-6 text-warning">
              Bukti transfer diupload {order.payment.uploadedAt} — admin memverifikasi maksimal 24
              jam. Setelah lunas, item digital langsung aktif dan buku cetak mulai diproses.
            </p>
          )}

          {order.status === "dikirim" && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md bg-info-soft p-3.5 text-sm text-info-foreground">
              <Truck className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">
                Paket dalam perjalanan via {order.courier ?? "kurir"} — resi{" "}
                <span className="font-semibold">{order.resi ?? "Menunggu resi"}</span>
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
                  confirmOrderReceived(order.code);
                  toast.success("Terima kasih!", {
                    description: "Pesanan ditandai selesai — paket telah Anda terima.",
                  });
                }}
              >
                <PackageCheck aria-hidden="true" /> Konfirmasi terima
              </Button>
            </div>
          )}

          {order.status === "dibatalkan" && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-danger/10 p-3.5 text-sm text-danger">
              <span>
                Pesanan dibatalkan{order.lastRejectReason ? `: ${order.lastRejectReason}` : "."}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-9 bg-background text-foreground"
                onClick={() => {
                  reorderFromOrder(order.code);
                  toast.success("Item dimasukkan ulang ke keranjang.");
                  navigate({ to: "/checkout" });
                }}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" /> Pesan ulang item sama
              </Button>
            </div>
          )}
        </section>

        {/* State menunggu_pembayaran: instruksi rekening + alasan reject + upload/upload ulang bukti */}
        {order.status === "menunggu_pembayaran" && (
          <section className="mt-5 space-y-5" aria-label="Pembayaran pesanan">
            {order.lastRejectReason && (
              <div
                className="border border-danger/40 bg-danger/5 p-4 text-sm text-danger"
                role="alert"
              >
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                  Bukti transfer sebelumnya ditolak ({order.rejectCount ?? 1}/2)
                </p>
                <p className="mt-1">Catatan admin: &ldquo;{order.lastRejectReason}&rdquo;</p>
                <p className="mt-1 text-xs">
                  Batas waktu diperpanjang otomatis +24 jam. Upload ulang bukti yang benar
                  (penolakan ke-2 akan membatalkan pesanan).
                </p>
              </div>
            )}

            <div className="border border-border bg-background p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">
                  Transfer {formatRupiah(order.total)} ke rekening berikut
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 text-danger hover:bg-danger/10 hover:text-danger"
                  onClick={() => {
                    cancelOrder(order.code);
                    toast.info("Pesanan dibatalkan.");
                  }}
                >
                  Batalkan pesanan
                </Button>
              </div>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {activeBankAccounts.map((account) => (
                  <li
                    key={account.id}
                    className="flex items-center justify-between gap-3 border border-border bg-surface p-3.5"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase text-muted-foreground">
                        {account.bank}
                      </p>
                      <p className="mt-1 text-lg font-semibold tabular-nums">{account.number}</p>
                      <p className="text-xs text-muted-foreground">a.n. {account.holder}</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0"
                      onClick={() => copyValue(account.number, `Rekening ${account.bank}`)}
                    >
                      {copied === account.number ? (
                        <Check aria-hidden="true" />
                      ) : (
                        <Copy aria-hidden="true" />
                      )}
                      {copied === account.number ? "Tersalin" : "Salin"}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>

            <UploadBukti
              amount={order.total}
              title={
                order.lastRejectReason ? "Upload ulang bukti transfer" : "Upload bukti transfer"
              }
              reference={order.payment?.invoice ?? order.code}
              onSubmitProof={(payload, file) =>
                submitOrderPaymentProof(order.code, payload, file)
              }
            />
          </section>
        )}

        {/* Pengiriman ulang (replacement POD) & komplain pembaca */}
        {order.replacements && order.replacements.length > 0 && (
          <section className="mt-5 border border-info-soft bg-info-soft/30 p-5">
            <h2 className="font-semibold">Pengiriman ulang POD</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {order.replacements.map((rep) => (
                <li
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-border bg-background p-3"
                >
                  <div>
                    <p className="font-medium">
                      {rep.id} · {rep.reason}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Dibuat {rep.createdAt}
                      {rep.resi ? ` · Resi ${rep.resi}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={orderStatusLabel[rep.status]} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Item pesanan" className="mt-5 border border-border bg-background">
          <h2 className="border-b border-border px-5 py-3.5 font-semibold">Item pesanan</h2>
          <ul className="divide-y divide-border">
            {order.items.map((item) => {
              const book = state.books.find((entry) => entry.slug === item.slug);
              const liveLicense = item.license?.id
                ? state.licenses.find((l) => l.id === item.license?.id)
                : undefined;
              return (
                <li key={item.id} className="flex items-center gap-4 px-5 py-4">
                  <img
                    src={book?.cover}
                    alt={`Sampul ${item.title}`}
                    className="size-14 shrink-0 border border-border object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {item.title}{" "}
                      {item.refunded && <StatusBadge status="Refund" className="ml-1.5" />}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Format {item.format} ·{" "}
                      {item.jenis === "fisik" ? "Dikirim via kurir" : "Digital ber-watermark"} ×{" "}
                      {item.qty}
                    </p>
                    {item.jenis === "digital" && licensesActive && (
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        Lisensi:{" "}
                        <StatusBadge
                          status={
                            item.refunded
                              ? "Nonaktif (direfund)"
                              : liveLicense?.active
                                ? "Aktif"
                                : (item.license?.status ?? "Aktif")
                          }
                        />
                        {!item.refunded && (
                          <span>
                            · sisa kuota {liveLicense?.quotaLeft ?? item.license?.quotaLeft ?? 0}×
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 font-semibold">{formatRupiah(item.price * item.qty)}</p>
                </li>
              );
            })}
          </ul>
          {digitalItems.some((i) => !i.refunded) && licensesActive && (
            <div className="border-t border-border px-5 py-4">
              <Button asChild variant="outline" className="h-11">
                <Link to="/library">
                  <LibraryIcon aria-hidden="true" /> Buka Library Digital
                </Link>
              </Button>
            </div>
          )}
        </section>

        {/* Tombol komplain pembaca saat dikirim / selesai */}
        {["dikirim", "selesai"].includes(order.status) && (
          <section className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-border bg-background p-5">
            <div>
              <h2 className="font-semibold">Ada kendala dengan pesanan?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Buku cetak rusak saat pengiriman atau tidak sesuai? Laporkan ke admin untuk kirim
                ulang POD baru atau refund.
              </p>
              {order.complaints && order.complaints.length > 0 && (
                <p className="mt-2 text-xs font-medium text-warning">
                  {order.complaints.length} laporan komplain tercatat (status:{" "}
                  {order.complaints[order.complaints.length - 1]?.status}).
                </p>
              )}
            </div>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setComplaintItems(order.items.filter((i) => !i.refunded).map((i) => i.id));
                setComplaintOpen(true);
              }}
            >
              <MessageSquareWarning aria-hidden="true" /> Ajukan Komplain
            </Button>
          </section>
        )}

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

        {/* Modal komplain */}
        <Dialog open={complaintOpen} onOpenChange={setComplaintOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Ajukan komplain pesanan</DialogTitle>
              <DialogDescription>
                Pilih item yang bermasalah dan jelaskan kendala Anda. Tim admin menindaklanjuti
                dengan kirim ulang POD baru atau refund.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Item yang dikomplain</Label>
                {order.items
                  .filter((i) => !i.refunded)
                  .map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 text-sm">
                      <Checkbox
                        checked={complaintItems.includes(item.id)}
                        onCheckedChange={(checked) =>
                          setComplaintItems((curr) =>
                            checked ? [...curr, item.id] : curr.filter((id) => id !== item.id),
                          )
                        }
                      />
                      <span>
                        {item.title} ({item.format}) ×{item.qty}
                      </span>
                    </label>
                  ))}
              </div>
              <div>
                <Label htmlFor="complaint-reason">Keterangan masalah</Label>
                <Textarea
                  id="complaint-reason"
                  value={complaintReason}
                  onChange={(e) => setComplaintReason(e.target.value)}
                  placeholder="Contoh: sudut sampul penyok dan halaman 12–16 terlepas saat diterima."
                  className="mt-1.5 min-h-24"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" className="h-11" onClick={() => setComplaintOpen(false)}>
                Batal
              </Button>
              <Button
                className="h-11"
                disabled={!complaintReason.trim() || complaintItems.length === 0}
                onClick={() => {
                  submitOrderComplaint(order.code, complaintItems, complaintReason.trim());
                  setComplaintOpen(false);
                  setComplaintReason("");
                  toast.success("Komplain terkirim ke admin", {
                    description: "Admin akan memproses kirim ulang POD baru atau refund.",
                  });
                }}
              >
                Kirim komplain
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </StorefrontShell>
  );
}
