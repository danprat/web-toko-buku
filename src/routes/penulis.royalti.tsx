import { requireLogin } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Wallet } from "lucide-react";

import { AuthorShell } from "@/components/author-shell";
import { StatusBadge } from "@/components/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { royaltyTypeLabel } from "@/lib/author-data";
import { computeLedgerWithRunningBalance } from "@/lib/domain/state-machine";
import { formatDate, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/penulis/royalti")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
  head: () => ({
    meta: [
      { title: "Royalti — Ruang Penulis" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Royalti — Ruang Penulis" },
      { property: "og:description", content: "Saldo, ledger, dan riwayat payout royalti Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RoyaltyPage,
});

function RoyaltyPage() {
  const { state } = useAppStore();
  const userId = state.user?.id;
  const writerName = state.user?.nama ?? "";

  const myEntries = state.royaltyLedger.filter((e) =>
    userId && e.userId ? e.userId === userId : e.writer === writerName,
  );
  const ledgerWithBalance = computeLedgerWithRunningBalance(myEntries);
  const totalBalance = myEntries.reduce((sum, e) => sum + e.amount, 0);

  const myPayouts = state.payouts.filter((p) =>
    userId && p.userId ? p.userId === userId : p.writer === writerName,
  );
  const processingAmount = myPayouts
    .filter((p) => p.status === "Menunggu transfer")
    .reduce((sum, p) => sum + p.balance, 0);
  const availableBalance = totalBalance - processingAmount;

  const minPayout = state.settings.minPayout;
  const percent =
    minPayout <= 0
      ? availableBalance > 0
        ? 100
        : 0
      : Math.max(0, Math.min(100, Math.round((availableBalance / minPayout) * 100)));

  const profile = state.authorProfiles.find((a) =>
    userId && a.userId ? a.userId === userId : a.name === writerName,
  );

  return (
    <AuthorShell title="Royalti">
      <section className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <div className="border border-border bg-background p-5">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Wallet className="size-3.5" aria-hidden="true" /> Saldo royalti (ledger)
          </p>
          <p className="mt-3 text-4xl font-semibold tabular-nums">{formatRupiah(totalBalance)}</p>
          <dl className="mt-3 space-y-1.5 border-y border-border py-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Sedang diproses payout</dt>
              <dd className="font-semibold text-warning">{formatRupiah(processingAmount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Saldo belum dijadwalkan</dt>
              <dd className="font-semibold text-foreground">{formatRupiah(availableBalance)}</dd>
            </div>
          </dl>
          <p className="mt-2.5 text-xs text-muted-foreground">
            Minimum payout {formatRupiah(minPayout)} · cutoff akhir bulan, diproses awal bulan
            berikutnya · pajak {state.settings.taxRate}%.
          </p>
          <Progress
            value={percent}
            className="mt-4 h-2.5"
            aria-label={`Progress menuju minimum payout ${percent} persen`}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {availableBalance < 0
              ? `Saldo negatif ${formatRupiah(availableBalance)} akibat storno — otomatis dipotong dari penjualan berikutnya.`
              : availableBalance >= minPayout
                ? `${percent}% — ambang terpenuhi untuk payout periode ini.`
                : `${percent}% — kurang ${formatRupiah(minPayout - availableBalance)} menuju ambang payout.`}
          </p>
          {profile && !profile.bankVerified && (
            <p className="mt-3 rounded-md bg-warning/10 p-2.5 text-xs text-warning">
              Rekening Anda belum terverifikasi admin — payout akan di-roll-over sampai
              diverifikasi.{" "}
              <Link to="/penulis/profil" className="font-semibold underline">
                Cek Profil &amp; Rekening
              </Link>
            </p>
          )}
        </div>

        <div className="border border-border bg-background">
          <h2 className="border-b border-border px-5 py-3.5 font-semibold">Riwayat payout</h2>
          {myPayouts.length === 0 ? (
            <p className="px-5 py-8 text-sm text-muted-foreground">
              Belum ada riwayat payout untuk akun ini.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead className="text-right">Netto</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Tanggal / Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myPayouts.map((payout) => (
                  <TableRow key={payout.id}>
                    <TableCell className="font-medium">{payout.period}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRupiah(payout.net)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={payout.status} />
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {payout.status === "Dibayar" && payout.paidAt
                        ? formatDate(payout.paidAt)
                        : payout.status === "Rolled over" && payout.rolloverReason
                          ? payout.rolloverReason
                          : "Menunggu transfer admin"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </section>

      <section aria-label="Ledger royalti" className="mt-8 border border-border bg-background">
        <h2 className="border-b border-border px-5 py-3.5 font-semibold">
          Ledger royalti (append-only, urut kronologis)
        </h2>
        {ledgerWithBalance.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">
            Belum ada pergerakan royalti. Royalti tercatat otomatis saat pesanan buku Anda
            terverifikasi dibayar.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tanggal</TableHead>
                <TableHead>Keterangan</TableHead>
                <TableHead>Tipe</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ledgerWithBalance.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDate(entry.date)}
                  </TableCell>
                  <TableCell className="font-medium">{entry.desc}</TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground">
                      {royaltyTypeLabel[entry.type]}
                    </span>
                  </TableCell>
                  <TableCell
                    className={`text-right tabular-nums ${entry.amount < 0 ? "text-danger" : "text-success"}`}
                  >
                    {entry.amount < 0
                      ? `−${formatRupiah(-entry.amount)}`
                      : `+${formatRupiah(entry.amount)}`}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatRupiah(entry.balance)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
          Royalti = % harga jual setelah diskon per format (default cetak{" "}
          {state.settings.defaultRoyaltyCetak}% · digital {state.settings.defaultRoyaltyDigital}%).
          Ongkir tidak dihitung. Refund memicu entri storno.{" "}
          <Link to="/penulis/profil" className="font-medium text-primary hover:underline">
            Periksa rekening payout di Profil &amp; Rekening
          </Link>
          .
        </p>
      </section>
    </AuthorShell>
  );
}
