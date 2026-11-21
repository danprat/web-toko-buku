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
import { authorRoyalty, royaltyLedger, royaltyPayouts } from "@/lib/author-data";
import { formatDate, formatRupiah } from "@/lib/publishing-data";

export const Route = createFileRoute("/penulis/royalti")({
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
  const percent = Math.min(
    100,
    Math.round((authorRoyalty.balance / authorRoyalty.minPayout) * 100),
  );
  const ledgerWithBalance = (() => {
    let running = 0;
    const balances = new Map<string, number>();
    for (const entry of [...royaltyLedger].sort((a, b) => a.date.localeCompare(b.date))) {
      running += entry.amount;
      balances.set(`${entry.date}-${entry.desc}`, running);
    }
    return royaltyLedger.map((entry) => ({
      ...entry,
      balance: balances.get(`${entry.date}-${entry.desc}`) ?? authorRoyalty.balance,
    }));
  })();

  return (
    <AuthorShell title="Royalti">
      <section className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <div className="border border-border bg-background p-5">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Wallet className="size-3.5" aria-hidden="true" /> Saldo royalti
          </p>
          <p className="mt-3 text-4xl font-semibold">{formatRupiah(authorRoyalty.balance)}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Minimum payout {formatRupiah(authorRoyalty.minPayout)} · cutoff akhir bulan, diproses
            awal bulan berikutnya.
          </p>
          <Progress
            value={percent}
            className="mt-5 h-2.5"
            aria-label={`Progress menuju minimum payout ${percent} persen`}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {percent}% menuju minimum payout —{" "}
            {authorRoyalty.balance >= authorRoyalty.minPayout
              ? "masuk payout periode ini."
              : "akumulasi berlanjut ke periode berikutnya."}
          </p>
        </div>

        <div className="border border-border bg-background">
          <h2 className="border-b border-border px-5 py-3.5 font-semibold">Riwayat payout</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periode</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Tanggal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {royaltyPayouts.map((payout) => (
                <TableRow key={payout.period}>
                  <TableCell className="font-medium">{payout.period}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatRupiah(payout.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={payout.status} />
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">{payout.date}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section aria-label="Ledger royalti" className="mt-8 border border-border bg-background">
        <h2 className="border-b border-border px-5 py-3.5 font-semibold">Ledger royalti</h2>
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
              <TableRow key={`${entry.date}-${entry.desc}`}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatDate(entry.date)}
                </TableCell>
                <TableCell className="font-medium">{entry.desc}</TableCell>
                <TableCell>
                  <span className="text-sm text-muted-foreground">{entry.type}</span>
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
        <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
          Royalti = % harga jual setelah diskon per format (cetak {10}% × Rp96.000/89.000 · digital{" "}
          {40}% × harga PDF/EPUB). Ongkir tidak dihitung. Refund memicu entri storno. Payout bulanan
          via rekening —{" "}
          <Link to="/penulis/profil" className="font-medium text-primary hover:underline">
            periksa rekening payout di Profil &amp; Rekening
          </Link>
          .
        </p>
      </section>
    </AuthorShell>
  );
}
