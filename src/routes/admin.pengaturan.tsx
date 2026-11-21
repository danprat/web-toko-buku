import { createFileRoute } from "@tanstack/react-router";
import { Plus, Save } from "lucide-react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah, publishingAddOns, publishingPackages } from "@/lib/publishing-data";

export const Route = createFileRoute("/admin/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Pengaturan — Panel Admin" },
      {
        property: "og:description",
        content: "Paket, royalti default, rekening, pengiriman, dan parameter umum.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <AdminShell title="Pengaturan">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          toast.success("Pengaturan tersimpan", {
            description: "Perubahan berlaku untuk transaksi berikutnya.",
          });
        }}
        className="grid gap-6 xl:grid-cols-2"
      >
        <section aria-label="Paket & add-on" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Paket & Add-on</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Harga & isi paket yang tampil di halaman Jasa Penerbitan.
          </p>
          <div className="mt-4 space-y-3">
            {publishingPackages.map((plan) => (
              <div
                key={plan.name}
                className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
              >
                <div className="min-w-0">
                  <p className="font-medium">{plan.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {plan.features.length} fitur · {plan.exemplarCopies} eksemplar
                  </p>
                </div>
                <Input
                  defaultValue={plan.price}
                  inputMode="numeric"
                  aria-label={`Harga paket ${plan.name}`}
                  className="h-10 w-32"
                />
              </div>
            ))}
          </div>
          <Separator className="my-4" />
          <div className="space-y-3">
            {publishingAddOns.map((addon) => (
              <div
                key={addon.name}
                className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
              >
                <p className="min-w-0 truncate text-sm font-medium">{addon.name}</p>
                <Input
                  defaultValue={addon.price}
                  inputMode="numeric"
                  aria-label={`Harga add-on ${addon.name}`}
                  className="h-10 w-32"
                />
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => toast.info("Form add-on baru — pratinjau")}
            >
              <Plus aria-hidden="true" /> Tambah add-on
            </Button>
          </div>
        </section>

        <section aria-label="Royalti default" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Royalti default</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Rate per format — dapat dioverride per judul di form Siap Terbit.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="royalty-cetak">Royalti cetak (%)</Label>
              <Input
                id="royalty-cetak"
                defaultValue="10"
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="royalty-digital">Royalti digital (%)</Label>
              <Input
                id="royalty-digital"
                defaultValue="40"
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="min-payout">Minimum payout (Rp)</Label>
              <Input
                id="min-payout"
                defaultValue="100000"
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="periode-payout">Periode payout</Label>
              <Input
                id="periode-payout"
                defaultValue="Bulanan — cutoff akhir bulan"
                className="mt-1.5 h-11"
                readOnly
              />
            </div>
          </div>
        </section>

        <section aria-label="Pembayaran" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Pembayaran</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Rekening bank aktif untuk semua jenis tagihan (jasa, order).
          </p>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between gap-3 border border-border bg-surface p-3">
              <div>
                <p className="font-medium">BCA · 3820 1188 42</p>
                <p className="text-xs text-muted-foreground">a.n. PT Ruang Naskah Cipta</p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Switch defaultChecked aria-label="Aktifkan rekening BCA" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 border border-border bg-surface p-3">
              <div>
                <p className="font-medium">BNI · 088 3992 118</p>
                <p className="text-xs text-muted-foreground">a.n. PT Ruang Naskah Cipta</p>
              </div>
              <Switch defaultChecked aria-label="Aktifkan rekening BNI" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => toast.info("Form rekening baru — pratinjau")}
            >
              <Plus aria-hidden="true" /> Tambah rekening
            </Button>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="invoice-exp">Kadaluarsa invoice jasa</Label>
              <Input id="invoice-exp" defaultValue="3 hari" className="mt-1.5 h-11" />
            </div>
            <div>
              <Label htmlFor="order-exp">Kadaluarsa pesanan</Label>
              <Input id="order-exp" defaultValue="48 jam" className="mt-1.5 h-11" />
            </div>
          </div>
        </section>

        <section aria-label="Pengiriman" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Pengiriman</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            API ongkir real-time + kurir yang ditampilkan di checkout.
          </p>
          <div className="mt-4 grid gap-4">
            <div>
              <Label htmlFor="biteship-key">API key Biteship</Label>
              <Input
                id="biteship-key"
                defaultValue="biteship_live_sk_••••••••••••"
                type="password"
                className="mt-1.5 h-11"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {["JNE", "SiCepat", "J&T", "AnterAja"].map((courier) => (
                <div
                  key={courier}
                  className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
                >
                  <p className="text-sm font-medium">{courier}</p>
                  <Switch
                    defaultChecked={courier !== "AnterAja"}
                    aria-label={`Aktifkan kurir ${courier}`}
                  />
                </div>
              ))}
            </div>
            <div>
              <Label htmlFor="lead-time">Lead time cetak (ditampilkan ke pembaca)</Label>
              <Input id="lead-time" defaultValue="3–5 hari kerja" className="mt-1.5 h-11" />
            </div>
          </div>
        </section>

        <section
          aria-label="Pengaturan umum"
          className="border border-border bg-background p-5 xl:col-span-2"
        >
          <h2 className="font-semibold">Pengaturan umum</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="max-download">Maks. download digital</Label>
              <Input
                id="max-download"
                defaultValue="3"
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="tax-rate">Potongan pajak royalti (%)</Label>
              <Input id="tax-rate" defaultValue="0" inputMode="numeric" className="mt-1.5 h-11" />
            </div>
            <div>
              <Label htmlFor="brand-name">Nama/brand platform</Label>
              <Input id="brand-name" defaultValue="Ruang Naskah" className="mt-1.5 h-11" />
            </div>
            <div>
              <Label htmlFor="support-contact">Kontak dukungan</Label>
              <Input
                id="support-contact"
                defaultValue="halo@ruangnaskah.id"
                className="mt-1.5 h-11"
              />
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="legal-text">Teks legal statis (halaman publik)</Label>
            <Textarea
              id="legal-text"
              rows={3}
              defaultValue="Hak cipta naskah tetap milik penulis. Buku cetak diproduksi dengan sistem print-on-demand — dicetak setelah pesanan terverifikasi. Lisensi digital ber-watermark tidak dapat dipindahkan antar-akun."
              className="mt-1.5"
            />
          </div>
          <div className="mt-4">
            <Label htmlFor="faq-text">FAQ statis (halaman Jasa Penerbitan)</Label>
            <Textarea
              id="faq-text"
              rows={3}
              defaultValue="Apakah naskah saya tetap milik saya? — Ya. Berapa lama produksi? — Editing 14 hari, layout & cover 10 hari, proof 5 hari (SLA, bukan janji). Bagaimana royalti dihitung? — % dari harga jual per format, payout bulanan."
              className="mt-1.5"
            />
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            Nilai contoh harga mengikuti dokumen docs — angka final ditentukan admin.
          </p>
        </section>

        <div className="flex justify-end xl:col-span-2">
          <Button type="submit" className="h-12 px-6">
            <Save aria-hidden="true" /> Simpan semua pengaturan
          </Button>
        </div>
      </form>
    </AdminShell>
  );
}
