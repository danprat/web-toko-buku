import { createFileRoute, Link } from "@tanstack/react-router";
import { AlarmClock, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isbnQueue } from "@/lib/admin-data";
import { formatDate } from "@/lib/publishing-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/isbn")({
  head: () => ({
    meta: [
      { title: "ISBN — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "ISBN — Panel Admin" },
      {
        property: "og:description",
        content: "Pengajuan e-ISBN, penomoran per format, dan checklist legal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IsbnPage,
});

function IsbnPage() {
  const [rows, setRows] = useState(isbnQueue);
  const [dirty, setDirty] = useState<string[]>([]);

  const updateRow = (code: string, patch: Partial<(typeof isbnQueue)[number]>) => {
    setRows((current) =>
      current.map((row) => (row.projectCode === code ? { ...row, ...patch } : row)),
    );
    setDirty((current) => (current.includes(code) ? current : [...current, code]));
  };

  return (
    <AdminShell title="ISBN">
      <p className="text-sm text-muted-foreground">
        ISBN cetak & digital diajukan terpisah ke Perpustakaan Nasional RI. Item menggantung lebih
        dari 14 hari ditandai otomatis.
      </p>

      <div className="mt-6 overflow-x-auto border border-border bg-background">
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-left">
              <th className="px-4 py-3 font-medium text-muted-foreground">Proyek</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Penulis</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Tgl ajukan</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">ISBN cetak</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">ISBN digital</th>
              <th className="px-4 py-3 font-medium text-muted-foreground">Legal</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => {
              const pendingOver14 =
                row.status === "Diajukan" &&
                (new Date("2026-11-21").getTime() - new Date(row.submittedAt).getTime()) /
                  86400000 >
                  14;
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
                  <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">
                    {row.submittedAt === "—" ? "—" : formatDate(row.submittedAt)}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-4 py-4">
                    <Input
                      value={row.isbnCetak}
                      onChange={(event) =>
                        updateRow(row.projectCode, { isbnCetak: event.target.value })
                      }
                      placeholder="978-…"
                      aria-label={`ISBN cetak ${row.title}`}
                      className="h-9 w-44 text-sm"
                    />
                  </td>
                  <td className="px-4 py-4">
                    <Input
                      value={row.isbnDigital}
                      onChange={(event) =>
                        updateRow(row.projectCode, { isbnDigital: event.target.value })
                      }
                      placeholder="978-…"
                      aria-label={`ISBN digital ${row.title}`}
                      className="h-9 w-44 text-sm"
                    />
                  </td>
                  <td className="px-4 py-4">
                    <div className="grid gap-2">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={row.legal.depositEksemplar}
                          onCheckedChange={(checked) =>
                            updateRow(row.projectCode, {
                              legal: { ...row.legal, depositEksemplar: checked === true },
                            })
                          }
                        />
                        Deposit eksemplar
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={row.legal.haki}
                          onCheckedChange={(checked) =>
                            updateRow(row.projectCode, {
                              legal: { ...row.legal, haki: checked === true },
                            })
                          }
                        />
                        HAKI
                      </label>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline" className="h-9">
                        <Link to="/admin/proyek/$id" params={{ id: row.projectCode.toLowerCase() }}>
                          Proyek
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        className="h-9"
                        disabled={!dirty.includes(row.projectCode)}
                        onClick={() => {
                          setDirty((current) => current.filter((code) => code !== row.projectCode));
                          toast.success("ISBN tersimpan", {
                            description: `${row.title} — nomor per format diperbarui.`,
                          });
                        }}
                      >
                        <Check aria-hidden="true" /> Simpan
                      </Button>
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
        Format cetak tanpa ISBN tidak boleh aktif di toko; format digital tanpa ISBN digital juga
        diblokir (validasi otomatis di modul Toko).
      </p>
    </AdminShell>
  );
}
