import { requireLogin } from "@/lib/guard";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  Copy,
  FileText,
  Lock,
  Save,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AuthorShell } from "@/components/author-shell";
import { StatusBadge } from "@/components/status-badge";
import { UploadBukti } from "@/components/upload-bukti";
import { Badge } from "@/components/ui/badge";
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
import { projectStatusLabel } from "@/lib/author-data";
import { getPackageIncludedAddOns } from "@/lib/domain/state-machine";
import { BOOK_CATEGORIES, formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/penulis/pengajuan")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["paket"] === "string" ? { paket: search["paket"] } : {}),
    ...(typeof search["addons"] === "string" ? { addons: search["addons"] } : {}),
  }),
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

const DRAFT_STORAGE_KEY = "ruang-naskah:pengajuan-draft:v1";

type BookFormFields = {
  title: string;
  penName: string;
  category: string;
  synopsis: string;
  targetReader: string;
  estimatedPages: string;
  estimatedWords: string;
  notes: string;
};

type FormErrors = Partial<Record<keyof BookFormFields | "draftFile", string | undefined>>;

function NewSubmissionPage() {
  const { state, createProjectSubmission, submitProjectPaymentProof } = useAppStore();
  const { paket: paketParam, addons: addonsParam } = Route.useSearch();

  const packages = state.settings.packages;
  const availableAddOns = state.settings.addOns;
  const activeBankAccounts = state.settings.bankAccounts.filter((b) => b.active);

  const [step, setStep] = useState(1);
  const [packageName, setPackageName] = useState(
    paketParam && packages.some((p) => p.name === paketParam) ? paketParam : "Berkembang",
  );
  const [addOns, setAddOns] = useState<string[]>(() => {
    if (!addonsParam) return [];
    const included = new Set(getPackageIncludedAddOns(paketParam ?? "Berkembang", packages));
    return addonsParam
      .split(",")
      .map((s) => s.trim())
      .filter((name) => Boolean(name) && !included.has(name));
  });
  const [form, setForm] = useState<BookFormFields>({
    title: "",
    penName: state.user?.nama ?? "",
    category: "",
    synopsis: "",
    targetReader: "",
    estimatedPages: "",
    estimatedWords: "",
    notes: "",
  });
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [draftError, setDraftError] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);

  // Restore autosaved draft if user comes back without explicit query override
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          form?: BookFormFields;
          packageName?: string;
          addOns?: string[];
        };
        if (parsed.form) setForm((prev) => ({ ...prev, ...parsed.form }));
        if (!paketParam && parsed.packageName) setPackageName(parsed.packageName);
        if (!addonsParam && parsed.addOns) setAddOns(parsed.addOns);
      }
    } catch {
      // noop
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave setiap perubahan langkah/field sebelum proyek terkunci
  useEffect(() => {
    if (createdProjectId) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ form, packageName, addOns }));
      setSavedNotice(true);
    } catch {
      // noop
    }
  }, [form, packageName, addOns, createdProjectId]);

  const includedAddOns = getPackageIncludedAddOns(packageName, packages);

  const handleSelectPackage = (name: string) => {
    setPackageName(name);
    const newlyIncluded = new Set(getPackageIncludedAddOns(name, packages));
    setAddOns((curr) => curr.filter((a) => !newlyIncluded.has(a)));
  };

  const acceptDraft = (file: File) => {
    setDraftError("");
    setErrors((prev) => ({ ...prev, draftFile: undefined }));
    if (!/\.(docx|pdf)$/i.test(file.name)) {
      setDraftError("Format harus DOCX atau PDF.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setDraftError("Ukuran file melebihi 50 MB. Kompres atau pisahkan volume terlebih dahulu.");
      return;
    }
    setDraftFile(file);
  };

  const draftSizeLabel = (file: File) =>
    file.size >= 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;

  const chosenPackage = packages.find((plan) => plan.name === packageName);
  const billableAddOns = addOns.filter((name) => !includedAddOns.includes(name));
  const addOnTotal = availableAddOns
    .filter((addon) => billableAddOns.includes(addon.name))
    .reduce((sum, addon) => sum + addon.price, 0);
  const total = (chosenPackage?.price ?? 0) + addOnTotal;

  const createdProject = createdProjectId
    ? state.projects.find((p) => p.id === createdProjectId)
    : undefined;

  const validateStep2 = () => {
    const next: FormErrors = {};
    if (form.title.trim().length < 3) next.title = "Judul buku wajib diisi (min. 3 karakter).";
    if (form.penName.trim().length < 2) next.penName = "Nama tampil penulis wajib diisi.";
    if (!form.category) next.category = "Pilih kategori buku.";
    if (form.synopsis.trim().length < 15) next.synopsis = "Tulis sinopsis minimal 15 karakter.";
    if (!draftFile) next.draftFile = "Unggah file draft naskah (DOCX/PDF) terlebih dahulu.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitDraft = async () => {
    if (!validateStep2() || !draftFile) {
      toast.error("Lengkapi data buku & file draft", {
        description: "Periksa kolom yang ditandai merah sebelum membuat invoice.",
      });
      return;
    }
    const result = await createProjectSubmission({
      packageName,
      addOns: billableAddOns,
      title: form.title,
      penName: form.penName,
      category: form.category,
      synopsis: form.synopsis,
      targetReader: form.targetReader,
      estimatedPages: Number(form.estimatedPages.replace(/[^\d]/g, "")) || undefined,
      estimatedWords: Number(form.estimatedWords.replace(/[^\d]/g, "")) || undefined,
      draftFile,
      notes: form.notes,
    });
    if (!result.ok || !result.projectId) {
      toast.error("Pengajuan gagal dibuat", { description: result.message });
      return;
    }
    setCreatedProjectId(result.projectId);
    setStep(3);
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // noop
    }
    const invoice = state.projects.find((p) => p.id === result.projectId)?.invoice;
    toast.success("Pengajuan dibuat", {
      description: invoice
        ? `Invoice ${invoice.code} terbit — transfer dalam ${state.settings.invoiceExpiryDays} hari agar produksi bisa dimulai.`
        : "Lanjut ke langkah pembayaran untuk menyelesaikan transfer.",
    });
  };

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ""));
      setCopied(value);
      toast.success(`${label} tersalin`);
    } catch {
      toast.error("Gagal menyalin");
    }
  };

  const steps = ["Paket & add-on", "Data buku", "Pembayaran"];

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
          {createdProject ? (
            <>
              <Lock className="size-3.5" aria-hidden="true" /> Paket terkunci (
              {createdProject.invoice.code})
            </>
          ) : (
            <>
              <Save className="size-3.5" aria-hidden="true" />{" "}
              {savedNotice ? "Draft tersimpan otomatis" : "Autosave aktif"}
            </>
          )}
        </li>
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {/* Langkah 1: Paket & add-on */}
          {step === 1 && !createdProject && (
            <section aria-label="Pilih paket" className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                {packages.map((plan) => {
                  const selected = packageName === plan.name;
                  return (
                    <button
                      key={plan.name}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectPackage(plan.name)}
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
              </p>

              <div className="border border-border bg-background">
                <h2 className="border-b border-border px-4 py-3 font-semibold sm:px-5">
                  Add-on opsional
                </h2>
                <div className="divide-y divide-border">
                  {availableAddOns.map((addon) => {
                    const included = includedAddOns.includes(addon.name);
                    const checked = included || addOns.includes(addon.name);
                    return (
                      <label
                        key={addon.id}
                        htmlFor={`pengajuan-${addon.id}`}
                        className={`flex min-h-16 items-center gap-4 px-4 py-3 sm:px-5 ${included ? "opacity-75" : "cursor-pointer"}`}
                      >
                        <Checkbox
                          id={`pengajuan-${addon.id}`}
                          checked={checked}
                          disabled={included}
                          onCheckedChange={() => {
                            if (included) return;
                            setAddOns((current) =>
                              current.includes(addon.name)
                                ? current.filter((item) => item !== addon.name)
                                : [...current, addon.name],
                            );
                          }}
                        />
                        <span className="flex-1">
                          <span className="block font-medium">{addon.name}</span>
                          <span className="mt-0.5 block text-sm text-muted-foreground">
                            {addon.detail}
                          </span>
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
              </div>

              <div className="flex justify-end">
                <Button className="h-12 px-6" onClick={() => setStep(2)}>
                  Lanjut ke Data Buku
                </Button>
              </div>
            </section>
          )}

          {/* Langkah 2: Data buku (Controlled + Validasi Penuh) */}
          {step === 2 && !createdProject && (
            <section aria-label="Data buku" className="space-y-6">
              <div className="border border-border bg-background p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="book-title">Judul buku *</Label>
                    <Input
                      id="book-title"
                      value={form.title}
                      onChange={(e) => {
                        setForm({ ...form, title: e.target.value });
                        setErrors((prev) => ({ ...prev, title: undefined }));
                      }}
                      className={cn("mt-1.5 h-11", errors.title && "border-danger")}
                      placeholder="Judul final buku Anda"
                    />
                    {errors.title && (
                      <p className="mt-1 text-sm text-danger" role="alert">
                        {errors.title}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="book-penname">Nama tampil penulis *</Label>
                    <Input
                      id="book-penname"
                      value={form.penName}
                      onChange={(e) => {
                        setForm({ ...form, penName: e.target.value });
                        setErrors((prev) => ({ ...prev, penName: undefined }));
                      }}
                      className={cn("mt-1.5 h-11", errors.penName && "border-danger")}
                      placeholder="Contoh: Nadia Pramesti"
                    />
                    {errors.penName && (
                      <p className="mt-1 text-sm text-danger" role="alert">
                        {errors.penName}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="book-category">Kategori *</Label>
                    <Select
                      value={form.category}
                      onValueChange={(value) => {
                        setForm({ ...form, category: value });
                        setErrors((prev) => ({ ...prev, category: undefined }));
                      }}
                    >
                      <SelectTrigger
                        className={cn("mt-1.5 h-11 w-full", errors.category && "border-danger")}
                        id="book-category"
                      >
                        <SelectValue placeholder="Pilih kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        {BOOK_CATEGORIES.map((item) => (
                          <SelectItem key={item} value={item}>
                            {item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.category && (
                      <p className="mt-1 text-sm text-danger" role="alert">
                        {errors.category}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="book-synopsis">Sinopsis *</Label>
                    <Textarea
                      id="book-synopsis"
                      value={form.synopsis}
                      onChange={(e) => {
                        setForm({ ...form, synopsis: e.target.value });
                        setErrors((prev) => ({ ...prev, synopsis: undefined }));
                      }}
                      className={cn("mt-1.5 min-h-24", errors.synopsis && "border-danger")}
                      placeholder="Ringkasan yang menarik pembaca (3–6 kalimat)"
                    />
                    {errors.synopsis && (
                      <p className="mt-1 text-sm text-danger" role="alert">
                        {errors.synopsis}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="book-target">Target pembaca</Label>
                    <Input
                      id="book-target"
                      value={form.targetReader}
                      onChange={(e) => setForm({ ...form, targetReader: e.target.value })}
                      className="mt-1.5 h-11"
                      placeholder="Contoh: dewasa muda, pembaca fiksi kota"
                    />
                  </div>
                  <div>
                    <Label htmlFor="book-pages">Estimasi halaman</Label>
                    <Input
                      id="book-pages"
                      value={form.estimatedPages}
                      onChange={(e) => setForm({ ...form, estimatedPages: e.target.value })}
                      className="mt-1.5 h-11"
                      inputMode="numeric"
                      placeholder="Contoh: 200"
                    />
                  </div>
                  <div>
                    <Label htmlFor="book-words">Estimasi jumlah kata</Label>
                    <Input
                      id="book-words"
                      value={form.estimatedWords}
                      onChange={(e) => setForm({ ...form, estimatedWords: e.target.value })}
                      className="mt-1.5 h-11"
                      inputMode="numeric"
                      placeholder="Contoh: 65000"
                    />
                  </div>
                </div>

                <Separator className="my-5" />

                <Label>File draft (DOCX/PDF, maks. 50 MB) *</Label>
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const file = event.dataTransfer.files?.[0];
                    if (file) acceptDraft(file);
                  }}
                  className={cn(
                    "mt-2 grid w-full place-items-center border-2 border-dashed bg-surface px-4 py-8 text-center transition-colors hover:border-primary/50",
                    draftError || errors.draftFile ? "border-danger bg-danger/5" : "border-border",
                  )}
                >
                  <UploadCloud className="size-7 text-muted-foreground" aria-hidden="true" />
                  {draftFile ? (
                    <span className="mt-2 inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm">
                      <FileText className="size-4 text-primary" aria-hidden="true" />{" "}
                      {draftFile.name} · {draftSizeLabel(draftFile)}
                    </span>
                  ) : (
                    <span className="mt-2 text-sm text-muted-foreground">
                      Tarik file ke sini atau klik untuk memilih — draft dapat diganti sebelum
                      verifikasi pembayaran.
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
                {(draftError || errors.draftFile) && (
                  <p className="mt-2 text-sm text-danger" role="alert">
                    {draftError || errors.draftFile}
                  </p>
                )}

                <div className="mt-4">
                  <Label htmlFor="book-notes">Catatan untuk admin (opsional)</Label>
                  <Textarea
                    id="book-notes"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="mt-1.5 min-h-20"
                    placeholder="Kebutuhan khusus, referensi gaya, dsb."
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button variant="outline" className="h-11" onClick={() => setStep(1)}>
                  <ChevronLeft aria-hidden="true" /> Kembali
                </Button>
                <Button className="h-12 px-6" onClick={() => void submitDraft()}>
                  Buat Pengajuan &amp; Terbitkan Invoice
                </Button>
              </div>
            </section>
          )}

          {/* Langkah 3: Pembayaran (Paket sudah terkunci — tidak bisa kembali ubah paket) */}
          {step === 3 && createdProject && (
            <section aria-label="Pembayaran pengajuan" className="space-y-5">
              <div className="border border-border bg-background p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-semibold">
                    Invoice {createdProject.invoice.code} ({createdProject.code})
                  </h2>
                  <StatusBadge
                    status={projectStatusLabel[createdProject.status]}
                    className="ml-auto"
                  />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Paket telah terkunci. Pembayaran{" "}
                  <span className="font-semibold text-foreground">full di depan</span> (
                  {formatRupiah(createdProject.invoice.amount)}) — batas waktu{" "}
                  <span className="font-semibold text-foreground">
                    {createdProject.invoice.dueAt}
                  </span>
                  .
                </p>
                {createdProject.status === "draft" && (
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {activeBankAccounts.map((account) => (
                      <li
                        key={account.id}
                        className="flex items-center justify-between gap-2 border border-border bg-surface p-3.5"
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
                          className="h-9 shrink-0"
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
                )}
              </div>

              {createdProject.status === "draft" ? (
                <UploadBukti
                  amount={createdProject.invoice.amount}
                  title="Upload bukti transfer pengajuan"
                  reference={createdProject.invoice.code}
                  onSubmitProof={(payload, file) =>
                    submitProjectPaymentProof(createdProject.id, payload, file)
                  }
                />
              ) : (
                <div className="border border-success/40 bg-success/10 p-5">
                  <h3 className="font-semibold text-success">
                    Bukti transfer masuk antrean verifikasi admin
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Admin memverifikasi maksimal 24 jam. Setelah lunas, naskah masuk tahap kurasi.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button asChild variant="outline" className="h-11">
                  <Link to="/admin/verifikasi">Buka antrean verifikasi (simulasi Admin)</Link>
                </Button>
                <Button asChild className="h-11">
                  <Link to="/penulis/proyek/$id" params={{ id: createdProject.id }}>
                    Lihat detail proyek {createdProject.code}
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
              {availableAddOns
                .filter((addon) => billableAddOns.includes(addon.name))
                .map((addon) => (
                  <div key={addon.id} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{addon.name}</dt>
                    <dd className="font-medium">{formatRupiah(addon.price)}</dd>
                  </div>
                ))}
              <Separator />
              <div className="flex justify-between gap-3 text-base">
                <dt className="font-semibold">Total tagihan</dt>
                <dd className="font-semibold">
                  {formatRupiah(createdProject ? createdProject.invoice.amount : total)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Submit = paket terkunci dan invoice terbit. File draft tetap bisa diganti sebelum
              pembayaran diverifikasi.
            </p>
          </div>
        </aside>
      </div>
    </AuthorShell>
  );
}
