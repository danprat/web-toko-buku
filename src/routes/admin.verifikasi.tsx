import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock3, ImageIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { VerificationItem } from "@/lib/admin-data";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";
import { PratinjauBerkas } from "@/components/pratinjau-berkas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/verifikasi")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  head: () => ({
    meta: [
      { title: "Verifikasi Pembayaran — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Verifikasi Pembayaran — Panel Admin" },
      { property: "og:description", content: "Antrean bukti transfer jasa dan order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VerificationPage,
});

const jenisFilters = ["Semua", "Jasa", "Order", "Tambahan"];
const umurFilters = ["Semua umur", "≤ 24 jam", "> 24 jam"];

function VerificationPage() {
  const { state, verifyPayment, rejectPayment } = useAppStore();
  const [jenis, setJenis] = useState("Semua");
  const [umur, setUmur] = useState("Semua umur");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const queue = state.verifications.filter(
    (item) =>
      (jenis === "Semua" || item.jenis === jenis) &&
      (umur === "Semua umur" || (umur === "≤ 24 jam" ? item.ageHours <= 24 : item.ageHours > 24)),
  );

  const selected: VerificationItem | null =
    state.verifications.find((v) => v.id === selectedId) ?? null;

  const handleApprove = async (item: VerificationItem) => {
    const res = await verifyPayment(item.id);
    if (!res.ok) {
      toast.error("Gagal memverifikasi pembayaran", { description: res.message });
      return;
    }
    setSelectedId(null);
    setConfirmOpen(false);
    toast.success("Transfer terverifikasi", {
      description:
        item.jenis === "Jasa"
          ? "Proyek otomatis masuk tahap Kurasi & penulis dinotifikasi."
          : item.jenis === "Tambahan"
            ? "Invoice perubahan scope lunas — tahap produksi terkait dibuka kembali."
            : "Order lunas — lisensi digital aktif, royalti tercatat di ledger, fisik masuk antrean POD.",
    });
  };

  const handleReject = async (item: VerificationItem) => {
    if (!rejectReason.trim()) return;
    const res = await rejectPayment(item.id, rejectReason.trim());
    if (!res.ok) {
      toast.error("Gagal menolak bukti", { description: res.message });
      return;
    }
    const { voided, attempt } = res;
    setSelectedId(null);
    setRejectOpen(false);
    setRejectReason("");
    if (voided) {
      toast.error(`Ditolak ${attempt}/2 — tagihan di-void`, {
        description: `${item.invoiceCode} dibatalkan. ${item.pihak} harus membuat pesanan/pengajuan baru.`,
      });
      return;
    }
    toast.error(`Bukti ditolak (${attempt}/2) — keluar dari antrean`, {
      description: `Status dikembalikan ke ${item.pihak} dengan grace +24 jam untuk upload ulang bukti.`,
    });
  };

  return (
    <AdminShell title="Verifikasi Pembayaran">
      <p className="text-sm text-muted-foreground">
        Antrean gabungan invoice jasa, perubahan scope, &amp; order toko. Reject ke-1 mengembalikan
        ke user (+24 jam grace); reject ke-2 mem-void tagihan.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" aria-label="Filter antrean">
        {jenisFilters.map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={jenis === item ? "default" : "outline"}
            className="h-9"
            onClick={() => setJenis(item)}
          >
            {item}
          </Button>
        ))}
        <span className="mx-2 hidden w-px bg-border sm:block" aria-hidden="true" />
        {umurFilters.map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={umur === item ? "secondary" : "outline"}
            className="h-9"
            onClick={() => setUmur(item)}
          >
            {item}
          </Button>
        ))}
      </div>

      {queue.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={Clock3}
          title="Antrean verifikasi kosong"
          description="Tidak ada bukti transfer yang menunggu verifikasi dengan filter ini."
          action={
            jenis !== "Semua" || umur !== "Semua umur" ? (
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  setJenis("Semua");
                  setUmur("Semua umur");
                }}
              >
                Reset filter
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="mt-6 overflow-x-auto border border-border bg-background">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-left">
                <th className="px-4 py-3 font-medium text-muted-foreground">Waktu upload</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Jenis</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Kode invoice</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Pihak</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Expected</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Dilaporkan</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Umur</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {queue.map((item) => (
                <tr key={item.id} className="h-11 hover:bg-surface/60">
                  <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                    {item.uploadedAt}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge
                      status={item.jenis}
                      tone={item.jenis === "Order" ? "neutral" : "info"}
                    />
                  </td>
                  <td className="px-4 py-2 font-medium">{item.invoiceCode}</td>
                  <td className="px-4 py-2">{item.pihak}</td>
                  <td className="px-4 py-2 tabular-nums">{formatRupiah(item.expected)}</td>
                  <td
                    className={cn(
                      "px-4 py-2 tabular-nums",
                      item.reported !== item.expected && "font-semibold text-danger",
                    )}
                  >
                    {formatRupiah(item.reported)}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold",
                        item.ageHours > 24
                          ? "bg-warning/10 text-warning"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {item.ageHours} jam
                    </span>
                    {item.rejectCount > 0 && (
                      <span className="ml-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger">
                        Reject {item.rejectCount}/2
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button size="sm" className="h-9" onClick={() => setSelectedId(item.id)}>
                      Periksa
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail verifikasi */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>Verifikasi {selected.invoiceCode}</DialogTitle>
                <DialogDescription>
                  {selected.jenis === "Order"
                    ? "Pesanan toko"
                    : selected.jenis === "Tambahan"
                      ? "Invoice tambahan perubahan scope"
                      : "Invoice paket penerbitan"}{" "}
                  — cocokkan nominal, bank asal/tujuan, dan nama pengirim.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
                <div>
                  <PratinjauBerkas
                    path={selected.proof}
                    alt={`Bukti transfer dari ${selected.sender.name}`}
                    className="w-full border border-border"
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    Upload {selected.uploadedAt} · umur {selected.ageHours} jam
                  </p>
                </div>
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Pihak</dt>
                    <dd className="text-right font-medium">{selected.pihak}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Nama pengirim</dt>
                    <dd className="font-medium">{selected.sender.name}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Bank asal</dt>
                    <dd className="font-medium">{selected.sender.bank}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Nominal expected</dt>
                    <dd className="font-medium tabular-nums">{formatRupiah(selected.expected)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Nominal dilaporkan</dt>
                    <dd
                      className={cn(
                        "font-medium tabular-nums",
                        selected.reported !== selected.expected && "text-danger",
                      )}
                    >
                      {formatRupiah(selected.reported)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Rekening tujuan</dt>
                    <dd className="font-medium tabular-nums">{selected.targetAccount}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Tanggal transfer</dt>
                    <dd className="font-medium">{selected.transferDate}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <dt className="text-muted-foreground">Catatan pengirim</dt>
                    <dd className="max-w-56 text-right text-muted-foreground">
                      {selected.senderNote || "—"}
                    </dd>
                  </div>
                  {selected.rejectCount > 0 && (
                    <p className="rounded-md bg-danger/10 p-3 text-sm leading-6 text-danger">
                      Sudah ditolak {selected.rejectCount}/2×. Penolakan berikutnya langsung
                      mem-void tagihan — pengguna harus buat pesanan/pengajuan baru.
                    </p>
                  )}
                  {selected.reported !== selected.expected && (
                    <p className="rounded-md bg-warning/10 p-3 text-sm leading-6 text-warning">
                      Selisih {formatRupiah(Math.abs(selected.expected - selected.reported))}{" "}
                      terhadap tagihan. Nominal harus sama persis.
                    </p>
                  )}
                  {selected.jenis === "Order" ? (
                    <Link
                      to="/admin/pesanan/$kode"
                      params={{ kode: selected.reference.toUpperCase() }}
                      onClick={() => setSelectedId(null)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                    >
                      Buka detail order {selected.reference.toUpperCase()}
                    </Link>
                  ) : (
                    <Link
                      to="/admin/proyek/$id"
                      params={{ id: selected.reference.toLowerCase() }}
                      onClick={() => setSelectedId(null)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                    >
                      Buka detail proyek {selected.reference.toUpperCase()}
                    </Link>
                  )}
                </dl>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  variant="outline"
                  className="h-12 border-danger/40 text-danger hover:bg-danger/10"
                  onClick={() => setRejectOpen(true)}
                >
                  Tolak ({selected.rejectCount + 1}/2)
                </Button>
                <Button
                  className="h-12"
                  disabled={selected.reported !== selected.expected}
                  onClick={() => setConfirmOpen(true)}
                >
                  <ImageIcon aria-hidden="true" /> Verifikasi pembayaran
                </Button>
              </DialogFooter>
              {selected.reported !== selected.expected && (
                <p className="text-center text-xs text-muted-foreground">
                  Verifikasi terkunci: nominal dilaporkan tidak sama dengan tagihan.
                </p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal konfirmasi verifikasi */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Verifikasi pembayaran</DialogTitle>
            <DialogDescription>
              Aksi ini membuat tagihan lunas dan langsung memajukan workflow terkait.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Invoice</dt>
                <dd className="font-medium">{selected.invoiceCode}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Nominal</dt>
                <dd className="font-semibold tabular-nums">{formatRupiah(selected.expected)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Konsekuensi</dt>
                <dd className="text-right">
                  {selected.jenis === "Jasa"
                    ? "Proyek masuk Kurasi"
                    : selected.jenis === "Tambahan"
                      ? "Tahap produksi dibuka kembali"
                      : "Lisensi digital aktif, royalti tercatat, fisik masuk POD"}
                </dd>
              </div>
            </dl>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setConfirmOpen(false)}>
              Batal
            </Button>
            <Button className="h-11" onClick={() => selected && handleApprove(selected)}>
              Ya, verifikasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal tolak */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Tolak bukti transfer ({selected ? selected.rejectCount + 1 : 1}/2)
            </DialogTitle>
            <DialogDescription>
              {selected && selected.rejectCount + 1 >= 2
                ? "Penolakan ke-2 ini akan langsung mem-void tagihan."
                : "Alasan wajib diisi — dikirim ke pengguna dengan perpanjangan grace +24 jam untuk upload ulang."}
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="reject-reason">Alasan penolakan</Label>
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Contoh: nominal pada struk kurang Rp13.000 dari tagihan."
              className="mt-1.5 min-h-24"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setRejectOpen(false)}>
              Batal
            </Button>
            <Button
              className="h-11 bg-danger text-white hover:bg-danger/90"
              disabled={!rejectReason.trim()}
              onClick={() => selected && handleReject(selected)}
            >
              {selected && selected.rejectCount + 1 >= 2 ? "Tolak & Void Tagihan" : "Tolak bukti"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
