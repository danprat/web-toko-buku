import { createFileRoute, Link } from "@tanstack/react-router";
import { FileDown, Layers, RefreshCcw, Send, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { MetricCard } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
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
import { payoutProposals, refundRecords, verificationQueue } from "@/lib/admin-data";
import { formatDate, formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/keuangan")({
  head: () => ({
    meta: [
      { title: "Keuangan & Royalti — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Keuangan & Royalti — Panel Admin" },
      { property: "og:description", content: "Payout royalti, ledger, refund, dan laporan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FinancePage,
});

// Ledger admin = cermin ledger penulis (doc 04 §3.3) + akumulasi Okt dua penulis lain.
const royaltyLedgerAdmin = [
  {
    date: "2026-11-15",
    writer: "Nadia Pramesti",
    desc: "Penjualan 2× cetak — Kota di Balik Hujan",
    type: "penjualan_cetak",
    amount: 19200,
  },
  {
    date: "2026-11-14",
    writer: "Nadia Pramesti",
    desc: "Penjualan 1× cetak — Fiksi Fajar",
    type: "penjualan_cetak",
    amount: 8900,
  },
  {
    date: "2026-11-18",
    writer: "Nadia Pramesti",
    desc: "Storno 1× cetak — Fiksi Fajar (order direfund)",
    type: "storno",
    amount: -8900,
  },
  {
    date: "2026-11-12",
    writer: "Nadia Pramesti",
    desc: "Penjualan 1× PDF — Kota di Balik Hujan",
    type: "penjualan_digital",
    amount: 21600,
  },
  {
    date: "2026-11-08",
    writer: "Nadia Pramesti",
    desc: "Penjualan 3× EPUB — Kota di Balik Hujan",
    type: "penjualan_digital",
    amount: 57600,
  },
  {
    date: "2026-11-05",
    writer: "Nadia Pramesti",
    desc: "Payout periode Okt 2026",
    type: "payout",
    amount: -120000,
  },
  {
    date: "2026-11-05",
    writer: "Nadia Pramesti",
    desc: "Penjualan 2× cetak — Kota di Balik Hujan",
    type: "penjualan_cetak",
    amount: 19200,
  },
  {
    date: "2026-10-31",
    writer: "Nadia Pramesti",
    desc: "Penyesuaian — akumulasi royalti Okt (sebelum ledger live)",
    type: "penyesuaian",
    amount: 134400,
  },
  {
    date: "2026-11-11",
    writer: "Mira Sasmita",
    desc: "Penjualan 2× cetak — Kebun Terakhir",
    type: "penjualan_cetak",
    amount: 15600,
  },
  {
    date: "2026-10-31",
    writer: "Mira Sasmita",
    desc: "Penyesuaian — akumulasi royalti Okt (sebelum ledger live)",
    type: "penyesuaian",
    amount: 152400,
  },
  {
    date: "2026-11-13",
    writer: "Dimas Wicaksono",
    desc: "Penjualan 2× EPUB — Peta Bintang",
    type: "penjualan_digital",
    amount: 30400,
  },
  {
    date: "2026-10-31",
    writer: "Dimas Wicaksono",
    desc: "Penyesuaian — akumulasi royalti Okt (sebelum ledger live)",
    type: "penyesuaian",
    amount: 94600,
  },
];

const totalRoyaltyDebt = payoutProposals.reduce((sum, item) => sum + item.net, 0);

function FinancePage() {
  const [transferTarget, setTransferTarget] = useState<(typeof payoutProposals)[number] | null>(
    null,
  );
  const [rolloverTarget, setRolloverTarget] = useState<(typeof payoutProposals)[number] | null>(
    null,
  );
  const [rolloverReason, setRolloverReason] = useState("");
  const [paidOut, setPaidOut] = useState<string[]>([]);
  const [generated, setGenerated] = useState(true);
  const [transferProof, setTransferProof] = useState(false);
  const [rekeningChecked, setRekeningChecked] = useState(false);
  const [ledgerWriter, setLedgerWriter] = useState("Semua");

  const ledgerRows = useMemo(
    () =>
      royaltyLedgerAdmin.filter(
        (entry) => ledgerWriter === "Semua" || entry.writer === ledgerWriter,
      ),
    [ledgerWriter],
  );
  const oldestVerification = Math.max(...verificationQueue.map((item) => item.ageHours));

  return (
    <AdminShell title="Keuangan & Royalti">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Hutang royalti"
          value={formatRupiah(totalRoyaltyDebt)}
          hint="Akumulasi ledger bersih (3 penulis)"
          icon={Wallet}
        />
        <MetricCard
          label="Payout proposal"
          value={String(payoutProposals.filter((item) => !paidOut.includes(item.writer)).length)}
          hint="Penulis ≥ ambang, rekening lengkap"
          tone="warning"
          icon={Send}
        />
        <MetricCard
          label="Refund aktif"
          value={String(refundRecords.filter((item) => item.status !== "Dibayar").length)}
          hint="Menunggu bukti kirim"
          icon={RefreshCcw}
        />
        <MetricCard
          label="Pendapatan Nov"
          value={formatRupiah(5648000)}
          hint="Jasa + cetak + digital (kas terverifikasi)"
          icon={Layers}
        />
      </section>

      <Tabs defaultValue="payout" className="mt-8">
        <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="payout" className="px-4">
            Payout
          </TabsTrigger>
          <TabsTrigger value="ledger" className="px-4">
            Ledger
          </TabsTrigger>
          <TabsTrigger value="refund" className="px-4">
            Refund
          </TabsTrigger>
          <TabsTrigger value="laporan" className="px-4">
            Laporan
          </TabsTrigger>
        </TabsList>

        {/* Tab Payout */}
        <TabsContent value="payout" className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Periode Nov 2026 — cutoff akhir bulan, diproses awal Des. Minimum payout Rp100.000 ·
              potongan pajak 0% (default).
            </p>
            <Button
              className="h-11"
              variant={generated ? "secondary" : "default"}
              disabled={generated}
              onClick={() => {
                setGenerated(true);
                toast.success("Proposal payout digenerate", {
                  description: "3 penulis memenuhi ambang payout dan rekening lengkap.",
                });
              }}
            >
              <FileDown aria-hidden="true" />{" "}
              {generated ? "Proposal periode ini aktif" : "Generate payout periode ini"}
            </Button>
          </div>
          <div className="mt-4 overflow-x-auto border border-border bg-background">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Penulis</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                  <TableHead>Rekening</TableHead>
                  <TableHead className="text-right">Netto</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payoutProposals.map((proposal) => {
                  const done = paidOut.includes(proposal.writer);
                  return (
                    <TableRow key={proposal.writer}>
                      <TableCell className="font-medium">{proposal.writer}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatRupiah(proposal.balance)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{proposal.bank}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatRupiah(proposal.net)}
                      </TableCell>
                      <TableCell className="text-right">
                        {done ? (
                          <StatusBadge status="Dibayar" />
                        ) : (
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
                              onClick={() => setTransferTarget(proposal)}
                            >
                              <Send aria-hidden="true" /> Transfer
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Tab Ledger */}
        <TabsContent value="ledger" className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" aria-label="Filter ledger per penulis">
              {["Semua", "Nadia Pramesti", "Mira Sasmita", "Dimas Wicaksono"].map((writer) => (
                <Button
                  key={writer}
                  type="button"
                  size="sm"
                  variant={ledgerWriter === writer ? "default" : "outline"}
                  className="h-9"
                  onClick={() => setLedgerWriter(writer)}
                >
                  {writer}
                </Button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Hutang royalti:{" "}
              <span className="font-semibold text-foreground">
                {formatRupiah(totalRoyaltyDebt)}
              </span>{" "}
              (sum ledger belum dibayar)
            </p>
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
                  <TableRow key={`${entry.date}-${entry.writer}-${entry.desc}`}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(entry.date)}
                    </TableCell>
                    <TableCell className="font-medium">{entry.writer}</TableCell>
                    <TableCell>{entry.desc}</TableCell>
                    <TableCell className="text-muted-foreground">{entry.type}</TableCell>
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

        {/* Tab Refund */}
        <TabsContent value="refund" className="mt-5">
          <div className="overflow-x-auto border border-border bg-background">
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Entitas</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead>Status bukti</TableHead>
                  <TableHead className="text-right">Tanggal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refundRecords.map((refund) => (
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
                      ) : (
                        refund.entity
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRupiah(refund.amount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={refund.status} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatDate(refund.date)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Tab Laporan */}
        <TabsContent value="laporan" className="mt-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="border border-border bg-background p-5">
              <h2 className="font-semibold">Arus kas November</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="text-muted-foreground">Masuk — jasa penerbitan (terverifikasi)</dt>
                  <dd className="font-semibold">{formatRupiah(5280000)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="text-muted-foreground">Masuk — buku cetak</dt>
                  <dd className="font-semibold">{formatRupiah(227000)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                  <dt className="text-muted-foreground">Masuk — buku digital</dt>
                  <dd className="font-semibold">{formatRupiah(141000)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5 text-danger">
                  <dt>Keluar — refund (1 order + 1 jasa)</dt>
                  <dd className="font-semibold">−{formatRupiah(1600000)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2.5 text-danger">
                  <dt>Keluar — payout royalti Okt</dt>
                  <dd className="font-semibold">−{formatRupiah(120000)}</dd>
                </div>
                <div className="flex justify-between gap-3 text-base">
                  <dt className="font-semibold">Net</dt>
                  <dd className="font-semibold">{formatRupiah(3928000)}</dd>
                </div>
              </dl>
            </div>
            <div className="space-y-5">
              <div className="border border-border bg-background p-5">
                <h2 className="font-semibold">Pendapatan per lini</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                    <dt className="text-muted-foreground">
                      Layanan penerbitan (invoice terverifikasi)
                    </dt>
                    <dd className="font-semibold">{formatRupiah(5280000)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                    <dt className="text-muted-foreground">Buku cetak (POD)</dt>
                    <dd className="font-semibold">{formatRupiah(227000)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-border pb-2.5">
                    <dt className="text-muted-foreground">Buku digital</dt>
                    <dd className="font-semibold">{formatRupiah(141000)}</dd>
                  </div>
                  <p className="pt-2 text-xs leading-5 text-muted-foreground">
                    Royalti dihitung dari harga jual per format setelah diskon; ongkir bukan basis
                    royalti. Refund memicu storno di ledger.
                  </p>
                </dl>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="border border-border bg-background p-5">
                  <h2 className="text-sm font-semibold">Umur antrean verifikasi</h2>
                  <p className="mt-2 text-2xl font-semibold text-warning">
                    {oldestVerification} jam
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tertua dari {verificationQueue.length} bukti menunggu — SLA pemeriksaan 24 jam.
                  </p>
                </div>
                <div className="border border-border bg-background p-5">
                  <h2 className="text-sm font-semibold">Refund rate</h2>
                  <p className="mt-2 text-2xl font-semibold">≈ 14%</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    1 refund order dari 7 order terbayar November.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal transfer & tandai dibayar */}
      <Dialog
        open={Boolean(transferTarget)}
        onOpenChange={(open) => !open && setTransferTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer royalti</DialogTitle>
            <DialogDescription>
              Transfer manual, upload bukti, lalu konfirmasi dua langkah sebelum status berubah
              menjadi dibayar.
            </DialogDescription>
          </DialogHeader>
          {transferTarget && (
            <div className="space-y-4 text-sm">
              <div className="border border-border bg-surface p-3.5">
                <p className="font-semibold">{transferTarget.writer}</p>
                <p className="mt-1 text-muted-foreground">{transferTarget.bank}</p>
                <p className="mt-2 text-lg font-semibold">{formatRupiah(transferTarget.net)}</p>
              </div>
              <div>
                <Label htmlFor="payout-proof">Bukti transfer (JPG/PNG/PDF) — wajib</Label>
                <input
                  id="payout-proof"
                  type="file"
                  onChange={(event) => setTransferProof(Boolean(event.target.files?.[0]))}
                  className="mt-1.5 w-full text-sm text-muted-foreground file:mr-3 file:h-10 file:border-0 file:bg-secondary file:px-4 file:text-sm file:font-medium"
                />
              </div>
              <label className="flex items-start gap-3 text-sm leading-6">
                <Checkbox
                  checked={rekeningChecked}
                  onCheckedChange={(checked) => setRekeningChecked(checked === true)}
                />
                <span>
                  Saya sudah mencocokkan rekening tujuan dengan rekap payout — nomor & atas nama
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
              disabled={!transferProof || !rekeningChecked}
              onClick={() => {
                if (transferTarget) setPaidOut((current) => [...current, transferTarget.writer]);
                setTransferTarget(null);
                setTransferProof(false);
                setRekeningChecked(false);
                toast.success("Payout ditandai dibayar", {
                  description:
                    "Bukti transfer tersimpan — entri ledger tipe payout dibuat otomatis.",
                });
              }}
            >
              Transfer & tandai dibayar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal roll-over */}
      <Dialog
        open={Boolean(rolloverTarget)}
        onOpenChange={(open) => !open && setRolloverTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Roll-over payout</DialogTitle>
            <DialogDescription>
              Saldo {rolloverTarget?.writer} ditunda ke periode berikutnya. Alasan wajib — tercatat
              di audit.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="rollover-reason">Alasan roll-over</Label>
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
              disabled={!rolloverReason.trim()}
              onClick={() => {
                if (rolloverTarget) setPaidOut((current) => [...current, rolloverTarget.writer]);
                setRolloverTarget(null);
                setRolloverReason("");
                toast.info("Roll-over dicatat", {
                  description: "Saldo dibawa ke periode Des 2026.",
                });
              }}
            >
              Roll-over ke periode berikutnya
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
