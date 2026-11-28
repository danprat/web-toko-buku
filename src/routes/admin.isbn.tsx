import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlarmClock,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Pencil,
  Send,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildPublicBookUrl, checkPerpusnasReadiness } from "@/lib/domain/state-machine";
import { formatDate } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/isbn")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  head: () => ({
    meta: [
      { title: "ISBN — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "ISBN — Panel Admin" },
      {
        property: "og:description",
        content:
          "Pengajuan e-ISBN, tautan produk Perpusnas RI, penomoran per format, dan checklist legal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IsbnPage,
});

function IsbnPage() {
  const {
    state,
    updateIsbnRecord,
    ensurePrepublishListing,
    markIsbnSubmitted,
    markIsbnIssuedAndReady,
  } = useAppStore();
  const [isbnDrafts, setIsbnDrafts] = useState<
    Record<string, { isbnCetak?: string; isbnDigital?: string }>
  >({});

  const getDraftValue = (
    projectCode: string,
    field: "isbnCetak" | "isbnDigital",
    serverValue: string,
  ) => isbnDrafts[projectCode]?.[field] ?? serverValue;

  const setDraftValue = (
    projectCode: string,
    field: "isbnCetak" | "isbnDigital",
    value: string,
  ) => {
    setIsbnDrafts((prev) => ({
      ...prev,
      [projectCode]: { ...prev[projectCode], [field]: value },
    }));
  };

  const commitIsbnDraft = async (
    projectCode: string,
    field: "isbnCetak" | "isbnDigital",
    serverValue: string,
  ) => {
    const draft = isbnDrafts[projectCode]?.[field];
    if (draft === undefined || draft === serverValue) return true;
    const res = await updateIsbnRecord(projectCode, { [field]: draft });
    if (!res.ok) {
      toast.error("Gagal menyimpan ISBN", { description: res.message });
      return false;
    }
    setIsbnDrafts((prev) => {
      const curr = { ...prev[projectCode] };
      delete curr[field];
      return { ...prev, [projectCode]: curr };
    });
    toast.success("Nomor ISBN tersimpan");
    return true;
  };

  const copyPerpusnasUrl = async (slug: string) => {
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://ruangnaskah.id";
    const fullUrl = buildPublicBookUrl(slug, origin);
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success("Link produk Perpusnas tersalin", { description: fullUrl });
    } catch {
      toast.info("Salin URL produk berikut", { description: fullUrl });
    }
  };

  return (
    <AdminShell title="ISBN">
      <p className="text-sm text-muted-foreground">
        Alur: <strong className="text-foreground">Belum diajukan → Diajukan → Terbit</strong>.
        Halaman produk <strong className="text-foreground">Pra-Terbit</strong> (
        <code className="text-xs">/buku/&lt;slug&gt;</code>) dibuat otomatis saat Proof Cetak
        disetujui agar bisa langsung dilampirkan ke portal{" "}
        <strong className="text-foreground">isbn.perpusnas.go.id</strong> (pembelian tetap dikunci
        hingga ISBN terbit &amp; slug dikunci permanen). Setelah nomor ISBN dicatat dan ditandai
        terbit, proyek otomatis maju ke tahap{" "}
        <strong className="text-foreground">Siap Terbit</strong>.
      </p>

      <div className="mt-6 overflow-x-auto border border-border bg-background">
        <table className="w-full min-w-[1220px] text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-left">
              <th className="px-4 py-3 font-medium text-muted-foreground">Proyek</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Penulis</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">
                Link Produk (Perpusnas)
              </th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Tgl ajukan</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">ISBN cetak</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">e-ISBN digital</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Legal / KCKR</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {state.isbnRecords.map((row) => {
              const project = state.projects.find((p) => p.code === row.projectCode);
              const linkedBook = state.books.find(
                (b) =>
                  (row.productSlug && b.slug === row.productSlug) || b.proyekId === row.projectId,
              );
              const readiness = checkPerpusnasReadiness(linkedBook, state.settings.brandName);
              const pendingOver14 =
                row.status === "Diajukan" &&
                row.submittedAt !== "—" &&
                (Date.now() - new Date(row.submittedAt).getTime()) / 86400000 > 14;

              return (
                <tr
                  key={row.projectCode}
                  className={cn("align-top", pendingOver14 && "bg-warning/5")}
                >
                  <td className="px-4 py-4">
                    <p className="font-semibold">{row.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{row.projectCode}</p>
                    {pendingOver14 && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-warning">
                        <AlarmClock className="size-3.5" aria-hidden="true" /> Menggantung &gt; 14
                        hari
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-4">{row.writer}</td>
                  <td className="px-4 py-4">
                    {linkedBook ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5">
                          <code className="rounded bg-surface px-1.5 py-0.5 text-xs font-medium text-foreground">
                            /buku/{linkedBook.slug}
                          </code>
                        </div>
                        {readiness.ok ? (
                          <p className="inline-flex items-center gap-1 text-xs font-medium text-success">
                            <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" /> Siap
                            Perpusnas
                          </p>
                        ) : (
                          <p className="inline-flex items-start gap-1 text-xs text-warning">
                            <AlertTriangle
                              className="mt-0.5 size-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Kurang: {readiness.missing.slice(0, 2).join(", ")}
                              {readiness.missing.length > 2 ? "…" : ""}
                            </span>
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => copyPerpusnasUrl(linkedBook.slug)}
                          >
                            <Copy className="size-3" aria-hidden="true" /> Salin Link
                          </Button>
                          <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                            <Link to="/buku/$slug" params={{ slug: linkedBook.slug }}>
                              <ExternalLink className="size-3" aria-hidden="true" /> Buka
                            </Link>
                          </Button>
                          <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                            <Link
                              to="/admin/toko/buku/$bukuId"
                              params={{ bukuId: linkedBook.slug }}
                            >
                              <Pencil className="size-3" aria-hidden="true" /> Edit
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Belum ada link pra-terbit</p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => {
                            void ensurePrepublishListing(row.projectId).then((res) => {
                              if (res.ok) toast.success(res.message);
                              else toast.error(res.message);
                            });
                          }}
                        >
                          <Link2 className="size-3.5" aria-hidden="true" /> Buat Link Pra-Terbit
                        </Button>
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">
                    {row.submittedAt === "—" ? "—" : formatDate(row.submittedAt)}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-4 py-4">
                    <Input
                      value={getDraftValue(row.projectCode, "isbnCetak", row.isbnCetak)}
                      onChange={(event) =>
                        setDraftValue(row.projectCode, "isbnCetak", event.target.value)
                      }
                      onBlur={() =>
                        void commitIsbnDraft(row.projectCode, "isbnCetak", row.isbnCetak)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void commitIsbnDraft(row.projectCode, "isbnCetak", row.isbnCetak);
                        }
                      }}
                      placeholder="978-623-…"
                      aria-label={`ISBN cetak ${row.title}`}
                      className="h-9 w-40 text-sm"
                    />
                  </td>
                  <td className="px-4 py-4">
                    <Input
                      value={getDraftValue(row.projectCode, "isbnDigital", row.isbnDigital)}
                      onChange={(event) =>
                        setDraftValue(row.projectCode, "isbnDigital", event.target.value)
                      }
                      onBlur={() =>
                        void commitIsbnDraft(row.projectCode, "isbnDigital", row.isbnDigital)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void commitIsbnDraft(row.projectCode, "isbnDigital", row.isbnDigital);
                        }
                      }}
                      placeholder="978-623-…"
                      aria-label={`ISBN digital ${row.title}`}
                      className="h-9 w-40 text-sm"
                    />
                  </td>
                  <td className="px-4 py-4">
                    <div className="grid gap-2">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={row.legal.depositEksemplar}
                          onCheckedChange={async (checked) => {
                            const res = await updateIsbnRecord(row.projectCode, {
                              legal: { ...row.legal, depositEksemplar: checked === true },
                            });
                            if (!res.ok) toast.error(res.message);
                            else toast.success(res.message);
                          }}
                        />
                        Deposit KCKR (pasca-terbit)
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={row.legal.haki}
                          onCheckedChange={async (checked) => {
                            const res = await updateIsbnRecord(row.projectCode, {
                              legal: { ...row.legal, haki: checked === true },
                            });
                            if (!res.ok) toast.error(res.message);
                            else toast.success(res.message);
                          }}
                        />
                        HAKI
                      </label>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button asChild size="sm" variant="outline" className="h-9">
                        <Link to="/admin/proyek/$id" params={{ id: row.projectId }}>
                          Proyek
                        </Link>
                      </Button>

                      {row.status === "Belum diajukan" && (
                        <Button
                          size="sm"
                          className="h-9"
                          onClick={() => {
                            void markIsbnSubmitted(row.projectCode).then((res) => {
                              if (res.ok) {
                                toast.success("Status ISBN: Diajukan ke Perpusnas", {
                                  description: res.message,
                                });
                              } else {
                                toast.error("Syarat link Perpusnas belum lengkap", {
                                  description: res.message,
                                });
                              }
                            });
                          }}
                        >
                          <Send className="size-3.5" aria-hidden="true" /> Tandai Diajukan
                        </Button>
                      )}

                      {row.status !== "Terbit" && (
                        <Button
                          size="sm"
                          className="h-9"
                          disabled={
                            !getDraftValue(row.projectCode, "isbnCetak", row.isbnCetak).trim() &&
                            !getDraftValue(row.projectCode, "isbnDigital", row.isbnDigital).trim()
                          }
                          onClick={async () => {
                            const draftCetak = getDraftValue(
                              row.projectCode,
                              "isbnCetak",
                              row.isbnCetak,
                            );
                            const draftDigital = getDraftValue(
                              row.projectCode,
                              "isbnDigital",
                              row.isbnDigital,
                            );
                            if (draftCetak !== row.isbnCetak || draftDigital !== row.isbnDigital) {
                              const saved = await updateIsbnRecord(row.projectCode, {
                                isbnCetak: draftCetak,
                                isbnDigital: draftDigital,
                              });
                              if (!saved.ok) {
                                toast.error(saved.message);
                                return;
                              }
                            }
                            const res = await markIsbnIssuedAndReady(row.projectCode);
                            if (res.ok) toast.success(res.message);
                            else toast.error(res.message);
                          }}
                        >
                          <Check aria-hidden="true" /> ISBN Terbit → Siap Terbit
                        </Button>
                      )}

                      {row.status === "Terbit" && project?.status === "siap_terbit" && (
                        <Button asChild size="sm" className="h-9">
                          <Link
                            to="/admin/toko/buku/$bukuId"
                            params={{ bukuId: linkedBook?.slug ?? "baru" }}
                            search={{ proyekId: row.projectId }}
                          >
                            Siap Terbit <ArrowRight aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
        <Label className="font-medium text-foreground">Catatan:</Label>
        Tautan produk Pra-Terbit wajib memiliki sampul, sinopsis, penerbit, jumlah halaman, dimensi,
        dan rencana format agar lolos verifikasi Perpusnas RI. Format cetak/digital tetap terkunci
        dari pembelian hingga nomor ISBN terbit dan buku resmi dirilis.
      </p>
    </AdminShell>
  );
}
