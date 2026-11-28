// Pratinjau berkas: path statis ("/bukti/…") langsung; kunci R2 ("proofs/…", dsb.)
// ditarik lewat RPC readBerkas lalu dirender sesuai contentType (gambar atau PDF).
import { useEffect, useState } from "react";
import { FileText, FileWarning, Loader2 } from "lucide-react";

import { readBerkas } from "@/functions/api/berkas";
import { cn } from "@/lib/utils";

type LoadedFile = {
  url: string;
  contentType: string;
  fileName: string;
};

export function PratinjauBerkas({
  path,
  alt,
  className,
}: {
  path: string;
  alt: string;
  className?: string;
}) {
  const [loaded, setLoaded] = useState<LoadedFile | null>(null);
  const [error, setError] = useState("");
  const isStatic = path.startsWith("/");

  useEffect(() => {
    if (isStatic) return;
    let active = true;
    let objectUrl: string | null = null;
    setLoaded(null);
    setError("");
    void readBerkas({ data: { key: path } }).then((result) => {
      if (!active) return;
      if (!result.ok || !result.dataBase64) {
        setError(result.message ?? "Berkas tidak dapat dimuat.");
        return;
      }
      const binary = atob(result.dataBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const contentType = result.contentType ?? "application/octet-stream";
      const blob = new Blob([bytes], { type: contentType });
      objectUrl = URL.createObjectURL(blob);
      setLoaded({
        url: objectUrl,
        contentType,
        fileName: result.fileName ?? path.split("/").pop() ?? "berkas",
      });
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, isStatic]);

  if (isStatic) {
    if (path.toLowerCase().endsWith(".pdf")) {
      return (
        <div className="space-y-2">
          <iframe
            src={path}
            title={alt}
            className={cn("h-72 w-full border border-border bg-background", className)}
          />
          <a
            href={path}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            Buka / Unduh PDF
          </a>
        </div>
      );
    }
    return <img src={path} alt={alt} className={cn(className)} />;
  }
  if (error) {
    return (
      <span className="inline-flex items-center gap-2 rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">
        <FileWarning className="size-4" aria-hidden="true" /> {error}
      </span>
    );
  }
  if (!loaded) {
    return (
      <span className="inline-flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Memuat berkas…
      </span>
    );
  }
  if (loaded.contentType === "application/pdf" || loaded.fileName.toLowerCase().endsWith(".pdf")) {
    return (
      <div className="space-y-2">
        <iframe
          src={loaded.url}
          title={alt}
          className={cn("h-72 w-full border border-border bg-background", className)}
        />
        <a
          href={loaded.url}
          target="_blank"
          rel="noreferrer"
          download={loaded.fileName}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          Buka / Unduh PDF ({loaded.fileName})
        </a>
      </div>
    );
  }
  if (loaded.contentType.startsWith("image/")) {
    return <img src={loaded.url} alt={alt} className={cn(className)} />;
  }
  return (
    <a
      href={loaded.url}
      download={loaded.fileName}
      className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-primary hover:underline"
    >
      <FileText className="size-4" aria-hidden="true" /> Unduh {loaded.fileName}
    </a>
  );
}
