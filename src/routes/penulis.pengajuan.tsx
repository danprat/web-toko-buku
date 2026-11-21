import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, ChevronLeft, FileText, Save, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AuthorShell } from "@/components/author-shell";
import { UploadBukti } from "@/components/upload-bukti";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import {
  bankAccounts,
  formatRupiah,
  publishingAddOns,
  publishingPackages,
} from "@/lib/publishing-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/penulis/pengajuan")({
  head: () => ({
    meta: [
      { title: "Ajukan Terbit — Ruang Penulis" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Ajukan Terbit — Ruang Penulis" },
      {
        property: "og:description",
        content: "Tiga langkah mengajukan naskah: paket, data buku, pembayaran.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewSubmissionPage,
});

function NewSubmissionPage() {
  const [step, setStep] = useState(1);
  const [packageName, setPackageName] = useState("Berkembang");
  const [addOns, setAddOns] = useState<string[]>([]);
  const [draftFile, setDraftFile] = useState("");
  const [draftError, setDraftError] = useState("");

  const acceptDraft = (file: File) => {
    setDraftError("");
    if (!/\.(docx|pdf)$/i.test(file.name)) {
      setDraftError("Format harus DOCX atau PDF.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setDraftError("Ukuran file melebihi 50 MB. Kompres atau pisahkan volume terlebih dahulu.");
      return;
    }
    setDraftFile(file.name);
  };
  const fileInput = useRef<HTMLInputElement>(null);

  const chosenPackage = publishingPackages.find((plan) => plan.name === packageName);
  const addOnTotal = publishingAddOns
    .filter((addon) => addOns.includes(addon.name))
    .reduce((sum, addon) => sum + addon.price, 0);
  const total = (chosenPackage?.price ?? 0) + addOnTotal;

  const steps = ["Paket & add-on", "Data buku", "Pembayaran"];

  const submitDraft = () => {
    setStep(3);
    toast.success("Pengajuan dibuat", {
      description:
        "Invoice INV-JASA-202611-023 terbit — transfer dalam 3 hari agar produksi bisa dimulai.",
    });
  };

  return (
    <AuthorShell title="Ajukan Terbit">
      <Link
        to="/penulis"
        className="-mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Ringkasan
      </Link>

      <ol className="mt-4 flex flex-wrap items-center gap-2" aria-label="Langkah pengajuan">
        {steps.map((label, index) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                "grid size-8 place-items-center rounded-full border-2 text-sm font-semibold",
                step > index + 1
                  ? "border-success bg-success text-white"
                  : step === index + 1
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-muted text-muted-foreground",
              )}
            >
              {step > index + 1 ? <Check className="size-4" aria-hidden="true" /> : index + 1}
            </span>
            <span
              className={cn(
                "text-sm",
                step === index + 1 ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
            {index < steps.length - 1 && (
              <span className="mx-1 h-0.5 w-6 bg-border sm:w-10" aria-hidden="true" />
            )}
          </li>
        ))}
        <li className="ml-auto hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
          <Save className="size-3.5" aria-hidden="true" /> Draft tersimpan otomatis per langkah
        </li>
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {/* Langkah 1: Paket & add-on */}
          {step === 1 && (
            <section aria-label="Pilih paket" className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                {publishingPackages.map((plan) => {
                  const selected = packageName === plan.name;
                  return (
                    <button
                      key={plan.name}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPackageName(plan.name)}
                      className={cn(
                        "relative flex flex-col border bg-background p-5 text-left transition-colors",
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40",
                      )}
                    >
                      <span className="flex items-center justify-between">
                        <span className="font-semibold">{plan.name}</span>
                        <span
                          className={cn(
                            "grid size-5 place-items-center rounded-full border-2",
                            selected ? "border-primary" : "border-input",
                          )}
                        >
                          {selected && (
                            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                          )}
                        </span>
                      </span>
                      <span className="mt-3 text-2xl font-semibold">
                        {formatRupiah(plan.price)}
                      </span>
                      <span className="mt-2 text-sm leading-6 text-muted-foreground">
                        {plan.description}
                      </span>
                      <span className="mt-3 text-xs text-muted-foreground">
                        Termasuk {plan.exemplarCopies} eksemplar cetak
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <Link to="/jasa-penerbitan" className="font-medium text-primary hover:underline">
                  Bandingkan detail paket di halaman Jasa Penerbitan
                </Link>
                <span aria-hidden="true">·</span>
                <span>Harga paket final ditentukan admin lewat Pengaturan.</span>
              </p>

              <div className="border border-border bg-background">
                <h2 className="border-b border-border px-4 py-3 font-semibold sm:px-5">
                  Add-on opsional
                </h2>
                <div className="divide-y divide-border">
                  {publishingAddOns.map((addon) => {
                    const checked = addOns.includes(addon.name);
                    return (
                      <label
                        key={addon.name}
                        htmlFor={`pengajuan-${addon.name.replaceAll(" ", "-").toLowerCase()}`}
                        className="flex min-h-16 cursor-pointer items-center gap-4 px-4 py-3 sm:px-5"
                      >
                        <Checkbox
                          id={`pengajuan-${addon.name.replaceAll(" ", "-").toLowerCase()}`}
                          checked={checked}
                          onCheckedChange={() =>
                            setAddOns((current) =>
                              current.includes(addon.name)
                                ? current.filter((item) => item !== addon.name)
                                : [...current, addon.name],
                            )
                          }
                        />
                        <span className="flex-1">
                          <span className="block font-medium">{addon.name}</span>
                          <span className="mt-0.5 block text-sm text-muted-foreground">
                            {addon.detail}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold">
                          {formatRupiah(addon.price)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <Button className="h-12 px-6" onClick={() => setStep(2)}>
                  Lanjut ke Data Buku
                </Button>
              </div>
            </section>
          )}

          {/* Langkah 2: Data buku */}
          {step === 2 && (
            <section aria-label="Data buku" className="space-y-6">
              <div className="border border-border bg-background p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="book-title">Judul buku</Label>
                    <Input
                      id="book-title"
                      className="mt-1.5 h-11"
                      placeholder="Judul final buku Anda"
                    />
                  </div>
                  <div>
                    <Label htmlFor="book-penname">Nama tampil penulis</Label>
                    <Input
                      id="book-penname"
                      className="mt-1.5 h-11"
                      placeholder="Contoh: Nadia Pramesti"
                    />
                  </div>
                  <div>
                    <Label htmlFor="book-category">Kategori</Label>
                    <Select>
                      <SelectTrigger className="mt-1.5 h-11 w-full" id="book-category">
                        <SelectValue placeholder="Pilih kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        {["Fiksi", "Nonfiksi", "Puisi", "Pengembangan diri", "Anak & keluarga"].map(
                          (item) => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="book-synopsis">Sinopsis</Label>
                    <Textarea
                      id="book-synopsis"
                      className="mt-1.5 min-h-24"
                      placeholder="Ringkasan yang menarik pembaca (3–6 kalimat)"
                    />
                  </div>
                  <div>
                    <Label htmlFor="book-target">Target pembaca</Label>
                    <Input
                      id="book-target"
                      className="mt-1.5 h-11"
                      placeholder="Contoh: dewasa muda, pembaca fiksi kota"
                    />
                  </div>
                  <div>
                    <Label htmlFor="book-pages">Estimasi halaman</Label>
                    <Input
                      id="book-pages"
                      className="mt-1.5 h-11"
                      inputMode="numeric"
                      placeholder="Contoh: 200"
                    />
                  </div>
                  <div>
                    <Label htmlFor="book-words">Estimasi jumlah kata</Label>
                    <Input
                      id="book-words"
                      className="mt-1.5 h-11"
                      inputMode="numeric"
                      placeholder="Contoh: 65.000"
                    />
                  </div>
                </div>

                <Separator className="my-5" />

                <Label>File draft (DOCX/PDF, maks. 50 MB)</Label>
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const file = event.dataTransfer.files?.[0];
                    if (file) acceptDraft(file);
                  }}
                  className="mt-2 grid w-full place-items-center border-2 border-dashed border-border bg-surface px-4 py-8 text-center transition-colors hover:border-primary/50"
                >
                  <UploadCloud className="size-7 text-muted-foreground" aria-hidden="true" />
                  {draftFile ? (
                    <span className="mt-2 inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm">
                      <FileText className="size-4 text-primary" aria-hidden="true" /> {draftFile}
                    </span>
                  ) : (
                    <span className="mt-2 text-sm text-muted-foreground">
                      Tarik file ke sini atau klik untuk memilih — draft dapat diganti sebelum
                      verifikasi.
                    </span>
                  )}
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".docx,.pdf"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) acceptDraft(file);
                  }}
                  aria-label="Pilih file draft"
                />
                {draftError && (
                  <p className="mt-2 text-sm text-danger" role="alert">
                    {draftError}
                  </p>
                )}

                <div className="mt-4">
                  <Label htmlFor="book-notes">Catatan untuk admin (opsional)</Label>
                  <Textarea
                    id="book-notes"
                    className="mt-1.5 min-h-20"
                    placeholder="Kebutuhan khusus, referensi gaya, dsb."
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button variant="outline" className="h-11" onClick={() => setStep(1)}>
                  <ChevronLeft aria-hidden="true" /> Kembali
                </Button>
                <Button className="h-12 px-6" onClick={submitDraft}>
                  Lanjut ke Pembayaran
                </Button>
              </div>
            </section>
          )}

          {/* Langkah 3: Pembayaran */}
          {step === 3 && (
            <section aria-label="Pembayaran pengajuan" className="space-y-5">
              <div className="border border-border bg-background p-4 sm:p-5">
                <h2 className="font-semibold">Invoice INV-JASA-202611-023</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pembayaran <span className="font-semibold text-foreground">full di depan</span> —
                  produksi dimulai setelah transfer terverifikasi. Batas waktu 3 hari.
                </p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {bankAccounts.map((account) => (
                    <li key={account.number} className="border border-border bg-surface p-3.5">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">
                        {account.bank}
                      </p>
                      <p className="mt-1 text-lg font-semibold tabular-nums">{account.number}</p>
                      <p className="text-xs text-muted-foreground">a.n. {account.holder}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <UploadBukti
                amount={total}
                title="Upload bukti transfer pengajuan"
                reference="INV-JASA-202611-023"
              />
              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button variant="outline" className="h-11" onClick={() => setStep(2)}>
                  <ChevronLeft aria-hidden="true" /> Kembali
                </Button>
                <Button asChild className="h-11">
                  <Link to="/penulis/proyek/$id" params={{ id: "prj-2026-023" }}>
                    Lihat status pengajuan
                  </Link>
                </Button>
              </div>
            </section>
          )}
        </div>

        {/* Ringkasan harga live */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="border border-border bg-background p-5">
            <h2 className="font-semibold">Ringkasan harga</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Paket {packageName}</dt>
                <dd className="font-medium">{formatRupiah(chosenPackage?.price ?? 0)}</dd>
              </div>
              {publishingAddOns
                .filter((addon) => addOns.includes(addon.name))
                .map((addon) => (
                  <div key={addon.name} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{addon.name}</dt>
                    <dd className="font-medium">{formatRupiah(addon.price)}</dd>
                  </div>
                ))}
              <Separator />
              <div className="flex justify-between gap-3 text-base">
                <dt className="font-semibold">Total tagihan</dt>
                <dd className="font-semibold">{formatRupiah(total)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Submit = paket terkunci. Perubahan paket setelah submit menunggu persetujuan admin.
            </p>
          </div>
        </aside>
      </div>
    </AuthorShell>
  );
}
