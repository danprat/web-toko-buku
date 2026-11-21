import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronLeft,
  Clock3,
  Copy,
  MapPin,
  Minus,
  Plus,
  ShoppingCart,
  Timer,
  Truck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/storefront-shell";
import { StatusBadge } from "@/components/status-badge";
import { UploadBukti } from "@/components/upload-bukti";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { bankAccounts, books, formatRupiah, shippingRates } from "@/lib/publishing-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — Ruang Naskah" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Checkout — Ruang Naskah" },
      { property: "og:description", content: "Selesaikan pesanan buku cetak dan digital Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckoutPage,
});

const initialItems = [
  { slug: "kota-di-balik-hujan", format: "Cetak", price: 96000, qty: 1, physical: true },
  { slug: "fiksi-fajar", format: "EPUB", price: 45000, qty: 1, physical: false },
];

const savedAddresses = [
  {
    label: "Rumah — Jl. Kenanga No. 12, Cibinong",
    name: "Dewi Anggraini",
    phone: "0813-9922-1144",
    address: "Jl. Kenanga No. 12 RT 03/RW 05",
    kecamatan: "Cibinong",
    kota: "Kab. Bogor",
    postal: "16911",
  },
];

type FormState = {
  name: string;
  phone: string;
  address: string;
  kecamatan: string;
  kota: string;
  postal: string;
};

const emptyForm: FormState = {
  name: "",
  phone: "",
  address: "",
  kecamatan: "",
  kota: "",
  postal: "",
};

function useCountdown(active: boolean, initialHours: number) {
  const [deadline, setDeadline] = useState(() => Date.now() + initialHours * 3600_000);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setDeadline(Date.now() + initialHours * 3600_000);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const remaining = active ? Math.max(0, deadline - now) : 0;
  const hours = Math.floor(remaining / 3600_000);
  const minutes = Math.floor((remaining % 3600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  const expired = active && remaining <= 0;

  return {
    expired,
    label: `${hours} j ${minutes} mnt${hours === 0 ? ` ${seconds} dtk` : ""}`,
    extend: () => setDeadline(Date.now() + 48 * 3600_000),
  };
}

function CheckoutPage() {
  const [items, setItems] = useState(initialItems);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Partial<FormState>>({});
  const [courier, setCourier] = useState("");
  const [ordered, setOrdered] = useState(false);
  const [copied, setCopied] = useState("");

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const hasPhysical = items.some((item) => item.physical);
  const cartWeightGram = items
    .filter((item) => item.physical)
    .reduce((sum, item) => {
      const book = books.find((entry) => entry.slug === item.slug);
      const weight = book?.formats.find((format) => format.name === item.format)?.weightGram ?? 300;
      return sum + weight * item.qty;
    }, 0);
  const stepDone = (id: number) => step > id || (id === 2 && !hasPhysical);
  const shippingCost =
    shippingRates.find((rate) => `${rate.courier} ${rate.service}` === courier)?.price ?? 0;
  const total = subtotal + shippingCost;
  const countdown = useCountdown(ordered, 48);

  const addressFilled = useMemo(
    () => Boolean(form.name && form.phone && form.address && form.kecamatan && form.kota),
    [form],
  );

  const validateForm = () => {
    const next: Partial<FormState> = {};
    if (form.name.trim().length < 3) next.name = "Nama penerima wajib diisi.";
    if (!/^08\d{7,12}$/.test(form.phone.replace(/[\s-]/g, "")))
      next.phone = "Gunakan format nomor Indonesia, diawali 08 (contoh: 081399221144).";
    if (form.address.trim().length < 10)
      next.address = "Tulis alamat lengkap dengan patokan yang jelas.";
    if (!form.kecamatan) next.kecamatan = "Pilih kecamatan.";
    if (!form.kota) next.kota = "Pilih kota/kabupaten.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const applySaved = (label: string) => {
    const saved = savedAddresses.find((item) => item.label === label);
    if (!saved) return;
    setForm({
      name: saved.name,
      phone: saved.phone,
      address: saved.address,
      kecamatan: saved.kecamatan,
      kota: saved.kota,
      postal: saved.postal,
    });
    setErrors({});
    toast.success("Alamat tersimpan diterapkan", { description: saved.label });
  };

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ""));
      setCopied(value);
      toast.success(`${label} tersalin`);
    } catch {
      toast.error("Gagal menyalin", { description: "Salin manual dari teks rekening." });
    }
  };

  const setQty = (slug: string, delta: number) => {
    setItems((current) =>
      current.map((item) =>
        item.slug === slug && item.physical
          ? { ...item, qty: Math.max(1, Math.min(9, item.qty + delta)) }
          : item,
      ),
    );
  };

  const steps = [
    { id: 1, label: "Keranjang" },
    { id: 2, label: "Alamat & Ongkir" },
    { id: 3, label: "Pembayaran" },
  ];

  return (
    <StorefrontShell activePath="/checkout">
      <main className="mx-auto max-w-6xl px-4 py-8 pb-28 sm:px-6 sm:pb-10 lg:px-8">
        <h1 className="text-2xl font-semibold sm:text-3xl">Checkout</h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <BadgeCheck className="size-4 text-success" aria-hidden="true" />
          Masuk sebagai <span className="font-medium text-foreground">Dewi Anggraini</span>{" "}
          (pratinjau) — lisensi digital & riwayat terikat akun.
        </p>

        <ol className="mt-6 flex items-center gap-2" aria-label="Langkah checkout">
          {steps.map((item, index) => (
            <li key={item.label} className="flex flex-1 items-center gap-2">
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-semibold",
                  stepDone(item.id)
                    ? "border-success bg-success text-white"
                    : step === item.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted text-muted-foreground",
                )}
              >
                {stepDone(item.id) ? <Check className="size-4" aria-hidden="true" /> : item.id}
              </span>
              <span
                className={cn(
                  "text-sm whitespace-nowrap",
                  step === item.id ? "font-semibold" : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
              {index < steps.length - 1 && (
                <span className="hidden h-0.5 flex-1 bg-border sm:block" aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            {/* Step 1: Keranjang */}
            {step === 1 && (
              <section aria-label="Keranjang" className="border border-border bg-background">
                <div className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
                  <ShoppingCart className="size-4 text-primary" aria-hidden="true" />
                  <h2 className="font-semibold">Keranjang Anda</h2>
                </div>
                <ul className="divide-y divide-border">
                  {items.map((item) => {
                    const book = books.find((entry) => entry.slug === item.slug);
                    if (!book) return null;
                    return (
                      <li
                        key={`${item.slug}-${item.format}`}
                        className="flex gap-4 px-4 py-4 sm:px-5"
                      >
                        <img
                          src={book.cover}
                          alt={`Sampul ${book.title}`}
                          className="size-16 shrink-0 border border-border object-cover sm:size-20"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{book.title}</p>
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            Format {item.format}
                          </p>
                          {item.physical ? (
                            <div className="mt-2 inline-flex items-center border border-border">
                              <button
                                type="button"
                                className="grid size-9 place-items-center hover:bg-accent"
                                onClick={() => setQty(item.slug, -1)}
                                aria-label="Kurangi jumlah"
                              >
                                <Minus className="size-3.5" aria-hidden="true" />
                              </button>
                              <span className="w-8 text-center text-sm font-semibold">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                className="grid size-9 place-items-center hover:bg-accent"
                                onClick={() => setQty(item.slug, 1)}
                                aria-label="Tambah jumlah"
                              >
                                <Plus className="size-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <p className="mt-1 text-xs text-muted-foreground">
                              Lisensi aktif setelah pembayaran diverifikasi.
                            </p>
                          )}
                        </div>
                        <p className="shrink-0 font-semibold">
                          {formatRupiah(item.price * item.qty)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <div className="flex flex-col gap-3 border-t border-border px-4 py-4 sm:flex-row sm:justify-end sm:px-5">
                  <Button variant="outline" className="h-11" onClick={() => history.back()}>
                    <ChevronLeft aria-hidden="true" /> Lanjut belanja
                  </Button>
                  <Button className="h-11" onClick={() => setStep(hasPhysical ? 2 : 3)}>
                    {hasPhysical ? "Lanjut ke Alamat" : "Lanjut ke Pembayaran"}
                  </Button>
                </div>
              </section>
            )}

            {/* Step 2: Alamat & Ongkir */}
            {step === 2 && (
              <section aria-label="Alamat dan pengiriman" className="space-y-6">
                <div className="border border-border bg-background">
                  <div className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
                    <MapPin className="size-4 text-primary" aria-hidden="true" />
                    <h2 className="font-semibold">Alamat pengiriman</h2>
                  </div>
                  <div className="px-4 py-4 sm:px-5">
                    <div>
                      <Label htmlFor="address-book">Buku alamat</Label>
                      <Select onValueChange={applySaved}>
                        <SelectTrigger
                          className="mt-1.5 h-11 w-full"
                          id="address-book"
                          aria-label="Pilih alamat tersimpan"
                        >
                          <SelectValue placeholder="Gunakan alamat tersimpan…" />
                        </SelectTrigger>
                        <SelectContent>
                          {savedAddresses.map((saved) => (
                            <SelectItem key={saved.label} value={saved.label}>
                              {saved.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="checkout-name">Nama penerima</Label>
                        <Input
                          id="checkout-name"
                          value={form.name}
                          onChange={(event) => setForm({ ...form, name: event.target.value })}
                          className={cn("mt-1.5 h-11", errors.name && "border-danger")}
                          placeholder="Nama lengkap penerima"
                        />
                        {errors.name && <p className="mt-1.5 text-sm text-danger">{errors.name}</p>}
                      </div>
                      <div>
                        <Label htmlFor="checkout-phone">Nomor telepon</Label>
                        <Input
                          id="checkout-phone"
                          value={form.phone}
                          onChange={(event) => setForm({ ...form, phone: event.target.value })}
                          inputMode="tel"
                          className={cn("mt-1.5 h-11", errors.phone && "border-danger")}
                          placeholder="08xxxxxxxxxx"
                        />
                        {errors.phone && (
                          <p className="mt-1.5 text-sm text-danger">{errors.phone}</p>
                        )}
                      </div>
                      <div className="sm:col-span-2">
                        <Label htmlFor="checkout-address">Alamat lengkap</Label>
                        <Input
                          id="checkout-address"
                          value={form.address}
                          onChange={(event) => setForm({ ...form, address: event.target.value })}
                          className={cn("mt-1.5 h-11", errors.address && "border-danger")}
                          placeholder="Jalan, nomor rumah, RT/RW, patokan"
                        />
                        {errors.address && (
                          <p className="mt-1.5 text-sm text-danger">{errors.address}</p>
                        )}
                      </div>
                      <div>
                        <Label htmlFor="checkout-kecamatan">Kecamatan</Label>
                        <Select
                          value={form.kecamatan}
                          onValueChange={(value) => setForm({ ...form, kecamatan: value })}
                        >
                          <SelectTrigger className="mt-1.5 h-11 w-full" id="checkout-kecamatan">
                            <SelectValue placeholder="Pilih kecamatan" />
                          </SelectTrigger>
                          <SelectContent>
                            {["Cibinong", "Lowokwaru", "Gelora", "Cimanggis"].map((item) => (
                              <SelectItem key={item} value={item}>
                                {item}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.kecamatan && (
                          <p className="mt-1.5 text-sm text-danger">{errors.kecamatan}</p>
                        )}
                      </div>
                      <div>
                        <Label htmlFor="checkout-kota">Kota / Kabupaten</Label>
                        <Select
                          value={form.kota}
                          onValueChange={(value) => setForm({ ...form, kota: value })}
                        >
                          <SelectTrigger className="mt-1.5 h-11 w-full" id="checkout-kota">
                            <SelectValue placeholder="Pilih kota/kabupaten" />
                          </SelectTrigger>
                          <SelectContent>
                            {["Kab. Bogor", "Kota Malang", "Jakarta Pusat", "Kota Depok"].map(
                              (item) => (
                                <SelectItem key={item} value={item}>
                                  {item}
                                </SelectItem>
                              ),
                            )}
                          </SelectContent>
                        </Select>
                        {errors.kota && <p className="mt-1.5 text-sm text-danger">{errors.kota}</p>}
                      </div>
                      <div>
                        <Label htmlFor="checkout-postal">Kode pos</Label>
                        <Input
                          id="checkout-postal"
                          value={form.postal}
                          onChange={(event) => setForm({ ...form, postal: event.target.value })}
                          inputMode="numeric"
                          className="mt-1.5 h-11"
                          placeholder="16911"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border border-border bg-background">
                  <div className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
                    <Truck className="size-4 text-primary" aria-hidden="true" />
                    <h2 className="font-semibold">Pilih pengiriman</h2>
                    <span className="ml-auto text-xs text-muted-foreground">
                      Berat dihitung otomatis: {cartWeightGram} g
                    </span>
                  </div>
                  <div className="px-4 py-4 sm:px-5">
                    <div
                      role="radiogroup"
                      aria-label="Kurir dan layanan"
                      className="grid gap-3 sm:grid-cols-2"
                    >
                      {shippingRates.map((rate) => {
                        const selected = courier === `${rate.courier} ${rate.service}`;
                        return (
                          <button
                            key={`${rate.courier}-${rate.service}`}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setCourier(`${rate.courier} ${rate.service}`)}
                            className={cn(
                              "flex items-center justify-between gap-3 border p-4 text-left transition-colors",
                              selected
                                ? "border-primary bg-primary/5"
                                : "border-border hover:border-primary/40",
                            )}
                          >
                            <span>
                              <span className="block font-semibold">
                                {rate.courier} · {rate.service}
                              </span>
                              <span className="mt-0.5 block text-sm text-muted-foreground">
                                Estimasi {rate.eta}
                              </span>
                            </span>
                            <span className="font-semibold">{formatRupiah(rate.price)}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                      Opsi kurir tidak muncul untuk alamat Anda?{" "}
                      <span className="text-foreground underline">Hubungi admin</span> — kami bantu
                      buat pesanan manual.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                  <Button variant="outline" className="h-11" onClick={() => setStep(1)}>
                    <ChevronLeft aria-hidden="true" /> Kembali ke keranjang
                  </Button>
                  <Button
                    className="h-11"
                    disabled={!addressFilled || !courier}
                    onClick={() => {
                      if (!validateForm()) return;
                      setStep(3);
                    }}
                  >
                    Lanjut ke Pembayaran
                  </Button>
                </div>
              </section>
            )}

            {/* Step 3: Pembayaran */}
            {step === 3 && !ordered && (
              <section
                aria-label="Konfirmasi pesanan"
                className="border border-border bg-background"
              >
                <div className="border-b border-border px-4 py-3 sm:px-5">
                  <h2 className="font-semibold">Konfirmasi & buat pesanan</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Periksa ringkasan, lalu buat pesanan untuk mendapat instruksi transfer.
                  </p>
                </div>
                <ul className="divide-y divide-border">
                  {items.map((item) => {
                    const book = books.find((entry) => entry.slug === item.slug);
                    return (
                      <li
                        key={`${item.slug}-${item.format}`}
                        className="flex items-center justify-between gap-4 px-4 py-3 text-sm sm:px-5"
                      >
                        <span>
                          {book?.title} · {item.format} × {item.qty}
                          {!item.physical && (
                            <span className="ml-2 text-xs text-muted-foreground">(digital)</span>
                          )}
                        </span>
                        <span className="font-semibold">{formatRupiah(item.price * item.qty)}</span>
                      </li>
                    );
                  })}
                </ul>
                {hasPhysical && (
                  <div className="flex items-center justify-between gap-4 border-t border-border px-4 py-3 text-sm sm:px-5">
                    <span className="text-muted-foreground">
                      Kirim ke {form.name || "—"}, {form.kecamatan}, {form.kota} — via {courier}
                    </span>
                    <span className="font-semibold">{formatRupiah(shippingCost)}</span>
                  </div>
                )}
                <div className="flex flex-col gap-3 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-5">
                  <Button
                    variant="outline"
                    className="h-11"
                    onClick={() => setStep(hasPhysical ? 2 : 1)}
                  >
                    <ChevronLeft aria-hidden="true" /> Kembali
                  </Button>
                  <Button
                    className="h-12 px-6"
                    onClick={() => {
                      setOrdered(true);
                      toast.success("Pesanan dibuat", {
                        description: "Selesaikan transfer sebelum batas waktu 48 jam.",
                      });
                    }}
                  >
                    Buat Pesanan
                  </Button>
                </div>
              </section>
            )}

            {step === 3 && ordered && (
              <section aria-label="Instruksi pembayaran" className="space-y-5">
                <div className="border border-border bg-background p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status="Menunggu Pembayaran" />
                    <span className="text-sm text-muted-foreground">Pesanan ORD-20261121-005</span>
                    <Button asChild size="sm" variant="ghost" className="ml-auto h-9 text-primary">
                      <Link to="/pesanan">
                        Pesanan Saya <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    Transfer{" "}
                    <span className="font-semibold text-foreground">{formatRupiah(total)}</span> ke
                    salah satu rekening berikut lalu upload bukti. Status pesanan selalu tampil di
                    halaman ini.
                  </p>
                </div>

                <div className="border border-border bg-background p-4 sm:p-5">
                  <h2 className="font-semibold">Rekening tujuan</h2>
                  <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                    {bankAccounts.map((account) => (
                      <li
                        key={account.number}
                        className="flex items-center justify-between gap-3 border border-border bg-surface p-3.5"
                      >
                        <div>
                          <p className="text-xs font-semibold uppercase text-muted-foreground">
                            {account.bank}
                          </p>
                          <p className="mt-1 text-lg font-semibold tabular-nums">
                            {account.number}
                          </p>
                          <p className="text-xs text-muted-foreground">a.n. {account.holder}</p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-10 shrink-0"
                          onClick={() => copyValue(account.number, `Rekening ${account.bank}`)}
                        >
                          {copied === account.number ? (
                            <Check aria-hidden="true" />
                          ) : (
                            <Copy aria-hidden="true" />
                          )}
                          {copied === account.number ? "Tersalin" : "Salin"}
                        </Button>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-4 text-sm">
                    <span className="inline-flex items-center gap-2">
                      <Timer className="size-4 text-warning" aria-hidden="true" />
                      Batas waktu:{" "}
                      <span
                        className={cn(
                          "font-semibold",
                          countdown.expired ? "text-danger" : "text-warning",
                        )}
                      >
                        {countdown.label}
                      </span>
                    </span>
                    {countdown.expired ? (
                      <>
                        <span className="text-sm text-danger">
                          Batas waktu terlampaui — pesanan belum pernah dibayar.
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10"
                          onClick={() => {
                            countdown.extend();
                            toast.success("Batas waktu diperpanjang 48 jam");
                          }}
                        >
                          Perpanjang 48 jam
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Kadaluarsa? Anda dapat memperpanjang 48 jam tanpa membuat pesanan baru.
                      </span>
                    )}
                  </div>
                </div>

                <UploadBukti amount={total} reference="ORD-20261121-005" />

                <div className="border border-border bg-surface p-4 text-sm leading-6 text-muted-foreground">
                  <p className="font-medium text-foreground">Setelah bukti diupload</p>
                  <p className="mt-1">
                    Order berstatus{" "}
                    <span className="font-semibold text-foreground">Menunggu Verifikasi</span>{" "}
                    (dicek maks. 24 jam). Item digital langsung aktif di Library; buku cetak mulai
                    diproses cetak 3–5 hari kerja.
                  </p>
                </div>
              </section>
            )}
          </div>

          {/* Ringkasan sticky */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 border border-border bg-background p-5">
              <h2 className="font-semibold">Ringkasan</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="font-medium">{formatRupiah(subtotal)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Ongkir</dt>
                  <dd className="font-medium">
                    {hasPhysical
                      ? shippingCost
                        ? formatRupiah(shippingCost)
                        : "Pilih kurir"
                      : "Digital"}
                  </dd>
                </div>
                <Separator />
                <div className="flex justify-between gap-3 text-base">
                  <dt className="font-semibold">Total</dt>
                  <dd className="font-semibold">{formatRupiah(total)}</dd>
                </div>
              </dl>
              <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
                <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Pembayaran via transfer manual + verifikasi admin (maks. 24 jam).
              </p>
            </div>
          </aside>
        </div>
      </main>

      {/* Ringkasan mobile: bar bawah */}
      {step < 3 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background p-4 lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-semibold">{formatRupiah(total)}</p>
            </div>
            <Button
              className="h-12 px-6"
              onClick={() => {
                if (step === 1) {
                  setStep(hasPhysical ? 2 : 3);
                  return;
                }
                if (validateForm()) setStep(3);
              }}
              disabled={step === 2 && (!addressFilled || !courier)}
            >
              {step === 1 ? "Lanjut" : "Lanjut ke Pembayaran"}
            </Button>
          </div>
        </div>
      )}
    </StorefrontShell>
  );
}
