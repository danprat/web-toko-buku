import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  BookUp,
  ClipboardCheck,
  Package,
  PenLine,
  Wallet,
} from "lucide-react";
import { useMemo } from "react";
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
import { formatDate, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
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
  const { state } = useAppStore();

  const verifikasiCount = state.verifications.length;
  const oldestVer = state.verifications.reduce((max, v) => Math.max(max, v.ageHours), 0);

  const proyekNeedAction = state.projects.filter(
    (p) =>
      p.status === "kurasi" ||
      p.status === "siap_terbit" ||
      (["editing", "layout_cover", "proof_cetak"].includes(p.status) &&
        p.stageStatus !== "menunggu_approval"),
  );

  const ordersNeedPod = state.orders.filter((o) =>
    ["dibayar", "diproses_cetak", "dikemas"].includes(o.status),
  );

  const pendingPayouts = state.payouts.filter((p) => p.status === "Menunggu transfer");
  const royaltiToPay = pendingPayouts.reduce((sum, p) => sum + p.net, 0);
  const publishedBooksCount = state.books.filter((b) => b.status === "terbit").length;

  const paidOrders = useMemo(
    () =>
      state.orders.filter(
        (o) =>
          o.jenis === "pembaca" &&
          !["menunggu_pembayaran", "menunggu_verifikasi", "dibatalkan", "direfund"].includes(
            o.status,
          ),
      ),
    [state.orders],
  );

  const { salesDaily, totalCetakUnits, totalDigitalUnits, totalBookRevenue } = useMemo(() => {
    const byDate = new Map<string, { day: string; cetak: number; digital: number }>();
    let cetakUnits = 0;
    let digitalUnits = 0;
    let bookRevenue = 0;

    for (const order of paidOrders) {
      const label = formatDate(order.date).replace(" 2026", "");
      const bucket = byDate.get(order.date) ?? { day: label, cetak: 0, digital: 0 };
      for (const item of order.items) {
        if (item.refunded) continue;
        bookRevenue += item.price * item.qty;
        if (item.jenis === "fisik") {
          bucket.cetak += item.qty;
          cetakUnits += item.qty;
        } else {
          bucket.digital += item.qty;
          digitalUnits += item.qty;
        }
      }
      byDate.set(order.date, bucket);
    }

    const sorted = [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);

    return {
      salesDaily: sorted,
      totalCetakUnits: cetakUnits,
      totalDigitalUnits: digitalUnits,
      totalBookRevenue: bookRevenue,
    };
  }, [paidOrders]);

  const quotaResetTickets = state.licenses.filter((l) => l.resetRequested && l.active);
  const openComplaints = state.orders.filter((o) =>
    o.complaints?.some((c) => c.status === "terbuka"),
  );
  const unverifiedBanks = state.authorProfiles.filter(
    (a) => !a.bankVerified && Boolean(a.bankNumber),
  );
  const pendingIsbnOver14 = state.isbnRecords.filter(
    (r) =>
      r.status === "Diajukan" &&
      (Date.now() - new Date(r.submittedAt).getTime()) / 86400000 > 14,
  );

  const recentActivities = useMemo(() => {
    const list: Array<{
      id: string;
      time: string;
      event: string;
      badge: string;
      link: string;
      primaryAction?: boolean;
    }> = [];

    for (const v of state.verifications.slice(0, 3)) {
      list.push({
        id: `act-${v.id}`,
        time: v.uploadedAt,
        event: `Bukti transfer ${v.invoiceCode} (${v.pihak})${v.reported !== v.expected ? " — nominal selisih" : ""}`,
        badge: "Menunggu Verifikasi",
        link: "/admin/verifikasi",
        primaryAction: true,
      });
    }

    for (const lic of quotaResetTickets) {
      list.push({
        id: `act-lic-${lic.id}`,
        time: "Antrean",
        event: `Permintaan reset kuota ${lic.title} (${lic.format}) — ${lic.ownerName}`,
        badge: "Menunggu reset kuota",
        link: `/admin/pesanan/${lic.orderCode}`,
      });
    }

    for (const ord of openComplaints) {
      list.push({
        id: `act-cmp-${ord.code}`,
        time: "Komplain",
        event: `Komplain pembaca pada ${ord.code} (${ord.buyer.name})`,
        badge: "Menunggu Review",
        link: `/admin/pesanan/${ord.code}`,
      });
    }

    for (const prj of proyekNeedAction.slice(0, 2)) {
      list.push({
        id: `act-prj-${prj.id}`,
        time: prj.code,
        event: `Proyek "${prj.title}" butuh tindakan admin (${prj.status})`,
        badge:
          prj.status === "kurasi"
            ? "Kurasi"
            : prj.status === "siap_terbit"
              ? "Siap Terbit"
              : "Editing",
        link: `/admin/proyek/${prj.id}`,
      });
    }

    return list.slice(0, 6);
  }, [state.verifications, quotaResetTickets, openComplaints, proyekNeedAction]);

  return (
    <AdminShell title="Dashboard">
      <p className="text-sm text-muted-foreground">
        Semua angka dihitung langsung dari data transaksi aktif — urutan kartu mengikuti urutan
        kerja harian.
      </p>

      <section aria-label="Antrean kerja" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          label="Verifikasi menunggu"
          value={String(verifikasiCount)}
          hint={verifikasiCount > 0 ? `Tertua ${oldestVer} jam (SLA 24 jam)` : "Antrean bersih"}
          tone={verifikasiCount > 0 ? "warning" : "default"}
          icon={ClipboardCheck}
          to="/admin/verifikasi"
        />
        <MetricCard
          label="Proyek butuh aksi"
          value={String(proyekNeedAction.length)}
          hint="Kurasi, produksi admin, & siap terbit"
          tone={proyekNeedAction.length > 0 ? "warning" : "default"}
          icon={PenLine}
          to="/admin/proyek"
        />
        <MetricCard
          label="Order perlu POD"
          value={String(ordersNeedPod.length)}
          hint="Dibayar, diproses cetak, & dikemas"
          tone={ordersNeedPod.length > 0 ? "warning" : "default"}
          icon={Package}
          to="/admin/pesanan"
        />
        <MetricCard
          label="Royalti to-pay"
          value={formatRupiah(royaltiToPay)}
          hint={`${pendingPayouts.length} penulis menunggu transfer`}
          icon={Wallet}
          to="/admin/keuangan"
        />
        <MetricCard
          label="Buku terbit"
          value={String(publishedBooksCount)}
          hint="Live di katalog toko"
          icon={BookOpen}
          to="/admin/toko"
        />
      </section>

      <section
        aria-label="Penjualan buku terverifikasi"
        className="mt-8 border border-border bg-background p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Penjualan buku terverifikasi</h2>
          <p className="text-sm text-muted-foreground">
            Pendapatan buku (tanpa ongkir):{" "}
            <span className="font-semibold text-foreground">{formatRupiah(totalBookRevenue)}</span>{" "}
            · {totalCetakUnits + totalDigitalUnits} unit ({totalCetakUnits} cetak /{" "}
            {totalDigitalUnits} digital)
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
              <Bar dataKey="cetak" name="Cetak" stackId="a" fill="var(--color-primary)" />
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
          Sinkron dengan tab Laporan di Keuangan — angka langsung diperbarui saat bukti order
          diverifikasi atau direfund.
        </p>
      </section>

      <section aria-label="Aktivitas terbaru" className="mt-8 border border-border bg-background">
        <h2 className="border-b border-border px-5 py-3.5 font-semibold">
          Antrean &amp; aktivitas prioritas
        </h2>
        {recentActivities.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            Semua antrean prioritas sudah tertangani.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Waktu / Ref</TableHead>
                <TableHead>Peristiwa</TableHead>
                <TableHead className="w-40">Status</TableHead>
                <TableHead className="w-28 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentActivities.map((activity) => (
                <TableRow key={activity.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {activity.time}
                  </TableCell>
                  <TableCell className="font-medium">{activity.event}</TableCell>
                  <TableCell>
                    <StatusBadge status={activity.badge} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      asChild
                      size="sm"
                      variant={activity.primaryAction ? "default" : "outline"}
                      className="h-9"
                    >
                      <Link to={activity.link}>
                        {activity.primaryAction ? "Cek" : "Buka"}
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section className="mt-8 border border-border bg-background p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <BookUp className="size-4 text-primary" aria-hidden="true" /> Pengingat operasional
        </h2>
        <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
          {pendingIsbnOver14.map((r) => (
            <li key={r.projectCode}>
              •{" "}
              <Link to="/admin/isbn" className="font-medium text-primary hover:underline">
                ISBN &ldquo;{r.title}&rdquo; ({r.projectCode}) menggantung &gt; 14 hari — periksa
                status Perpusnas.
              </Link>
            </li>
          ))}
          {quotaResetTickets.map((lic) => (
            <li key={lic.id}>
              •{" "}
              <Link
                to="/admin/pesanan/$kode"
                params={{ kode: lic.orderCode }}
                className="font-medium text-primary hover:underline"
              >
                Reset kuota diminta untuk {lic.title} ({lic.format}) — {lic.ownerName} (
                {lic.orderCode}).
              </Link>
            </li>
          ))}
          {unverifiedBanks.length > 0 && (
            <li>
              •{" "}
              <Link to="/admin/keuangan" className="font-medium text-primary hover:underline">
                {unverifiedBanks.length} rekening penulis menunggu verifikasi admin sebelum payout.
              </Link>
            </li>
          )}
          {ordersNeedPod.length > 0 && (
            <li>
              •{" "}
              <Link to="/admin/pesanan" className="font-medium text-primary hover:underline">
                {ordersNeedPod.length} pesanan fisik menunggu proses cetak / kemas / resi di
                Worklist POD.
              </Link>
            </li>
          )}
        </ul>
      </section>
    </AdminShell>
  );
}
