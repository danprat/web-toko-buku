import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronDown,
  CircleHelp,
  FileText,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";

import { StorefrontShell } from "@/components/storefront-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { getPackageIncludedAddOns } from "@/lib/domain/state-machine";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/jasa-penerbitan")({
  head: () => ({
    meta: [
      { title: "Jasa Penerbitan Buku & Pengajuan ISBN — Ruang Naskah" },
      {
        name: "description",
        content:
          "Terbitkan buku Anda dari naskah hingga tayang di toko. Bandingkan paket penerbitan Ruang Naskah lengkap dengan editing, desain sampul, proof cetak, pengajuan ISBN Perpusnas RI, dan royalti transparan.",
      },
      { property: "og:title", content: "Jasa Penerbitan Buku & Pengajuan ISBN — Ruang Naskah" },
      {
        property: "og:description",
        content:
          "Terbitkan buku Anda dari naskah hingga tayang di toko. Bandingkan paket penerbitan Ruang Naskah lengkap dengan editing, desain sampul, proof cetak, pengajuan ISBN Perpusnas RI, dan royalti transparan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PublishingPage,
});

function PublishingPage() {
  const { state } = useAppStore();
  const packages = state.settings.packages;
  const addOns = state.settings.addOns;

  const [selectedPlan, setSelectedPlan] = useState(
    packages.find((p) => p.popular)?.name ?? packages[0]?.name ?? "Berkembang",
  );
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);

  useEffect(() => {
    if (packages.length === 0) return;
    if (!packages.some((p) => p.name === selectedPlan)) {
      setSelectedPlan(packages.find((p) => p.popular)?.name ?? packages[0]?.name ?? "");
    }
  }, [packages, selectedPlan]);

  const includedAddOns = getPackageIncludedAddOns(selectedPlan, packages);

  const selectPackage = (name: string) => {
    setSelectedPlan(name);
    const newlyIncluded = new Set(getPackageIncludedAddOns(name, packages));
    // Otomatis lepas add-on yang sudah termasuk paket agar tidak terbayar ganda
    setSelectedAddOns((current) => current.filter((item) => !newlyIncluded.has(item)));
  };

  const chooseAddOn = (name: string) => {
    if (includedAddOns.includes(name)) return;
    setSelectedAddOns((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    );
  };

  const chosenPlanObj = packages.find((p) => p.name === selectedPlan);
  const addOnTotal = addOns
    .filter((addon) => selectedAddOns.includes(addon.name) && !includedAddOns.includes(addon.name))
    .reduce((sum, addon) => sum + addon.price, 0);
  const estimatedTotal = (chosenPlanObj?.price ?? 0) + addOnTotal;

  const submissionSearch = {
    paket: selectedPlan,
    ...(selectedAddOns.length ? { addons: selectedAddOns.join(",") } : {}),
  };

  return (
    <StorefrontShell activePath="/jasa-penerbitan">
      <main>
        <section className="mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6 sm:pb-14 lg:px-8 lg:pt-16">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="secondary" className="gap-1.5 rounded-full px-3 py-1.5">
              <Sparkles className="size-3.5 text-primary" aria-hidden="true" /> Layanan penerbitan
            </Badge>
            <h1 className="mt-5 text-3xl font-semibold leading-tight sm:text-5xl">
              Satu naskah. Banyak kemungkinan.
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              Dari pemeriksaan naskah hingga buku siap dibaca, pilih tingkat pendampingan yang
              paling pas.
            </p>
          </div>
          <div className="mt-9 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <Check className="size-4 text-success" aria-hidden="true" /> Harga transparan
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="size-4 text-success" aria-hidden="true" /> ISBN resmi
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="size-4 text-success" aria-hidden="true" /> Refund 100% bila ditolak
              kurasi
            </span>
          </div>
        </section>

        <section className="bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
            <div
              className={`grid gap-4 ${
                packages.length === 1
                  ? "mx-auto max-w-lg md:grid-cols-1"
                  : packages.length === 2
                    ? "mx-auto max-w-4xl md:grid-cols-2"
                    : "md:grid-cols-3"
              }`}
            >
              {packages.map((plan) => {
                const isSelected = selectedPlan === plan.name;
                return (
                  <article
                    key={plan.code}
                    className={`relative flex flex-col border bg-background p-5 sm:p-6 ${isSelected ? "border-primary ring-1 ring-primary" : "border-border"}`}
                  >
                    {plan.popular && (
                      <Badge className="absolute -top-3 left-5">Paling dipilih</Badge>
                    )}
                    <h2 className="text-lg font-semibold">{plan.name}</h2>
                    <p className="mt-1 min-h-12 text-sm leading-5 text-muted-foreground">
                      {plan.description}
                    </p>
                    <p className="mt-5 text-3xl font-semibold">{formatRupiah(plan.price)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Biaya paket, full di depan · {plan.exemplarCopies} eksemplar cetak
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Royalti {plan.royaltyCetak ?? state.settings.defaultRoyaltyCetak}% cetak ·{" "}
                      {plan.royaltyDigital ?? state.settings.defaultRoyaltyDigital}% digital
                    </p>
                    <div className="my-5 border-t border-border" />
                    <ul className="flex-1 space-y-3 text-sm">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex gap-2.5">
                          <Check
                            className="mt-0.5 size-4 shrink-0 text-success"
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6 grid gap-2">
                      <Button
                        type="button"
                        variant={isSelected ? "secondary" : "outline"}
                        className="h-11 w-full"
                        onClick={() => selectPackage(plan.name)}
                      >
                        {isSelected ? "Paket dipilih" : `Pilih paket ${plan.name}`}
                      </Button>
                      <Button asChild className="h-11 w-full">
                        <Link
                          to="/penulis/pengajuan"
                          search={{
                            paket: plan.name,
                            ...(selectedAddOns.length
                              ? {
                                  addons: selectedAddOns
                                    .filter(
                                      (a) =>
                                        !getPackageIncludedAddOns(plan.name, packages).includes(a),
                                    )
                                    .join(","),
                                }
                              : {}),
                          }}
                        >
                          Lanjut pengajuan <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8 lg:py-16">
          <div>
            <p className="text-sm font-semibold text-primary">Tambahan opsional</p>
            <h2 className="mt-2 text-2xl font-semibold">Sesuaikan kebutuhan buku</h2>
            <p className="mt-3 leading-7 text-muted-foreground">
              Pilihan paket dan add-on di bawah otomatis dibawa ke form pengajuan. Layanan yang
              sudah termasuk di paket{" "}
              <span className="font-medium text-foreground">{selectedPlan}</span> ditandai otomatis
              agar tidak terbayar ganda.
            </p>
            <div className="mt-6 flex items-start gap-3 border-l-2 border-primary pl-4 text-sm leading-6 text-muted-foreground">
              <FileText className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
              <p>File dan data naskah baru diminta setelah paket dipilih.</p>
            </div>
          </div>
          <div className="divide-y divide-border border-y border-border">
            {addOns.map((addon) => {
              const included = includedAddOns.includes(addon.name);
              const checked = included || selectedAddOns.includes(addon.name);
              const checkboxId = `addon-${addon.id}`;
              return (
                <label
                  key={addon.id}
                  htmlFor={checkboxId}
                  className={`flex min-h-20 items-center gap-4 py-4 ${included ? "opacity-75" : "cursor-pointer"}`}
                >
                  <Checkbox
                    id={checkboxId}
                    checked={checked}
                    disabled={included}
                    onCheckedChange={() => chooseAddOn(addon.name)}
                  />
                  <span className="flex-1">
                    <span className="block font-medium">{addon.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{addon.detail}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold">
                    {included ? (
                      <Badge variant="secondary">Sudah termasuk paket</Badge>
                    ) : (
                      formatRupiah(addon.price)
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid gap-10 lg:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-primary">Langkah penerbitan</p>
                <h2 className="mt-2 text-2xl font-semibold">Dari naskah sampai terbit</h2>
                <div className="mt-6 space-y-5">
                  {[
                    "Pilih paket dan layanan tambahan",
                    "Kirim data buku serta naskah",
                    "Produksi, tinjau, dan setujui 3 milestone",
                    "Buku terbit dan laporan royalti dimulai",
                  ].map((step, index) => (
                    <div key={step} className="flex gap-4">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-info-soft text-sm font-semibold text-info-foreground">
                        {index + 1}
                      </span>
                      <div className="border-b border-border pb-4">
                        <p className="font-medium">{step}</p>
                        <p className="mt-1 text-sm leading-5 text-muted-foreground">
                          {index === 0
                            ? "Pilih pendampingan yang sesuai dengan kesiapan naskah."
                            : index === 1
                              ? "Lengkapi data dan unggah file draft DOCX/PDF hingga 50 MB."
                              : index === 2
                                ? "Approval naskah, pilihan alternatif cover, dan proof cetak dengan revisi unlimited per tahap."
                                : "Pantau penjualan cetak & digital serta saldo royalti di dashboard penulis."}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h2 className="text-2xl font-semibold">Pertanyaan umum</h2>
                <div className="mt-5 divide-y divide-border border-y border-border">
                  {[
                    [
                      "Apakah naskah saya tetap menjadi milik saya?",
                      "Hak cipta tetap pada penulis. Ketentuan lengkap dijelaskan pada perjanjian penerbitan.",
                    ],
                    [
                      "Bagaimana bila naskah tidak lolos kurasi?",
                      "Kurasi adalah titik kendali mutu sebelum produksi. Jika naskah ditolak, pembayaran jasa dikembalikan 100% ke rekening Anda.",
                    ],
                    [
                      "Bagaimana royalti dihitung?",
                      `Default royalti cetak ${state.settings.defaultRoyaltyCetak}% dan digital ${state.settings.defaultRoyaltyDigital}% dari harga jual setelah diskon (tidak termasuk ongkir). Payout bulanan dengan ambang ${formatRupiah(state.settings.minPayout)}.`,
                    ],
                  ].map(([question, answer]) => (
                    <details key={question} className="group py-4">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                        {question}
                        <ChevronDown
                          className="size-4 shrink-0 transition-transform group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="mt-3 text-sm leading-6 text-muted-foreground">{answer}</p>
                    </details>
                  ))}
                </div>
                <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
                  <CircleHelp className="size-4 shrink-0" aria-hidden="true" /> Ketentuan final
                  dikonfirmasi saat pengajuan.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3 rounded-md bg-info-soft p-4 text-sm">
                  <BookOpenCheck
                    className="size-5 shrink-0 text-info-foreground"
                    aria-hidden="true"
                  />
                  <span className="flex-1">
                    Pilihan Anda: <strong>Paket {selectedPlan}</strong>
                    {selectedAddOns.length ? ` + ${selectedAddOns.length} add-on` : ""} · Estimasi{" "}
                    <strong>{formatRupiah(estimatedTotal)}</strong>.
                  </span>
                  <Button asChild size="sm" className="h-10 shrink-0">
                    <Link to="/penulis/pengajuan" search={submissionSearch}>
                      Mulai pengajuan
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </StorefrontShell>
  );
}
