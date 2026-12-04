import { Check, Copy, Download, Maximize2, QrCode } from "lucide-react";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAppStore } from "@/lib/store/app-store";
import { convertQRIS } from "@/lib/qris/converter";
import { formatRupiah } from "@/lib/publishing-data";

/** Daftar rekening bank aktif & QRIS statis platform untuk halaman pembayaran pembaca dan penulis. */
export function MetodePembayaran({
  className = "mt-4",
  amount,
}: {
  className?: string;
  amount?: number;
}) {
  const { state } = useAppStore();
  const [copied, setCopied] = useState("");
  const [qrisPreviewOpen, setQrisPreviewOpen] = useState(false);

  const activeBankAccounts = state.settings.bankAccounts.filter((b) => b.active);
  const qris = state.settings.qris;
  const activeQris = qris?.active && qris.imageUrl ? qris : null;
  const [dynamicQrisUrl, setDynamicQrisUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!activeQris?.payload || !amount || amount <= 0) {
      setDynamicQrisUrl(null);
      return;
    }
    try {
      const payload = convertQRIS(activeQris.payload, { amount: Math.round(amount) });
      void QRCode.toDataURL(payload, { width: 420, margin: 2 }).then((url) => {
        if (!cancelled) setDynamicQrisUrl(url);
      });
    } catch {
      setDynamicQrisUrl(null);
    }
    return () => {
      cancelled = true;
    };
  }, [activeQris?.payload, amount]);
  const qrisImageUrl = dynamicQrisUrl ?? activeQris?.imageUrl;

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ""));
      setCopied(value);
      toast.success(`${label} tersalin`);
    } catch {
      toast.error("Gagal menyalin", { description: "Salin manual dari teks yang tampil." });
    }
  };

  if (activeBankAccounts.length === 0 && !activeQris) {
    return (
      <div
        className={`${className} border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground`}
      >
        Metode pembayaran belum dikonfigurasi. Hubungi admin ({state.settings.supportContact}).
      </div>
    );
  }

  return (
    <div className={`${className} space-y-5`}>
      {activeQris && (
        <section
          className="overflow-hidden border border-primary/25 bg-primary/[0.03]"
          aria-label="Pembayaran QRIS"
        >
          <div className="border-b border-primary/15 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                  <QrCode className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                    Rekomendasi pembayaran
                  </p>
                  <h3 className="font-semibold text-foreground">Bayar dengan QRIS</h3>
                </div>
              </div>
              {dynamicQrisUrl && amount ? (
                <span className="border border-primary/20 bg-background px-3 py-1.5 text-sm font-semibold tabular-nums text-primary">
                  {formatRupiah(amount)}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-center sm:p-6">
            <button
              type="button"
              onClick={() => setQrisPreviewOpen(true)}
              className="mx-auto shrink-0 border-2 border-primary/20 bg-white p-3 shadow-sm transition hover:border-primary/60 hover:shadow-md sm:mx-0"
              aria-label="Perbesar gambar QRIS"
            >
              <img
                src={qrisImageUrl}
                alt={`QRIS ${activeQris.merchantName}`}
                className="size-56 object-contain sm:size-64"
              />
            </button>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <p className="text-lg font-semibold">{activeQris.merchantName}</p>
                {activeQris.nmid && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">NMID: {activeQris.nmid}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => copyValue(activeQris.nmid!, "NMID QRIS")}
                    >
                      {copied === activeQris.nmid ? (
                        <Check className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )}
                      {copied === activeQris.nmid ? "Tersalin" : "Salin NMID"}
                    </Button>
                  </div>
                )}
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                {dynamicQrisUrl
                  ? `Scan QRIS dinamis ${formatRupiah(amount ?? 0)}. Nominal sudah terisi otomatis.`
                  : "Scan kode QR menggunakan mobile banking atau e-wallet sesuai nominal tagihan."}
              </p>
              <p className="border-l-2 border-primary/40 pl-3 text-sm leading-6 text-foreground">
                Setelah membayar, upload bukti pembayaran di bawah. Pembayaran tetap diverifikasi
                manual oleh admin.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10"
                  onClick={() => setQrisPreviewOpen(true)}
                >
                  <Maximize2 className="size-3.5" aria-hidden="true" /> Perbesar QRIS
                </Button>
                <Button asChild type="button" variant="outline" size="sm" className="h-10">
                  <a href={qrisImageUrl} download={`QRIS-${activeQris.merchantName}.png`}>
                    <Download className="size-3.5" aria-hidden="true" /> Unduh QRIS
                  </a>
                </Button>
              </div>
            </div>
          </div>

          <Dialog open={qrisPreviewOpen} onOpenChange={setQrisPreviewOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>QRIS · {activeQris.merchantName}</DialogTitle>
              </DialogHeader>
              <div className="grid place-items-center border border-border bg-white p-4">
                <img
                  src={qrisImageUrl}
                  alt={`QRIS ${activeQris.merchantName}`}
                  className="max-h-96 w-full object-contain"
                />
              </div>
              {activeQris.nmid && (
                <p className="text-center text-xs text-muted-foreground tabular-nums">
                  NMID: {activeQris.nmid}
                </p>
              )}
            </DialogContent>
          </Dialog>
        </section>
      )}

      {activeBankAccounts.length > 0 && (
        <section className="border border-border bg-surface/60 p-4" aria-label="Transfer bank">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Alternatif: transfer bank</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Gunakan jika tidak dapat membayar melalui QRIS.
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {activeBankAccounts.length} rekening aktif
            </span>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {activeBankAccounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-3 border border-border bg-background px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {account.bank}
                  </p>
                  <p className="truncate text-sm font-semibold tabular-nums">{account.number}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    a.n. {account.holder}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 shrink-0 px-2 text-xs"
                  onClick={() => copyValue(account.number, `Rekening ${account.bank}`)}
                >
                  {copied === account.number ? (
                    <Check className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3.5" aria-hidden="true" />
                  )}
                  {copied === account.number ? "Tersalin" : "Salin"}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
