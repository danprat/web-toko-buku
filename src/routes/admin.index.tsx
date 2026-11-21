import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookUp, ClipboardCheck, Package, Wallet } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as ReTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AdminShell } from "@/components/admin-shell";
import { MetricCard } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminQueues, recentActivities, salesDaily } from "@/lib/admin-data";
import { formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Panel Admin — Dashboard" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Panel Admin — Dashboard" },
      { property: "og:description", content: "Antrean kerja harian admin Ruang Naskah." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminDashboardPage,
});

function AdminDashboardPage() {
  const totalCetak = salesDaily.reduce((sum, day) => sum + day.cetak, 0);
  const totalDigital = salesDaily.reduce((sum, day) => sum + day.digital, 0);

  return (
    <AdminShell title="Dashboard">
      <p className="text-sm text-muted-foreground">
        Semua kartu antrean bisa diklik ke modul terkait — urutan kartu = urutan kerja hari ini.
      </p>

      <section aria-label="Antrean kerja" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Verifikasi menunggu"
          value={String(adminQueues.verifikasi)}
          hint="1 jasa · 2 order · tertua 27 jam"
          tone="warning"
          icon={ClipboardCheck}
          to="/admin/verifikasi"
        />
        <MetricCard
          label="Proyek butuh aksi"
          value={String(adminQueues.proyek)}
          hint="1 kurasi · 1 verifikasi jasa"
          tone="warning"
          icon={ClipboardCheck}
          to="/admin/proyek"
        />
        <MetricCard
          label="Order perlu cetak"
          value={String(adminQueues.pesanan)}
          hint="1 order di hari ke-5 (SLA 3–5 hari)"
          tone="warning"
          icon={Package}
          to="/admin/pesanan"
        />
        <MetricCard
          label="Royalti to-pay (Nov)"
          value={formatRupiah(adminQueues.royaltiToPay)}
          hint="3 penulis ≥ ambang"
          icon={Wallet}
          to="/admin/keuangan"
        />
      </section>

      <section
        aria-label="Penjualan buku November"
        className="mt-8 border border-border bg-background p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Penjualan buku — November</h2>
          <p className="text-sm text-muted-foreground">
            Total: {formatRupiah(734000)} · {totalCetak + totalDigital} unit ({totalCetak} cetak /{" "}
            {totalDigital} digital)
          </p>
        </div>
        <div className="mt-5 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={salesDaily} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                tickLine={false}
                axisLine={false}
              />
              <ReTooltip
                cursor={{ fill: "var(--color-accent)" }}
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid var(--color-border)",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="cetak"
                name="Cetak"
                stackId="a"
                fill="var(--color-primary)"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="digital"
                name="Digital"
                stackId="a"
                fill="#93C5FD"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Grafik cetak vs digital memisahkan warna untuk melihat campuran penjualan — basis royalti
          & POD.
        </p>
      </section>

      <section aria-label="Aktivitas terbaru" className="mt-8 border border-border bg-background">
        <h2 className="border-b border-border px-5 py-3.5 font-semibold">5 aktivitas terbaru</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Waktu</TableHead>
              <TableHead>Peristiwa</TableHead>
              <TableHead className="w-32">Jenis</TableHead>
              <TableHead className="w-28 text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentActivities.map((activity) => (
              <TableRow key={activity.event}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {activity.time}
                </TableCell>
                <TableCell className="font-medium">{activity.event}</TableCell>
                <TableCell>
                  <StatusBadge
                    status={
                      activity.kind === "verifikasi"
                        ? "Menunggu Verifikasi"
                        : activity.kind === "proyek"
                          ? "Editing"
                          : activity.kind === "order"
                            ? "Diproses"
                            : activity.kind === "reset"
                              ? "Menunggu reset kuota"
                              : "Kurasi"
                    }
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    asChild
                    size="sm"
                    variant={activity.kind === "verifikasi" ? "default" : "outline"}
                    className="h-9"
                  >
                    <Link to={activity.link}>
                      {activity.kind === "verifikasi" ? "Cek" : "Buka"}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className="mt-8 border border-border bg-background p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <BookUp className="size-4 text-primary" aria-hidden="true" /> Pengingat
        </h2>
        <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
          <li>
            •{" "}
            <Link to="/admin/isbn" className="font-medium text-primary hover:underline">
              ISBN "Arah Angin" menggantung 17 hari — periksa status Perpusnas.
            </Link>
          </li>
          <li>
            •{" "}
            <Link
              to="/admin/pesanan/$kode"
              params={{ kode: "ORD-20261116-007" }}
              className="font-medium text-primary hover:underline"
            >
              Order ORD-20261116-007 diproses cetak hari ke-5 (SLA 3–5 hari kerja).
            </Link>
          </li>
          <li>
            •{" "}
            <Link to="/admin/keuangan" className="font-medium text-primary hover:underline">
              Payout periode Nov bisa digenerate awal Des (3 penulis ≥ ambang).
            </Link>
          </li>
        </ul>
      </section>
    </AdminShell>
  );
}
