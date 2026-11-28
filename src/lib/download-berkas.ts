import { toast } from "sonner";
import { readBerkas } from "@/functions/api/berkas";

export async function downloadBerkas(
  key: string | undefined,
  fallbackName?: string,
): Promise<boolean> {
  if (!key) {
    toast.error("Berkas belum tersedia di penyimpanan", {
      description: fallbackName
        ? `${fallbackName} belum diunggah ke R2.`
        : "Kunci berkas belum tercatat.",
    });
    return false;
  }
  try {
    const res = await readBerkas({ data: { key } });
    if (!res.ok || !res.dataBase64) {
      toast.error("Gagal mengunduh berkas", {
        description: res.message ?? "Berkas tidak dapat diakses.",
      });
      return false;
    }
    const binary = atob(res.dataBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], {
      type: res.contentType ?? "application/octet-stream",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fallbackName || res.fileName || "berkas";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (err) {
    toast.error("Gagal mengunduh berkas", {
      description: err instanceof Error ? err.message : "Terjadi kesalahan jaringan.",
    });
    return false;
  }
}
