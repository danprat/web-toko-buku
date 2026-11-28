import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  Eye,
  FileDown,
  Layers,
  Plus,
  Printer,
  RefreshCcw,
  Send,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { readBerkas } from "@/functions/api/berkas";
import { toWibIsoDate } from "@/lib/domain/state-machine";

import { AdminShell } from "@/components/admin-shell";
import { MetricCard } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { PayoutRecord, RefundRecord } from "@/lib/admin-data";
import { royaltyTypeLabel, type RoyaltyLedgerType } from "@/lib/author-data";
import { formatDate, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/keuangan")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  head: () => ({
    meta: [
      { title: "Keuangan & Royalti — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Keuangan & Royalti — Panel Admin" },
      {
        property: "og:description",
        content: "Payout royalti, ledger, refund, verifikasi rekening, dan laporan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FinancePage,
});

function FinancePage() {
  const {
    state,
    generatePayoutsForPeriod,
    markPayoutPaid,
    markPayoutRolledOver,
    completeRefund,
    addManualLedgerAdjustment,
    verifyAuthorBank,
  } = useAppStore();

  const currentWibMonth = toWibIsoDate(Date.now()).slice(0, 7);
  const [payoutPeriod, setPayoutPeriod] = useState(currentWibMonth);
  const [transferTarget, setTransferTarget] = useState<PayoutRecord | null>(null);
  const [rolloverTarget, setRolloverTarget] = useState<PayoutRecord | null>(null);
  const [rolloverReason, setRolloverReason] = useState("");
  const [transferProof, setTransferProof] = useState<File | null>(null);
  const [rekeningChecked, setRekeningChecked] = useState(false);

  const [refundTarget, setRefundTarget] = useState<RefundRecord | null>(null);
  const [refundProof, setRefundProof] = useState<File | null>(null);

  const [ledgerWriter, setLedgerWriter] = useState("Semua");
  const [ledgerType, setLedgerType] = useState<RoyaltyLedgerType | "Semua">("Semua");
  const [ledgerPeriod, setLedgerPeriod] = useState("Semua");

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjWriterKey, setAdjWriterKey] = useState("");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjDesc, setAdjDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [proofPreview, setProofPreview] = useState<{
    title: string;
    url: string;
    contentType: string;
    fileName: string;
  } | null>(null);

  const writerOptions = useMemo(
    () =>
      state.authorProfiles.map((a) => ({
        key: a.userId ?? a.name,
        userId: a.userId,
        name: a.name,
      })),
    [state.authorProfiles],
  );
  const effectiveAdjWriterKey = adjWriterKey || writerOptions[0]?.key || "";
  const allWriters = useMemo(
    () => Array.from(new Set(state.authorProfiles.map((a) => a.name))),
    [state.authorProfiles],
  );

  const availablePeriods = useMemo(() => {
    const set = new Set<string>();
    const [yStr, mStr] = currentWibMonth.split("-");
    const baseYear = Number(yStr) || 2026;
    const baseMonth = Number(mStr) || 11;
    for (let offset = -6; offset <= 1; offset++) {
      const d = new Date(Date.UTC(baseYear, baseMonth - 1 + offset, 1));
      set.add(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
    }
    for (const p of state.payouts) {
      if (/^\d{4}-\d{2}$/.test(p.period)) set.add(p.period);
    }
    for (const e of state.royaltyLedger) {
      if (/^\d{4}-\d{2}/.test(e.date)) set.add(e.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [currentWibMonth, state.payouts, state.royaltyLedger]);

  const openProofPreview = async (title: string, key: string) => {
    try {
      const res = await readBerkas({ data: { key } });
      if (!res.ok || !res.dataBase64) {
        toast.error(res.message ?? "Gagal memuat bukti transfer.");
        return;
      }
      const contentType = res.contentType ?? "application/octet-stream";
      setProofPreview({
        title,
        url: `data:${contentType};base64,${res.dataBase64}`,
        contentType,
        fileName: res.fileName ?? "bukti-transfer",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memuat bukti transfer.");
    }
  };

  // Semua angka dihitung LIVE dari store (tidak ada angka hardcoded)
  const totalRoyaltyDebt = useMemo(
    () => state.royaltyLedger.reduce((sum, entry) => sum + entry.amount, 0),
    [state.royaltyLedger],
  );

  const pendingPayouts = state.payouts.filter((p) => p.status === "Menunggu transfer");
  const pendingRefunds = state.refunds.filter((r) => r.status === "Diproses");
  const unverifiedBanksCount = state.authorProfiles.filter(
    (a) => !a.bankVerified && Boolean(a.bankNumber),
  ).length;

  const financeReport = useMemo(() => {
    const jasaVerified = state.projects.reduce((sum, p) => {
      const base = p.invoice.paid ? p.invoice.amount : 0;
      const scope = (p.scopeInvoices ?? [])
        .filter((s) => s.status === "lunas")
        .reduce((sSum, s) => sSum + s.amount, 0);
      return sum + base + scope;
    }, 0);

    const paidOrders = state.orders.filter(
      (o) =>
        o.jenis === "pembaca" &&
        !["menunggu_pembayaran", "menunggu_verifikasi", "dibatalkan"].includes(o.status),
    );
    let cetakRevenue = 0;
    let digitalRevenue = 0;
    let netBookRevenue = 0;
    let shippingIn = 0;
    for (const o of paidOrders) {
      shippingIn += o.shipping;
      for (const item of o.items) {
        const lineTotal = item.price * item.qty;
        if (item.jenis === "fisik") cetakRevenue += lineTotal;
        else digitalRevenue += lineTotal;
        if (!item.refunded) netBookRevenue += lineTotal;
      }
    }

    const refundOut = state.refunds
      .filter((r) => r.status === "Selesai")
      .reduce((sum, r) => sum + r.amount, 0);
    const payoutOut = state.payouts
      .filter((p) => p.status === "Dibayar")
      .reduce((sum, p) => sum + p.net, 0);

    const refundedOrdersCount = paidOrders.filter((o) =>
      ["direfund", "direfund_sebagian"].includes(o.status),
    ).length;
    const refundRate =
      paidOrders.length > 0 ? Math.round((refundedOrdersCount / paidOrders.length) * 100) : 0;
    const totalIn = jasaVerified + cetakRevenue + digitalRevenue + shippingIn;

    return {
      jasaVerified,
      cetakRevenue,
      digitalRevenue,
      shippingIn,
      netBookRevenue,
      totalIn,
      refundOut,
      payoutOut,
      netCash: totalIn - refundOut - payoutOut,
      paidOrdersCount: paidOrders.length,
      refundedOrdersCount,
      refundRate,
    };
  }, [state.projects, state.orders, state.refunds, state.payouts]);

  const ledgerRows = useMemo(
    () =>
      [...state.royaltyLedger]
        .filter(
          (entry) =>
            (ledgerWriter === "Semua" || entry.writer === ledgerWriter) &&
            (ledgerType === "Semua" || entry.type === ledgerType) &&
            (ledgerPeriod === "Semua" || entry.date.startsWith(ledgerPeriod)),
        )
        .sort((a, b) => {
          if (
            a.createdAtMs !== undefined &&
            b.createdAtMs !== undefined &&
            a.createdAtMs !== b.createdAtMs
          ) {
            return b.createdAtMs - a.createdAtMs;
          }
          return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
        }),
    [state.royaltyLedger, ledgerWriter, ledgerType, ledgerPeriod],
  );

  const oldestVerification = state.verifications.reduce(
    (max, item) => Math.max(max, item.ageHours),
    0,
  );

  const periodPayouts = state.payouts.filter((p) => p.period === payoutPeriod);

  return (
    <AdminShell title="Keuangan & Royalti">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Hutang royalti"
          value={formatRupiah(totalRoyaltyDebt)}
          hint="Sum ledger belum dibayar (real-time)"
          icon={Wallet}
        />
        <MetricCard
          label="Payout menunggu"
          value={String(pendingPayouts.length)}
          hint="Penulis ≥ ambang, rekening terverifikasi"
          tone={pendingPayouts.length > 0 ? "warning" : "default"}
          icon={Send}
        />
        <MetricCard
          label="Refund diproses"
          value={String(pendingRefunds.length)}
          hint="Menunggu transfer & upload bukti"
          tone={pendingRefunds.length > 0 ? "warning" : "default"}
          icon={RefreshCcw}
        />
        <MetricCard
          label="Kas masuk terverifikasi"
          value={formatRupiah(financeReport.totalIn)}
          hint="Jasa + buku + ongkir"
          icon={Layers}
        />
      </section>

      <Tabs defaultValue="payout" className="mt-8">
        <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="payout" className="px-4">
            Payout ({pendingPayouts.length})
          </TabsTrigger>
          <TabsTrigger value="ledger" className="px-4">
            Ledger
          </TabsTrigger>
          <TabsTrigger value="refund" className="px-4">
            Refund ({pendingRefunds.length})
          </TabsTrigger>
          <TabsTrigger value="rekening" className="px-4">
            Verifikasi Rekening ({unverifiedBanksCount})
          </TabsTrigger>
          <TabsTrigger value="laporan" className="px-4">
            Laporan
          </TabsTrigger>
        </TabsList>

        {/* Tab Payout */}
        <TabsContent value="payout" className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <label className="flex items-center gap-2">
                <span>Periode:</span>
                <Select value={payoutPeriod} onValueChange={setPayoutPeriod}>
                  <SelectTrigger className="h-9 w-36 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availablePeriods.map((period) => (
                      <SelectItem key={period} value={period}>
                        {period}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <span>
                Min. payout {formatRupiah(state.settings.minPayout)} · pajak{" "}
                {state.settings.taxRate}%
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={() => window.print()}
              >
                <Printer aria-hidden="true" /> Cetak Rekap Payout
              </Button>
              <Button
                className="h-10"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    const res = await generatePayoutsForPeriod(payoutPeriod);
                    if (!res.ok) {
                      toast.error(res.message);
                    } else if (res.created === 0 && res.rolledOver === 0) {
                      toast.info(
                        `Proposal periode ${payoutPeriod} sudah lengkap atau tidak ada saldo baru.`,
                      );
                    } else {
                      toast.success(`Proposal ${payoutPeriod} digenerate`, {
                        description: `${res.created} siap transfer · ${res.rolledOver} rolled over (di bawah ambang / rekening belum diverifikasi).`,
                      });
                    }
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Gagal generate payout.");
                  } finally {
                    setSubmitting(false);
                  }
                }}
              >
                <FileDown aria-hidden="true" /> Generate payout {payoutPeriod}
              </Button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto border border-border bg-background">
            <Table className="min-w-[820px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Penulis</TableHead>
                  <TableHead className="text-right">Bruto</TableHead>
                  <TableHead className="text-right">Pajak</TableHead>
                  <TableHead className="text-right">Netto</TableHead>
                  <TableHead>Rekening</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {periodPayouts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      Belum ada proposal untuk periode {payoutPeriod}. Klik &ldquo;Generate
                      payout&rdquo; untuk menghitung berdasarkan cutoff akhir bulan.
                    </TableCell>
                  </TableRow>
                ) : (
                  periodPayouts.map((proposal) => {
                    const authorProf = state.authorProfiles.find((a) =>
                      a.userId && proposal.userId
                        ? a.userId === proposal.userId
                        : a.name === proposal.writer,
                    );
                    const bankOk = Boolean(authorProf?.bankVerified);
                    return (
                      <TableRow key={proposal.id}>
                        <TableCell className="font-medium">{proposal.writer}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRupiah(proposal.balance)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {formatRupiah(proposal.tax)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatRupiah(proposal.net)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {proposal.bank}
                          {!bankOk && (
                            <span className="ml-1.5 text-warning">(belum terverifikasi)</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={proposal.status} />
                          {proposal.status === "Rolled over" && proposal.rolloverReason && (
                            <p className="mt-1 max-w-44 text-[11px] text-muted-foreground">
                              {proposal.rolloverReason}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {proposal.status === "Menunggu transfer" ? (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-9"
                                onClick={() => setRolloverTarget(proposal)}
                              >
                                Roll-over
                              </Button>
                              <Button
                                size="sm"
                                className="h-9"
                                disabled={!bankOk}
                                title={
                                  bankOk
                                    ? "Transfer payout"
                                    : "Verifikasi rekening penulis dulu di tab Verifikasi Rekening"
                                }
                                onClick={() => setTransferTarget(proposal)}
                              >
                                <Send aria-hidden="true" /> Transfer
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-xs text-muted-foreground">
                                {proposal.paidAt ? formatDate(proposal.paidAt) : "Ditunda"}
                              </span>
                              {proposal.status === "Dibayar" && proposal.proofKey && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 px-2.5 text-xs"
                                  onClick={() =>
                                    void openProofPreview(
                                      `Bukti Payout ${proposal.id}`,
                                      proposal.proofKey!,
                                    )
                                  }
                                >
                                  <Eye className="size-3.5" aria-hidden="true" /> Bukti
                                </Button>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Tab Ledger (Filter Penulis + Periode + Tipe + Penyesuaian Manual) */}
        <TabsContent value="ledger" className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={ledgerWriter} onValueChange={setLedgerWriter}>
                <SelectTrigger className="h-9 w-44 bg-background">
                  <SelectValue placeholder="Penulis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Semua">Semua penulis</SelectItem>
                  {allWriters.map((w) => (
                    <SelectItem key={w} value={w}>
                      {w}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={ledgerPeriod} onValueChange={setLedgerPeriod}>
                <SelectTrigger className="h-9 w-36 bg-background">
                  <SelectValue placeholder="Periode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Semua">Semua periode</SelectItem>
                  {availablePeriods.map((period) => (
                    <SelectItem key={period} value={period}>
                      {period}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={ledgerType}
                onValueChange={(v) => setLedgerType(v as RoyaltyLedgerType | "Semua")}
              >
                <SelectTrigger className="h-9 w-40 bg-background">
                  <SelectValue placeholder="Tipe" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Semua">Semua tipe</SelectItem>
                  {(Object.keys(royaltyTypeLabel) as RoyaltyLedgerType[]).map((t) => (
                    <SelectItem key={t} value={t}>
                      {royaltyTypeLabel[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-sm text-muted-foreground">
                Hutang royalti:{" "}
                <span className="font-semibold text-foreground">
                  {formatRupiah(totalRoyaltyDebt)}
                </span>
              </p>
              <Button size="sm" variant="outline" className="h-9" onClick={() => setAdjOpen(true)}>
                <Plus className="size-3.5" aria-hidden="true" /> Penyesuaian manual
              </Button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto border border-border bg-background">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Penulis</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ledgerRows.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(entry.date)}
                    </TableCell>
                    <TableCell className="font-medium">{entry.writer}</TableCell>
                    <TableCell>{entry.desc}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {royaltyTypeLabel[entry.type]}
                    </TableCell>
                    <TableCell
                      className={`text-right tabular-nums ${entry.amount < 0 ? "text-danger" : "text-success"}`}
                    >
                      {entry.amount < 0
                        ? `−${formatRupiah(-entry.amount)}`
                        : `+${formatRupiah(entry.amount)}`}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Tab Refund (dengan aksi Upload Bukti & Selesaikan Refund!) */}
        <TabsContent value="refund" className="mt-5">
          <div className="overflow-x-auto border border-border bg-background">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Entitas &amp; Alasan</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi / Tanggal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.refunds.map((refund) => (
                  <TableRow key={refund.code}>
                    <TableCell className="font-medium">{refund.code}</TableCell>
                    <TableCell>
                      {refund.orderCode ? (
                        <Link
                          to="/admin/pesanan/$kode"
                          params={{ kode: refund.orderCode }}
                          className="font-medium text-primary hover:underline"
                        >
                          {refund.entity}
                        </Link>
                      ) : refund.projectId ? (
                        <Link
                          to="/admin/proyek/$id"
                          params={{ id: refund.projectId }}
                          className="font-medium text-primary hover:underline"
                        >
                          {refund.entity}
                        </Link>
                      ) : (
                        <span className="font-medium">{refund.entity}</span>
                      )}
                      <p className="mt-0.5 text-xs text-muted-foreground">{refund.reason}</p>
                      {refund.recipientBank && (
                        <p className="text-xs text-muted-foreground">
                          Tujuan: {refund.recipientBank}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRupiah(refund.amount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={refund.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {refund.status === "Diproses" ? (
                        <Button
                          size="sm"
                          className="h-9"
                          onClick={() => {
                            setRefundTarget(refund);
                            setRefundProof(null);
                          }}
                        >
                          Upload Bukti &amp; Selesaikan
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {formatDate(refund.date)}
                          {refund.proofFile ? ` · ${refund.proofFile}` : ""}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Tab Verifikasi Profil & Rekening Penulis (menutup PH-12 / SP-05) */}
        <TabsContent value="rekening" className="mt-5">
          <div className="overflow-x-auto border border-border bg-background">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Penulis &amp; NIK</TableHead>
                  <TableHead>Rekening Payout</TableHead>
                  <TableHead>Alamat Kirim Eksemplar</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.authorProfiles.map((author) => (
                  <TableRow key={author.userId ?? author.name}>
                    <TableCell>
                      <p className="font-medium">{author.name}</p>
                      <p className="text-xs text-muted-foreground">
                        NIK: {author.nik || "Belum diisi"}
                      </p>
                    </TableCell>
                    <TableCell className="text-sm">
                      {author.bankNumber ? (
                        <>
                          <p className="font-medium">
                            {author.bankName} · {author.bankNumber}
                          </p>
                          <p className="text-xs text-muted-foreground">a.n. {author.bankHolder}</p>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Belum diisi</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {author.shippingAddress.full}, {author.shippingAddress.kecamatan},{" "}
                      {author.shippingAddress.kota}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={author.bankVerified ? "Terverifikasi" : "Menunggu Review"}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {author.bankVerified ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9"
                          disabled={submitting}
                          onClick={async () => {
                            setSubmitting(true);
                            try {
                              const res = await verifyAuthorBank(author.name, false, author.userId);
                              if (!res.ok) {
                                toast.error(res.message);
                              } else {
                                toast.info(`Status verifikasi rekening ${author.name} dicabut.`);
                              }
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : "Gagal memproses.");
                            } finally {
                              setSubmitting(false);
                            }
                          }}
                        >
                          Cabut verifikasi
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          className="h-9"
                          disabled={!author.bankNumber || submitting}
                          onClick={async () => {
                            setSubmitting(true);
                            try {
                              const res = await verifyAuthorBank(author.name, true, author.userId);
                              if (!res.ok) {
                                toast.error(res.message);
                              } else {
                                toast.success(`Rekening ${author.name} terverifikasi`, {
                                  description:
                                    "Payout royalti penulis ini sekarang dapat ditransfer.",
                                });
                              }
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : "Gagal memproses.");
                            } finally {
                              setSubmitting(false);
                            }
                          }}
                        >
                          <ShieldCheck className="size-3.5" aria-hidden="true" /> Verifikasi
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Tab Laporan (100% dihitung dari data real-time store) */}
        <TabsContent value="laporan" className="mt-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="border border-border bg-background p-5">
              <h2 className="font-semibold">Arus kas terverifikasi</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="text-muted-foreground">Masuk — jasa penerbitan (lunas)</dt>
                  <dd className="font-semibold">{formatRupiah(financeReport.jasaVerified)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="text-muted-foreground">Masuk — buku cetak (POD)</dt>
                  <dd className="font-semibold">{formatRupiah(financeReport.cetakRevenue)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="text-muted-foreground">Masuk — buku digital</dt>
                  <dd className="font-semibold">{formatRupiah(financeReport.digitalRevenue)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="text-muted-foreground">Masuk — ongkir pesanan</dt>
                  <dd className="font-semibold">{formatRupiah(financeReport.shippingIn)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5 text-danger">
                  <dt>Keluar — refund selesai</dt>
                  <dd className="font-semibold">−{formatRupiah(financeReport.refundOut)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5 text-danger">
                  <dt>Keluar — payout royalti dibayar</dt>
                  <dd className="font-semibold">−{formatRupiah(financeReport.payoutOut)}</dd>
                </div>
                <div className="flex justify-between gap-3 text-base">
                  <dt className="font-semibold">Arus Kas Bersih (Net)</dt>
                  <dd className="font-semibold">{formatRupiah(financeReport.netCash)}</dd>
                </div>
              </dl>
            </div>
            <div className="space-y-5">
              <div className="border border-border bg-background p-5">
                <h2 className="font-semibold">Liabilitas &amp; Pendapatan per Lini</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                    <dt className="text-muted-foreground">
                      Pendapatan buku bersih (tanpa ongkir &amp; refund)
                    </dt>
                    <dd className="font-semibold">{formatRupiah(financeReport.netBookRevenue)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                    <dt className="text-muted-foreground">Hutang royalti aktif (liabilitas)</dt>
                    <dd className="font-semibold text-warning">{formatRupiah(totalRoyaltyDebt)}</dd>
                  </div>
                </dl>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="border border-border bg-background p-5">
                  <h2 className="text-sm font-semibold">Umur antrean verifikasi</h2>
                  <p className="mt-2 text-2xl font-semibold text-warning">
                    {oldestVerification} jam
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tertua dari {state.verifications.length} bukti menunggu (SLA 24 jam).
                  </p>
                </div>
                <div className="border border-border bg-background p-5">
                  <h2 className="text-sm font-semibold">Refund rate order</h2>
                  <p className="mt-2 text-2xl font-semibold">{financeReport.refundRate}%</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {financeReport.refundedOrdersCount} refund dari {financeReport.paidOrdersCount}{" "}
                    order pembaca terbayar.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal transfer payout & tandai dibayar */}
      <Dialog
        open={Boolean(transferTarget)}
        onOpenChange={(open) => !open && setTransferTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer royalti</DialogTitle>
            <DialogDescription>
              Transfer manual, upload bukti, lalu konfirmasi rekening sebelum menandai dibayar.
              Entri ledger tipe payout otomatis dibuat.
            </DialogDescription>
          </DialogHeader>
          {transferTarget && (
            <div className="space-y-4 text-sm">
              <div className="border border-border bg-surface p-3.5">
                <p className="font-semibold">{transferTarget.writer}</p>
                <p className="mt-1 text-muted-foreground">{transferTarget.bank}</p>
                <p className="mt-2 text-lg font-semibold">
                  Netto: {formatRupiah(transferTarget.net)}
                </p>
              </div>
              <div>
                <Label htmlFor="payout-proof">Bukti transfer (JPG/PNG/PDF) — wajib</Label>
                <input
                  id="payout-proof"
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={(event) => setTransferProof(event.target.files?.[0] ?? null)}
                  className="mt-1.5 w-full text-sm text-muted-foreground file:mr-3 file:h-10 file:border-0 file:bg-secondary file:px-4 file:text-sm file:font-medium"
                />
              </div>
              <label className="flex items-start gap-3 text-sm leading-6">
                <Checkbox
                  checked={rekeningChecked}
                  onCheckedChange={(checked) => setRekeningChecked(checked === true)}
                />
                <span>
                  Saya sudah mencocokkan rekening tujuan dengan rekap payout — nomor &amp; atas nama
                  sesuai tercatat.
                </span>
              </label>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setTransferTarget(null)}>
              Batal
            </Button>
            <Button
              className="h-11"
              disabled={!transferProof || !rekeningChecked || submitting}
              onClick={async () => {
                if (!transferTarget || !transferProof) return;
                setSubmitting(true);
                try {
                  const res = await markPayoutPaid(transferTarget.id, transferProof);
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setTransferTarget(null);
                  setTransferProof(null);
                  setRekeningChecked(false);
                  toast.success("Payout ditandai dibayar", {
                    description:
                      "Bukti tersimpan, entri ledger payout dibuat, dan hutang royalti otomatis berkurang.",
                  });
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : "Gagal menandai payout dibayar.",
                  );
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              Transfer &amp; tandai dibayar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal roll-over (STATUS = Rolled over, BUKAN Dibayar!) */}
      <Dialog
        open={Boolean(rolloverTarget)}
        onOpenChange={(open) => !open && setRolloverTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Roll-over payout</DialogTitle>
            <DialogDescription>
              Saldo {rolloverTarget?.writer} ditunda ke periode berikutnya (status berubah menjadi
              &ldquo;Rolled over&rdquo;, saldo ledger tidak dipotong).
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="rollover-reason">Alasan roll-over *</Label>
            <Textarea
              id="rollover-reason"
              value={rolloverReason}
              onChange={(event) => setRolloverReason(event.target.value)}
              placeholder="Contoh: rekening penulis sedang dalam review perubahan."
              className="mt-1.5 min-h-24"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setRolloverTarget(null)}>
              Batal
            </Button>
            <Button
              className="h-11"
              disabled={!rolloverReason.trim() || submitting}
              onClick={async () => {
                if (!rolloverTarget) return;
                setSubmitting(true);
                try {
                  const res = await markPayoutRolledOver(rolloverTarget.id, rolloverReason.trim());
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setRolloverTarget(null);
                  setRolloverReason("");
                  toast.info("Roll-over dicatat", {
                    description:
                      "Status menjadi 'Rolled over' dan saldo tetap di ledger untuk periode berikutnya.",
                  });
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Gagal mencatat roll-over.");
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              Roll-over ke periode berikutnya
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal selesaikan refund + bukti transfer */}
      <Dialog open={Boolean(refundTarget)} onOpenChange={(open) => !open && setRefundTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Selesaikan refund {refundTarget?.code}</DialogTitle>
            <DialogDescription>
              Upload bukti transfer keluar untuk menandai refund selesai dan memperbarui arus kas.
            </DialogDescription>
          </DialogHeader>
          {refundTarget && (
            <div className="space-y-4 text-sm">
              <div className="border border-border bg-surface p-3.5">
                <p className="font-semibold">{refundTarget.entity}</p>
                <p className="mt-1 text-lg font-semibold">{formatRupiah(refundTarget.amount)}</p>
                {refundTarget.recipientBank && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tujuan: {refundTarget.recipientBank}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="refund-proof-file">Bukti transfer refund (wajib)</Label>
                <input
                  id="refund-proof-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={(e) => setRefundProof(e.target.files?.[0] ?? null)}
                  className="mt-1.5 w-full text-sm text-muted-foreground file:mr-3 file:h-10 file:border-0 file:bg-secondary file:px-4 file:text-sm file:font-medium"
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setRefundTarget(null)}>
              Batal
            </Button>
            <Button
              className="h-11"
              disabled={!refundProof || submitting}
              onClick={async () => {
                if (!refundTarget || !refundProof) return;
                setSubmitting(true);
                try {
                  const res = await completeRefund(refundTarget.code, refundProof);
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setRefundTarget(null);
                  setRefundProof(null);
                  toast.success("Refund selesai & bukti transfer tersimpan");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Gagal menyelesaikan refund.");
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              <CheckCircle2 aria-hidden="true" /> Tandai refund selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal penyesuaian manual ledger */}
      <Dialog open={adjOpen} onOpenChange={setAdjOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah penyesuaian ledger royalti</DialogTitle>
            <DialogDescription>
              Ledger bersifat append-only. Gunakan nilai positif (+) atau negatif (−) untuk koreksi.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="adj-writer">Penulis</Label>
              <Select value={effectiveAdjWriterKey} onValueChange={setAdjWriterKey}>
                <SelectTrigger id="adj-writer" className="mt-1.5 h-11 w-full">
                  <SelectValue placeholder="Pilih penulis" />
                </SelectTrigger>
                <SelectContent>
                  {writerOptions.map((w) => (
                    <SelectItem key={w.key} value={w.key}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="adj-amount">Nominal (boleh negatif, contoh: -10000 atau 25000)</Label>
              <Input
                id="adj-amount"
                value={adjAmount}
                onChange={(e) => setAdjAmount(e.target.value.replace(/[^-\d]/g, ""))}
                placeholder="25000"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="adj-desc">Keterangan audit *</Label>
              <Textarea
                id="adj-desc"
                value={adjDesc}
                onChange={(e) => setAdjDesc(e.target.value)}
                placeholder="Alasan penyesuaian saldo…"
                className="mt-1.5 min-h-20"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" className="h-11" onClick={() => setAdjOpen(false)}>
              Batal
            </Button>
            <Button
              className="h-11"
              disabled={
                !effectiveAdjWriterKey || !adjDesc.trim() || !Number(adjAmount) || submitting
              }
              onClick={async () => {
                const target = writerOptions.find((w) => w.key === effectiveAdjWriterKey);
                if (!target) return;
                setSubmitting(true);
                try {
                  const res = await addManualLedgerAdjustment(
                    target.name,
                    Number(adjAmount),
                    adjDesc.trim(),
                    target.userId,
                  );
                  if (!res.ok) {
                    toast.error(res.message);
                    return;
                  }
                  setAdjOpen(false);
                  setAdjAmount("");
                  setAdjDesc("");
                  toast.success("Entri penyesuaian ditambahkan ke ledger");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Gagal menyimpan penyesuaian.");
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              Simpan entri ledger
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal pratinjau bukti transfer payout */}
      <Dialog open={Boolean(proofPreview)} onOpenChange={(open) => !open && setProofPreview(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{proofPreview?.title ?? "Bukti transfer"}</DialogTitle>
            <DialogDescription>{proofPreview?.fileName}</DialogDescription>
          </DialogHeader>
          {proofPreview &&
            (proofPreview.contentType.startsWith("image/") ? (
              <img
                src={proofPreview.url}
                alt={proofPreview.title}
                className="max-h-[65vh] w-full rounded border border-border object-contain"
              />
            ) : (
              <div className="space-y-3">
                <iframe
                  src={proofPreview.url}
                  title={proofPreview.title}
                  className="h-96 w-full rounded border border-border"
                />
                <a
                  href={proofPreview.url}
                  download={proofPreview.fileName}
                  className="inline-flex text-sm font-medium text-primary hover:underline"
                >
                  Unduh berkas ({proofPreview.fileName})
                </a>
              </div>
            ))}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
