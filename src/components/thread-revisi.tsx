import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { FileText, Lock, Paperclip, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { downloadBerkas } from "@/lib/download-berkas";
import { cn } from "@/lib/utils";

export type ThreadMsg = {
  id?: string;
  role: "admin" | "penulis";
  time: string;
  text: string;
  file?: { name: string; size: string; key?: string | undefined };
};

export function ThreadRevisi({
  messages,
  actorRole,
  label = "Diskusi revisi",
  locked = false,
  onSend,
  className,
}: {
  messages: ThreadMsg[];
  actorRole: "admin" | "penulis";
  label?: string;
  locked?: boolean;
  onSend?: (text: string, file?: File) => Promise<{ ok: boolean; message?: string }> | void;
  className?: string;
}) {
  const [thread, setThread] = useState<ThreadMsg[]>(messages);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setThread(messages);
  }, [messages]);

  const onPickFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAttachment(file);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || locked || sending) return;
    if (onSend) {
      setSending(true);
      try {
        const res = await onSend(text, attachment ?? undefined);
        if (res && !res.ok) {
          toast.error("Gagal mengirim pesan", {
            description: res.message ?? "Terjadi kesalahan saat mengirim pesan.",
          });
          return;
        }
      } catch (err) {
        toast.error("Gagal mengirim pesan", {
          description:
            err instanceof Error ? err.message : "Terjadi kesalahan saat mengirim pesan.",
        });
        return;
      } finally {
        setSending(false);
      }
    } else {
      setThread((current) => [
        ...current,
        {
          role: actorRole,
          time: "Baru saja",
          text,
          ...(attachment
            ? {
                file: {
                  name: attachment.name,
                  size: `${Math.max(1, Math.round(attachment.size / 1024))} KB`,
                },
              }
            : {}),
        },
      ]);
    }
    setDraft("");
    setAttachment(null);
    if (fileInput.current) fileInput.current.value = "";
    toast.success("Pesan terkirim", { description: "Balasan tercatat di thread tahap ini." });
  };

  return (
    <div className={cn("border border-border bg-background", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold">{label}</h3>
          <p className="text-xs text-muted-foreground">
            {actorRole === "penulis"
              ? "Pesan admin tampil di kiri, balasan Anda di kanan."
              : "Pesan penulis tampil di kanan, balasan admin di kiri."}
          </p>
        </div>
        {locked && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Lock className="size-3" aria-hidden="true" /> Tahap terkunci
          </span>
        )}
      </div>
      <div className="space-y-4 px-4 py-4">
        {thread.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Belum ada pesan pada tahap ini.
          </p>
        )}
        {thread.map((message, index) => {
          const isActor = message.role === actorRole;
          return (
            <div
              key={message.id ?? `${message.time}-${index}`}
              className={cn("flex", isActor ? "justify-end" : "justify-start")}
            >
              <div
                className={cn("max-w-[85%] sm:max-w-[70%]", isActor ? "items-end" : "items-start")}
              >
                <p className="mb-1 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {message.role === "admin" ? "Admin" : "Penulis"}
                  </span>{" "}
                  · {message.time}
                </p>
                <div
                  className={cn(
                    "rounded-lg px-3.5 py-2.5 text-sm leading-6",
                    message.role === "admin"
                      ? "bg-info-soft text-info-foreground"
                      : "bg-secondary text-secondary-foreground",
                  )}
                >
                  <p>{message.text}</p>
                  {message.file &&
                    (message.file.key ? (
                      <button
                        type="button"
                        onClick={() => void downloadBerkas(message.file?.key, message.file?.name)}
                        className="mt-2 inline-flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground hover:border-primary/60 hover:text-primary"
                      >
                        <FileText className="size-3.5 text-primary" aria-hidden="true" />
                        {message.file.name}
                        <span className="text-muted-foreground">· {message.file.size}</span>
                      </button>
                    ) : (
                      <span className="mt-2 inline-flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs">
                        <FileText className="size-3.5 text-primary" aria-hidden="true" />
                        {message.file.name}
                        <span className="text-muted-foreground">· {message.file.size}</span>
                      </span>
                    ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {!locked && (
        <form onSubmit={submit} className="border-t border-border p-4">
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Tulis komentar…"
            className="min-h-20 resize-none"
            aria-label="Tulis komentar revisi"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <input
                ref={fileInput}
                type="file"
                className="hidden"
                onChange={onPickFile}
                aria-label="Lampirkan file"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 shrink-0"
                onClick={() => fileInput.current?.click()}
              >
                <Paperclip aria-hidden="true" /> Lampirkan
              </Button>
              {attachment && (
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-md bg-info-soft px-2.5 py-1.5 text-xs text-info-foreground">
                  <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{attachment.name}</span>
                  <span className="shrink-0">
                    ·{" "}
                    {attachment.size >= 1024 * 1024
                      ? `${(attachment.size / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
                      : `${Math.max(1, Math.round(attachment.size / 1024))} KB`}
                  </span>
                </span>
              )}
            </div>
            <Button type="submit" className="h-11 shrink-0" disabled={!draft.trim() || sending}>
              <Send aria-hidden="true" /> {sending ? "Mengirim…" : "Kirim"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
