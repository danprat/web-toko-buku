import { Check, Copy, Download, Maximize2, QrCode } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAppStore } from "@/lib/store/app-store";

/** Daftar rekening bank aktif & QRIS statis platform untuk halaman pembayaran pembaca dan penulis. */
export function MetodePembayaran({ className = "mt-4" }: { className?: string }) {
  const { state } = useAppStore();
  const [copied, setCopied] = useState("");
  const [qrisPreviewOpen, setQrisPreviewOpen] = useState(false);

  const activeBankAccounts = state.settings.bankAccounts.filter((b) => b.active);
  const qris = state.settings.qris;
  const activeQris = qris?.active && qris.imageUrl ? qris : null;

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
    <div className={`${className} space-y-4`}>
      {activeBankAccounts.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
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
      )}

      {activeQris && (
        <div className="flex flex-col gap-4 border border-border bg-surface p-4 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => setQrisPreviewOpen(true)}
            className="mx-auto shrink-0 border border-border bg-white p-2 transition-colors hover:border-primary sm:mx-0"
            aria-label="Perbesar gambar QRIS"
          >
            <img
              src={activeQris.imageUrl}
              alt={`QRIS ${activeQris.merchantName}`}
              className="size-36 object-contain"
            />
          </button>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <QrCode className="size-4 text-primary" aria-hidden="true" />
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Pembayaran QRIS
              </p>
            </div>
            <p className="font-semibold">{activeQris.merchantName}</p>
            {activeQris.nmid && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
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
            <p className="text-xs leading-5 text-muted-foreground">
              Scan kode QR lewat mobile banking atau e-wallet sesuai nominal tagihan, lalu upload
              bukti pembayaran di bawah dengan metode tujuan{" "}
              <span className="font-medium text-foreground">QRIS — {activeQris.merchantName}</span>.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => setQrisPreviewOpen(true)}
              >
                <Maximize2 className="size-3.5" aria-hidden="true" /> Perbesar QRIS
              </Button>
              <Button asChild type="button" variant="outline" size="sm" className="h-9">
                <a href={activeQris.imageUrl} download={`QRIS-${activeQris.merchantName}.png`}>
                  <Download className="size-3.5" aria-hidden="true" /> Unduh QRIS
                </a>
              </Button>
            </div>
          </div>

          <Dialog open={qrisPreviewOpen} onOpenChange={setQrisPreviewOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>QRIS · {activeQris.merchantName}</DialogTitle>
              </DialogHeader>
              <div className="grid place-items-center border border-border bg-white p-4">
                <img
                  src={activeQris.imageUrl}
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
        </div>
      )}
    </div>
  );
}
