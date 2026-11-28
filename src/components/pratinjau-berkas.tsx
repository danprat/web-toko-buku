// Pratinjau berkas: path statis ("/bukti/…") langsung; kunci R2 ("proofs/…", dsb.)
// ditarik lewat RPC readBerkas lalu dirender sebagai data URL.
import { useEffect, useState } from "react";
import { FileWarning, Loader2 } from "lucide-react";

import { readBerkas } from "@/functions/api/berkas";
import { cn } from "@/lib/utils";

export function PratinjauBerkas({
  path,
  alt,
  className,
}: {
  path: string;
  alt: string;
  className?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const isStatic = path.startsWith("/");

  useEffect(() => {
    if (isStatic) return;
    let active = true;
    setDataUrl(null);
    setError("");
    void readBerkas({ data: { key: path } }).then((result) => {
      if (!active) return;
      if (!result.ok || !result.dataBase64) {
        setError(result.message ?? "Berkas tidak dapat dimuat.");
        return;
      }
      setDataUrl(`data:${result.contentType};base64,${result.dataBase64}`);
    });
    return () => {
      active = false;
    };
  }, [path, isStatic]);

  if (isStatic) {
    return <img src={path} alt={alt} className={cn(className)} />;
  }
  if (error) {
    return (
      <span className="inline-flex items-center gap-2 rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">
        <FileWarning className="size-4" aria-hidden="true" /> {error}
      </span>
    );
  }
  if (!dataUrl) {
    return (
      <span className="inline-flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Memuat berkas…
      </span>
    );
  }
  return <img src={dataUrl} alt={alt} className={cn(className)} />;
}
