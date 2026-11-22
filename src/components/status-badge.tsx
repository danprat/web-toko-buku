import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type StatusTone = "warning" | "info" | "success" | "danger" | "neutral" | "primary";

const toneClasses: Record<StatusTone, string> = {
  warning: "border-warning/30 bg-warning/10 text-warning",
  info: "border-transparent bg-info-soft text-info-foreground",
  success: "border-success/30 bg-success/10 text-success",
  danger: "border-danger/30 bg-danger/10 text-danger",
  neutral: "border-transparent bg-muted text-muted-foreground",
  primary: "border-transparent bg-primary text-primary-foreground",
};

const statusTone: Record<string, StatusTone> = {
  "Menunggu Pembayaran": "warning",
  "Menunggu Verifikasi": "warning",
  "Menunggu Persetujuan": "warning",
  "Menunggu Transfer": "warning",
  "Menunggu transfer": "warning",
  "Menunggu reset kuota": "warning",
  "Menunggu Review": "warning",
  "Rolled over": "warning",
  Kurasi: "info",
  "Kurasi Naskah": "info",
  Editing: "info",
  "Layout & Cover": "info",
  "Proof Cetak": "info",
  ISBN: "info",
  "Siap Terbit": "info",
  "Pra-Terbit (ISBN)": "info",
  "Proses Pengajuan ISBN": "info",
  "Segera Terbit": "info",
  Diproses: "info",
  "Diproses Cetak": "info",
  Dikemas: "info",
  Dikirim: "info",
  "Permintaan dikirim": "info",
  Selesai: "success",
  Terbit: "success",
  Aktif: "success",
  Dibayar: "success",
  Terverifikasi: "success",
  "Ditolak — Refund": "danger",
  Refund: "danger",
  "Refund Sebagian": "warning",
  Ditolak: "danger",
  "Nonaktif (direfund)": "danger",
  "Bukti terkirim": "success",
  Dibatalkan: "neutral",
  Draft: "neutral",
  Arsip: "neutral",
  Nonaktif: "neutral",
  "Belum diajukan": "neutral",
  Diajukan: "info",
  Terkunci: "neutral",
};

export function toneForStatus(status: string): StatusTone {
  if (statusTone[status]) return statusTone[status];
  if (/menunggu|gantung|rolled|review/i.test(status)) return "warning";
  if (/selesai|terbit|aktif|dibayar|terverifikasi/i.test(status)) return "success";
  if (/tolak|refund|batal|nonaktif/i.test(status)) return "danger";
  if (/proses|kirim|kurasi|editing/i.test(status)) return "info";
  return "neutral";
}

export function StatusBadge({
  status,
  tone,
  className,
}: {
  status: string;
  tone?: StatusTone;
  className?: string;
}) {
  const resolved = tone ?? toneForStatus(status);
  return (
    <Badge className={cn("rounded-full whitespace-nowrap", toneClasses[resolved], className)}>
      {status}
    </Badge>
  );
}
