import { requireAdminUser } from "@/lib/guard";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { slugify } from "@/lib/domain/state-machine";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/pengaturan")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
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
  const { state, updateSettings } = useAppStore();
  const s = state.settings;

  const [packages, setPackages] = useState(s.packages);
  const [addOns, setAddOns] = useState(s.addOns);
  const [bankAccounts, setBankAccounts] = useState(s.bankAccounts);
  const [defaultRoyaltyCetak, setDefaultRoyaltyCetak] = useState(String(s.defaultRoyaltyCetak));
  const [defaultRoyaltyDigital, setDefaultRoyaltyDigital] = useState(
    String(s.defaultRoyaltyDigital),
  );
  const [minPayout, setMinPayout] = useState(String(s.minPayout));
  const [taxRate, setTaxRate] = useState(String(s.taxRate));
  const [invoiceExpiryDays, setInvoiceExpiryDays] = useState(String(s.invoiceExpiryDays));
  const [orderExpiryHours, setOrderExpiryHours] = useState(String(s.orderExpiryHours));
  const [couriers, setCouriers] = useState(s.couriers);
  const [leadTimeCetak, setLeadTimeCetak] = useState(s.leadTimeCetak);
  const [maxDownloadDigital, setMaxDownloadDigital] = useState(String(s.maxDownloadDigital));
  const [brandName, setBrandName] = useState(s.brandName);
  const [supportContact, setSupportContact] = useState(s.supportContact);
  const [legalText, setLegalText] = useState(s.legalText);
  const [faqText, setFaqText] = useState(s.faqText);

  // Modal tambah add-on
  const [addOnModal, setAddOnModal] = useState(false);
  const [newAddOnName, setNewAddOnName] = useState("");
  const [newAddOnDetail, setNewAddOnDetail] = useState("");
  const [newAddOnPrice, setNewAddOnPrice] = useState("");

  // Modal tambah rekening
  const [bankModal, setBankModal] = useState(false);
  const [newBankName, setNewBankName] = useState("");
  const [newBankNo, setNewBankNo] = useState("");
  const [newBankHolder, setNewBankHolder] = useState("PT Ruang Naskah Cipta");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPackages(s.packages);
    setAddOns(s.addOns);
    setBankAccounts(s.bankAccounts);
    setDefaultRoyaltyCetak(String(s.defaultRoyaltyCetak));
    setDefaultRoyaltyDigital(String(s.defaultRoyaltyDigital));
    setMinPayout(String(s.minPayout));
    setTaxRate(String(s.taxRate));
    setInvoiceExpiryDays(String(s.invoiceExpiryDays));
    setOrderExpiryHours(String(s.orderExpiryHours));
    setCouriers(s.couriers);
    setLeadTimeCetak(s.leadTimeCetak);
    setMaxDownloadDigital(String(s.maxDownloadDigital));
    setBrandName(s.brandName);
    setSupportContact(s.supportContact);
    setLegalText(s.legalText);
    setFaqText(s.faqText);
  }, [s]);

  const parsePct = (raw: string, fallback: number) => {
    const trimmed = raw.trim();
    if (trimmed === "") return fallback;
    const n = Number(trimmed);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : fallback;
  };

  const handleSaveAll = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!bankAccounts.some((b) => b.active)) {
      toast.error("Minimal 1 rekening bank harus aktif untuk pembayaran.");
      return;
    }
    setSaving(true);
    try {
      const parsedMinPayout =
        minPayout.trim() === "" ? 100000 : Math.max(0, Math.round(Number(minPayout) || 0));
      const res = await updateSettings({
        packages,
        addOns,
        bankAccounts,
        defaultRoyaltyCetak: parsePct(defaultRoyaltyCetak, 10),
        defaultRoyaltyDigital: parsePct(defaultRoyaltyDigital, 40),
        minPayout: parsedMinPayout,
        taxRate: parsePct(taxRate, 0),
        invoiceExpiryDays: Math.max(1, Number(invoiceExpiryDays) || 3),
        orderExpiryHours: Math.max(1, Number(orderExpiryHours) || 48),
        couriers,
        leadTimeCetak: leadTimeCetak.trim() || "3–5 hari kerja",
        maxDownloadDigital: Math.max(1, Number(maxDownloadDigital) || 3),
        brandName: brandName.trim() || "Ruang Naskah",
        supportContact: supportContact.trim() || "halo@ruangnaskah.id",
        legalText: legalText.trim(),
        faqText: faqText.trim(),
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success("Semua pengaturan tersimpan", {
        description:
          "Perubahan langsung berlaku di Storefront, Checkout, Pengajuan, Library, dan Keuangan.",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Pengaturan">
      <form onSubmit={handleSaveAll} className="grid gap-6 xl:grid-cols-2">
        <section aria-label="Paket & add-on" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Paket &amp; Add-on</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Harga &amp; jumlah eksemplar langsung memperbarui halaman Jasa Penerbitan dan Pengajuan.
          </p>
          <div className="mt-4 space-y-3">
            {packages.map((plan) => (
              <div
                key={plan.code}
                className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{plan.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {plan.features.length} fitur · {plan.exemplarCopies} eksemplar
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    value={plan.exemplarCopies}
                    onChange={(e) =>
                      setPackages((curr) =>
                        curr.map((p) =>
                          p.code === plan.code
                            ? { ...p, exemplarCopies: Number(e.target.value.replace(/[^\d]/g, "")) }
                            : p,
                        ),
                      )
                    }
                    inputMode="numeric"
                    aria-label={`Eksemplar paket ${plan.name}`}
                    className="h-10 w-16 bg-background"
                  />
                  <span className="text-xs text-muted-foreground">eks</span>
                  <Input
                    value={plan.price}
                    onChange={(e) =>
                      setPackages((curr) =>
                        curr.map((p) =>
                          p.code === plan.code
                            ? { ...p, price: Number(e.target.value.replace(/[^\d]/g, "")) }
                            : p,
                        ),
                      )
                    }
                    inputMode="numeric"
                    aria-label={`Harga paket ${plan.name}`}
                    className="h-10 w-32 bg-background"
                  />
                </div>
              </div>
            ))}
          </div>
          <Separator className="my-4" />
          <div className="space-y-3">
            {addOns.map((addon) => (
              <div
                key={addon.id}
                className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
              >
                <p className="min-w-0 flex-1 truncate text-sm font-medium">{addon.name}</p>
                <Input
                  value={addon.price}
                  onChange={(e) =>
                    setAddOns((curr) =>
                      curr.map((a) =>
                        a.id === addon.id
                          ? { ...a, price: Number(e.target.value.replace(/[^\d]/g, "")) }
                          : a,
                      ),
                    )
                  }
                  inputMode="numeric"
                  aria-label={`Harga add-on ${addon.name}`}
                  className="h-10 w-32 bg-background"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-9 shrink-0 text-muted-foreground hover:text-danger"
                  aria-label={`Hapus add-on ${addon.name}`}
                  onClick={() => setAddOns((curr) => curr.filter((a) => a.id !== addon.id))}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => setAddOnModal(true)}
            >
              <Plus aria-hidden="true" /> Tambah add-on
            </Button>
          </div>
        </section>

        <section aria-label="Royalti default" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Royalti default</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Rate per format — dapat dioverride per judul di form Siap Terbit / Toko.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="royalty-cetak">Royalti cetak (%)</Label>
              <Input
                id="royalty-cetak"
                value={defaultRoyaltyCetak}
                onChange={(e) => setDefaultRoyaltyCetak(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="royalty-digital">Royalti digital (%)</Label>
              <Input
                id="royalty-digital"
                value={defaultRoyaltyDigital}
                onChange={(e) => setDefaultRoyaltyDigital(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="min-payout">Minimum payout (Rp)</Label>
              <Input
                id="min-payout"
                value={minPayout}
                onChange={(e) => setMinPayout(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="periode-payout">Periode payout</Label>
              <Input
                id="periode-payout"
                value="Bulanan — cutoff akhir bulan"
                className="mt-1.5 h-11 bg-muted"
                readOnly
              />
            </div>
          </div>
        </section>

        <section aria-label="Pembayaran" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Pembayaran</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Rekening aktif langsung ditampilkan di halaman Checkout, Pengajuan, dan dropdown
            UploadBukti.
          </p>
          <div className="mt-4 space-y-3">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
              >
                <div>
                  <p className="font-medium">
                    {acc.bank} · {acc.number}
                  </p>
                  <p className="text-xs text-muted-foreground">a.n. {acc.holder}</p>
                </div>
                <Switch
                  checked={acc.active}
                  aria-label={`Aktifkan rekening ${acc.bank}`}
                  onCheckedChange={(checked) =>
                    setBankAccounts((curr) =>
                      curr.map((b) => (b.id === acc.id ? { ...b, active: checked } : b)),
                    )
                  }
                />
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => setBankModal(true)}
            >
              <Plus aria-hidden="true" /> Tambah rekening
            </Button>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="invoice-exp">Kadaluarsa invoice jasa (hari)</Label>
              <Input
                id="invoice-exp"
                value={invoiceExpiryDays}
                onChange={(e) => setInvoiceExpiryDays(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="order-exp">Kadaluarsa pesanan (jam)</Label>
              <Input
                id="order-exp"
                value={orderExpiryHours}
                onChange={(e) => setOrderExpiryHours(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
          </div>
        </section>

        <section aria-label="Pengiriman" className="border border-border bg-background p-5">
          <h2 className="font-semibold">Pengiriman</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Toggle kurir di bawah langsung menyaring pilihan kurir di Checkout &amp; Shipment Admin.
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
              {Object.entries(couriers).map(([courier, enabled]) => (
                <div
                  key={courier}
                  className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
                >
                  <p className="text-sm font-medium">{courier}</p>
                  <Switch
                    checked={enabled}
                    aria-label={`Aktifkan kurir ${courier}`}
                    onCheckedChange={(checked) =>
                      setCouriers((curr) => ({ ...curr, [courier]: checked }))
                    }
                  />
                </div>
              ))}
            </div>
            <div>
              <Label htmlFor="lead-time">Lead time cetak (ditampilkan ke pembaca)</Label>
              <Input
                id="lead-time"
                value={leadTimeCetak}
                onChange={(e) => setLeadTimeCetak(e.target.value)}
                className="mt-1.5 h-11"
              />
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
                value={maxDownloadDigital}
                onChange={(e) => setMaxDownloadDigital(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="tax-rate">Potongan pajak royalti (%)</Label>
              <Input
                id="tax-rate"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="brand-name">Nama/brand platform</Label>
              <Input
                id="brand-name"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="support-contact">Kontak dukungan</Label>
              <Input
                id="support-contact"
                value={supportContact}
                onChange={(e) => setSupportContact(e.target.value)}
                className="mt-1.5 h-11"
              />
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="legal-text">Teks legal statis (tampil di footer publik)</Label>
            <Textarea
              id="legal-text"
              rows={3}
              value={legalText}
              onChange={(e) => setLegalText(e.target.value)}
              className="mt-1.5"
            />
          </div>
          <div className="mt-4">
            <Label htmlFor="faq-text">FAQ statis (catatan halaman Jasa Penerbitan)</Label>
            <Textarea
              id="faq-text"
              rows={3}
              value={faqText}
              onChange={(e) => setFaqText(e.target.value)}
              className="mt-1.5"
            />
          </div>
        </section>

        <div className="flex justify-end xl:col-span-2">
          <Button type="submit" className="h-12 px-6" disabled={saving}>
            <Save aria-hidden="true" /> Simpan semua pengaturan
          </Button>
        </div>
      </form>

      {/* Modal Tambah Add-on */}
      <Dialog open={addOnModal} onOpenChange={setAddOnModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah layanan add-on</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="new-addon-name">Nama add-on *</Label>
              <Input
                id="new-addon-name"
                value={newAddOnName}
                onChange={(e) => setNewAddOnName(e.target.value)}
                placeholder="Contoh: Proofread bahasa Inggris"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="new-addon-detail">Deskripsi singkat</Label>
              <Input
                id="new-addon-detail"
                value={newAddOnDetail}
                onChange={(e) => setNewAddOnDetail(e.target.value)}
                placeholder="Penjelasan layanan"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="new-addon-price">Harga (Rp) *</Label>
              <Input
                id="new-addon-price"
                value={newAddOnPrice}
                onChange={(e) => setNewAddOnPrice(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOnModal(false)}>
              Batal
            </Button>
            <Button
              disabled={!newAddOnName.trim() || !Number(newAddOnPrice)}
              onClick={() => {
                setAddOns((curr) => [
                  ...curr,
                  {
                    id: `addon-${slugify(newAddOnName)}-${Date.now()}`,
                    name: newAddOnName.trim(),
                    detail: newAddOnDetail.trim() || "Layanan tambahan penerbitan",
                    price: Number(newAddOnPrice),
                  },
                ]);
                setNewAddOnName("");
                setNewAddOnDetail("");
                setNewAddOnPrice("");
                setAddOnModal(false);
                toast.success(
                  "Add-on ditambahkan — klik Simpan semua pengaturan untuk menerapkan.",
                );
              }}
            >
              Tambahkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah Rekening Bank */}
      <Dialog open={bankModal} onOpenChange={setBankModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah rekening bank platform</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="new-bank-name">Nama bank *</Label>
              <Input
                id="new-bank-name"
                value={newBankName}
                onChange={(e) => setNewBankName(e.target.value)}
                placeholder="Contoh: Mandiri"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="new-bank-no">Nomor rekening *</Label>
              <Input
                id="new-bank-no"
                value={newBankNo}
                onChange={(e) => setNewBankNo(e.target.value)}
                placeholder="132 0011 8822 99"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="new-bank-holder">Atas nama *</Label>
              <Input
                id="new-bank-holder"
                value={newBankHolder}
                onChange={(e) => setNewBankHolder(e.target.value)}
                className="mt-1.5 h-11"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBankModal(false)}>
              Batal
            </Button>
            <Button
              disabled={!newBankName.trim() || !newBankNo.trim() || !newBankHolder.trim()}
              onClick={() => {
                setBankAccounts((curr) => [
                  ...curr,
                  {
                    id: `bank-${slugify(newBankName)}-${Date.now()}`,
                    bank: newBankName.trim(),
                    number: newBankNo.trim(),
                    holder: newBankHolder.trim(),
                    active: true,
                  },
                ]);
                setNewBankName("");
                setNewBankNo("");
                setBankModal(false);
                toast.success(
                  "Rekening ditambahkan — klik Simpan semua pengaturan untuk menerapkan.",
                );
              }}
            >
              Tambahkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
