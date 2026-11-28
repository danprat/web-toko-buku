import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { FileText, ImageIcon, UploadCloud } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore, type ProofPayload } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

const MAX_SIZE = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "application/pdf"];

export function UploadBukti({
  amount,
  title = "Upload bukti transfer",
  reference,
  onSubmitProof,
}: {
  amount: number;
  title?: string;
  reference?: string;
  onSubmitProof?: (
    payload: ProofPayload,
    file: File,
  ) => Promise<{ ok: boolean; message?: string }> | void;
}) {
  const { state } = useAppStore();
  const activeAccounts = useMemo(
    () => state.settings.bankAccounts.filter((b) => b.active),
    [state.settings.bankAccounts],
  );
  const qris = state.settings.qris;
  const activeQris = qris?.active && qris.imageUrl ? qris : null;
  const qrisTargetLabel = activeQris ? `QRIS — ${activeQris.merchantName}` : null;
  const validTargets = useMemo(
    () => [
      ...activeAccounts.map((acc) => `${acc.bank} ${acc.number}`),
      ...(qrisTargetLabel ? [qrisTargetLabel] : []),
    ],
    [activeAccounts, qrisTargetLabel],
  );
  const defaultTarget = validTargets[0] ?? "BCA 3820 1188 42";

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderBank, setSenderBank] = useState("");
  const [targetAccount, setTargetAccount] = useState(defaultTarget);
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [senderNote, setSenderNote] = useState("");
  const [nominal, setNominal] = useState(String(amount));
  const [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNominal(String(amount));
  }, [amount]);

  useEffect(() => {
    if (validTargets.length > 0 && !validTargets.includes(targetAccount)) {
      setTargetAccount(validTargets[0]!);
    }
  }, [validTargets, targetAccount]);

  useEffect(() => {
    if (!file || file.type === "application/pdf") {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const acceptFile = (picked: File) => {
    setError("");
    if (!ACCEPTED.includes(picked.type)) {
      setError("Format harus JPG, PNG, atau PDF.");
      return;
    }
    if (picked.size > MAX_SIZE) {
      setError("Ukuran file melebihi 5 MB. Kompres gambar lalu coba lagi.");
      return;
    }
    setFile(picked);
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    if (!picked) return;
    acceptFile(picked);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const picked = event.dataTransfer.files?.[0];
    if (picked) acceptFile(picked);
  };

  const nominalNumber = Number(nominal.replace(/[^\d]/g, ""));
  const nominalMismatch = nominalNumber !== amount;
  const fileMissing = !file;
  const canSubmit =
    Boolean(file) &&
    !nominalMismatch &&
    senderName.trim().length > 1 &&
    senderBank.trim().length > 1 &&
    Boolean(targetAccount) &&
    Boolean(transferDate);

  const submit = async () => {
    if (!canSubmit || !file) return;
    const payload: ProofPayload = {
      senderName: senderName.trim(),
      senderBank: senderBank.trim(),
      targetAccount,
      transferDate,
      senderNote: senderNote.trim(),
      nominal: nominalNumber,
    };
    const result = await onSubmitProof?.(payload, file);
    if (result && !result.ok) {
      toast.error("Bukti transfer gagal terkirim", {
        description: result.message ?? "Periksa kembali data bukti transfer Anda.",
      });
      return;
    }
    setDone(true);
    toast.success("Bukti transfer terkirim", {
      description:
        "Masuk antrean Verifikasi Pembayaran admin (maks. 24 jam). Status telah diperbarui.",
    });
  };

  if (done) {
    return (
      <div className="border border-success/40 bg-success/10 p-5">
        <h3 className="font-semibold text-success">Bukti transfer terkirim</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {file?.name} · {formatRupiah(nominalNumber)} ke {targetAccount} · transfer {transferDate}
          {reference ? ` · ${reference}` : ""}
        </p>
        <p className="mt-2 text-sm">
          Status sekarang: <span className="font-semibold">Menunggu verifikasi admin</span> —
          diperiksa maksimal 24 jam.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-4 h-11"
          onClick={() => setDone(false)}
        >
          Kirim ulang bukti
        </Button>
      </div>
    );
  }

  return (
    <div className="border border-border bg-background p-5">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Foto/scan struk transfer (JPG, PNG, atau PDF, maksimal 5 MB).
      </p>

      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        className={cn(
          "mt-4 grid min-h-36 place-items-center border-2 border-dashed px-4 py-6 text-center transition-colors",
          error
            ? "border-danger bg-danger/5"
            : "border-border hover:border-primary/50 hover:bg-surface",
        )}
      >
        {preview ? (
          <img
            src={preview}
            alt="Pratinjau bukti transfer"
            className="max-h-56 rounded-md object-contain"
          />
        ) : file ? (
          <span className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm">
            <FileText className="size-4 text-primary" aria-hidden="true" />
            {file.name}
            <span className="text-muted-foreground">· {(file.size / 1024).toFixed(0)} KB</span>
          </span>
        ) : (
          <div>
            <UploadCloud className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
            <p className="mt-2 text-sm">Tarik file ke sini atau pilih dari perangkat</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-11"
              onClick={() => input.current?.click()}
            >
              <ImageIcon aria-hidden="true" /> Pilih file
            </Button>
          </div>
        )}
        {file && (
          <Button
            type="button"
            variant="link"
            className="mt-2 h-9"
            onClick={() => input.current?.click()}
          >
            Ganti file
          </Button>
        )}
      </div>
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        className="hidden"
        onChange={onPick}
        aria-label="Pilih file bukti transfer"
      />

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label htmlFor="upload-sender-name">Nama pengirim</Label>
          <Input
            id="upload-sender-name"
            value={senderName}
            onChange={(event) => setSenderName(event.target.value)}
            className="mt-1.5 h-11"
            placeholder="Sesuai struk transfer"
          />
        </div>
        <div>
          <Label htmlFor="upload-sender-bank">Bank / e-wallet asal</Label>
          <Input
            id="upload-sender-bank"
            value={senderBank}
            onChange={(event) => setSenderBank(event.target.value)}
            className="mt-1.5 h-11"
            placeholder="Contoh: BCA / GoPay / OVO / DANA"
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="upload-target-bank">Rekening / metode tujuan</Label>
          <Select value={targetAccount} onValueChange={setTargetAccount}>
            <SelectTrigger id="upload-target-bank" className="mt-1.5 h-11 w-full">
              <SelectValue placeholder="Pilih metode tujuan" />
            </SelectTrigger>
            <SelectContent>
              {activeAccounts.map((acc) => {
                const label = `${acc.bank} ${acc.number}`;
                return (
                  <SelectItem key={acc.id} value={label}>
                    {label} — a.n. {acc.holder}
                  </SelectItem>
                );
              })}
              {qrisTargetLabel && activeQris && (
                <SelectItem value={qrisTargetLabel}>
                  {qrisTargetLabel}
                  {activeQris.nmid ? ` (${activeQris.nmid})` : ""}
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="upload-transfer-date">Tanggal transfer</Label>
          <Input
            id="upload-transfer-date"
            type="date"
            value={transferDate}
            onChange={(event) => setTransferDate(event.target.value)}
            className="mt-1.5 h-11"
          />
        </div>
        <div className="sm:col-span-3">
          <Label htmlFor="upload-sender-note">Catatan untuk admin (opsional)</Label>
          <Input
            id="upload-sender-note"
            value={senderNote}
            onChange={(event) => setSenderNote(event.target.value)}
            className="mt-1.5 h-11"
            placeholder="Contoh: transfer via m-banking jam 20.40"
          />
        </div>
      </div>
      <div className="mt-4">
        <Label htmlFor="upload-nominal">Nominal transfer</Label>
        <div className="mt-1.5 flex items-center gap-3">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              Rp
            </span>
            <Input
              id="upload-nominal"
              value={nominal ? nominalNumber.toLocaleString("id-ID") : ""}
              onChange={(event) => setNominal(event.target.value.replace(/[^\d]/g, ""))}
              inputMode="numeric"
              className={cn("h-11 pl-9", nominalMismatch && "border-danger ring-1 ring-danger")}
            />
          </div>
          <p className="shrink-0 text-sm text-muted-foreground">
            Tagihan: <span className="font-semibold text-foreground">{formatRupiah(amount)}</span>
          </p>
        </div>
        {nominalNumber > amount && (
          <p className="mt-1.5 text-sm text-danger" role="alert">
            Nominal melebihi tagihan — admin menolak bila tidak sama persis.
          </p>
        )}
        {nominalNumber > 0 && nominalNumber < amount && (
          <p className="mt-1.5 text-sm text-danger" role="alert">
            Nominal kurang dari tagihan — periksa kembali jumlah transfer Anda.
          </p>
        )}
      </div>

      <Button
        type="button"
        className="mt-5 h-12 w-full sm:w-auto"
        onClick={submit}
        disabled={!canSubmit}
      >
        Kirim bukti transfer
      </Button>
      {fileMissing && (
        <p className="mt-2 text-xs text-muted-foreground">
          Lampirkan bukti transfer untuk mengaktifkan tombol kirim.
        </p>
      )}
    </div>
  );
}
