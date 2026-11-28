import { requireAdminUser } from "@/lib/guard";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  BookUp,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  Save,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getMasterVersi } from "@/functions/api/store-admin";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  buildPublicBookUrl,
  canActivateFormat,
  checkPerpusnasReadiness,
  getLowestActivePrice,
  slugify,
} from "@/lib/domain/state-machine";
import {
  BOOK_CATEGORIES,
  formatRupiah,
  type Book,
  type BookFormat,
  type BookFormatName,
  type BookStatus,
} from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/admin/toko/buku/$bukuId")({
  beforeLoad: ({ location }) => requireAdminUser(location.pathname),
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["proyekId"] === "string" ? { proyekId: search["proyekId"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Form Buku — Panel Admin" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Form Buku — Panel Admin" },
      { property: "og:description", content: "Metadata buku dan kelola format & harga." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookFormPage,
});

function buildInitialFormats(
  existing: Book | undefined,
  proyekIsbnCetak?: string,
  proyekIsbnDigital?: string,
  printReadyFile?: string,
): BookFormat[] {
  const byName = new Map(existing?.formats.map((f) => [f.name, f]) ?? []);
  return (["Cetak", "PDF", "EPUB"] as const).map((name) => {
    const found = byName.get(name);
    const fallbackIsbn = name === "Cetak" ? (proyekIsbnCetak ?? "") : (proyekIsbnDigital ?? "");
    const fallbackFile = name === "Cetak" ? (printReadyFile ?? "") : "";
    if (found) {
      return {
        ...found,
        isbn: found.isbn?.trim() ? found.isbn : fallbackIsbn,
        masterFile: found.masterFile?.trim() ? found.masterFile : fallbackFile,
        ...(name === "Cetak" && !found.weightGram ? { weightGram: 320 } : {}),
      };
    }
    return {
      name,
      price: name === "Cetak" ? 85000 : name === "PDF" ? 48000 : 45000,
      ...(name === "Cetak" ? { weightGram: 320 } : {}),
      isbn: fallbackIsbn,
      masterFile: fallbackFile,
      active: false,
    };
  });
}

// Preset ukuran cetak umum penerbit Indonesia (cm) — bisa tetap ditulis manual.
// Sumber: only-print.com/ukuran-buku, penerbit.bukuloka.com, ISO/JIS.
const UKURAN_CETAK_PRESET: { label: string; value: string }[] = [
  { label: "Saku (A6) — 10,5 × 14,8 cm", value: "10,5 × 14,8 cm" },
  { label: "B6 (JIS) — 12,8 × 18,2 cm", value: "12,8 × 18,2 cm" },
  { label: "Novel (Duodesimo) — 13 × 19 cm", value: "13 × 19 cm" },
  { label: "Demy — 14 × 21 cm", value: "14 × 21 cm" },
  { label: "A5 — 14,8 × 21 cm", value: "14,8 × 21 cm" },
  { label: "Medium — 15 × 23 cm", value: "15 × 23 cm" },
  { label: "UNESCO — 15,5 × 23 cm", value: "15,5 × 23 cm" },
  { label: "B5 (ISO) — 17,6 × 25 cm", value: "17,6 × 25 cm" },
  { label: "B5 (JIS) — 18,2 × 25,7 cm", value: "18,2 × 25,7 cm" },
  { label: "Kuarto — 21 × 27 cm", value: "21 × 27 cm" },
  { label: "A4 — 21 × 29,7 cm", value: "21 × 29,7 cm" },
];

function BookFormPage() {
  const { bukuId } = Route.useParams();
  const { proyekId } = Route.useSearch();
  const navigate = useNavigate();
  const {
    state,
    saveBook,
    publishProjectToStore,
    uploadBookMaster,
    uploadBookCovers,
    saveCoverGallery,
  } = useAppStore();
  void 0;

  const explicitProject = proyekId
    ? state.projects.find((p) => p.id.toLowerCase() === proyekId.toLowerCase())
    : undefined;
  const existingBook =
    bukuId !== "baru"
      ? state.books.find((entry) => entry.slug === bukuId)
      : explicitProject
        ? state.books.find(
            (entry) =>
              entry.proyekId === explicitProject.id ||
              (explicitProject.slug && entry.slug === explicitProject.slug),
          )
        : undefined;
  const sourceProject =
    explicitProject ??
    (existingBook?.proyekId
      ? state.projects.find((p) => p.id === existingBook.proyekId)
      : undefined);
  const isNew = !existingBook;
  const isReadyToPublishProject = sourceProject?.status === "siap_terbit";
  const slugLocked =
    existingBook?.status === "pra_terbit" ||
    existingBook?.status === "terbit" ||
    Boolean(sourceProject?.slug);

  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [publisher, setPublisher] = useState(state.settings.brandName);
  const [category, setCategory] = useState("Fiksi");
  const [synopsis, setSynopsis] = useState("");
  const [description, setDescription] = useState("");
  const [pages, setPages] = useState("");
  const [dimensions, setDimensions] = useState("13 × 19 cm");
  const [status, setStatus] = useState<BookStatus>("draft");
  const [plannedFormats, setPlannedFormats] = useState<BookFormatName[]>(["Cetak", "PDF", "EPUB"]);
  const [coverUrl, setCoverUrl] = useState("/covers/kota-hujan.png");
  const [coverGallery, setCoverGallery] = useState<string[]>([]);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [royaltyCetak, setRoyaltyCetak] = useState(String(state.settings.defaultRoyaltyCetak));
  const [royaltyDigital, setRoyaltyDigital] = useState(
    String(state.settings.defaultRoyaltyDigital),
  );
  const [formats, setFormats] = useState<BookFormat[]>(() =>
    buildInitialFormats(
      existingBook,
      sourceProject?.isbnCetak,
      sourceProject?.isbnDigital,
      sourceProject?.printReadyFile,
    ),
  );

  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState("");
  const [uploadingMaster, setUploadingMaster] = useState<string | null>(null);
  const [masterVersi, setMasterVersi] = useState<
    { slug: string; format: string; versiNo: number; fileName: string; uploadedAt: string }[]
  >([]);
  const coverInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!existingBook) return;
    const gallery = existingBook.coverGallery ?? [];
    setCoverGallery(gallery);
    if (existingBook.cover) setCoverUrl(existingBook.cover);
  }, [existingBook]);

  useEffect(() => {
    if (bukuId === "baru") return;
    void getMasterVersi().then((rows) => setMasterVersi(rows));
  }, [bukuId]);

  useEffect(() => {
    if (existingBook) {
      setTitle(existingBook.title);
      setAuthor(existingBook.author);
      setPublisher(existingBook.publisher ?? state.settings.brandName);
      setCategory(existingBook.category);
      setSynopsis(existingBook.synopsis);
      setDescription(existingBook.description);
      setPages(existingBook.pages ? String(existingBook.pages) : "");
      setDimensions(existingBook.dimensions ?? "13 × 19 cm");
      setStatus(isReadyToPublishProject ? "terbit" : existingBook.status);
      setPlannedFormats(existingBook.plannedFormats ?? ["Cetak", "PDF", "EPUB"]);
      setCoverUrl(existingBook.cover);
      setRoyaltyCetak(String(existingBook.royaltyRate.cetak));
      setRoyaltyDigital(String(existingBook.royaltyRate.digital));
      setFormats(
        buildInitialFormats(
          existingBook,
          sourceProject?.isbnCetak,
          sourceProject?.isbnDigital,
          sourceProject?.printReadyFile,
        ),
      );
      return;
    }

    if (sourceProject) {
      setTitle(sourceProject.title);
      setAuthor(sourceProject.writer.penName || sourceProject.writer.name);
      setPublisher(state.settings.brandName);
      setCategory(sourceProject.category || "Fiksi");
      setSynopsis(sourceProject.synopsis);
      setDescription(sourceProject.synopsis);
      setPages(sourceProject.estimatedPages ? String(sourceProject.estimatedPages) : "200");
      setDimensions("13 × 19 cm");
      setStatus(sourceProject.status === "siap_terbit" ? "terbit" : "pra_terbit");
      setPlannedFormats(["Cetak", "PDF", "EPUB"]);
      setCoverUrl("/covers/fiksi-fajar.png");
      setRoyaltyCetak(
        String(sourceProject.royaltyRate?.cetak ?? state.settings.defaultRoyaltyCetak),
      );
      setRoyaltyDigital(
        String(sourceProject.royaltyRate?.digital ?? state.settings.defaultRoyaltyDigital),
      );
      setFormats(
        buildInitialFormats(
          undefined,
          sourceProject.isbnCetak,
          sourceProject.isbnDigital,
          sourceProject.printReadyFile,
        ),
      );
      return;
    }

    setTitle("");
    setAuthor("");
    setPublisher(state.settings.brandName);
    setCategory("Fiksi");
    setSynopsis("");
    setDescription("");
    setPages("");
    setDimensions("13 × 19 cm");
    setStatus("draft");
    setPlannedFormats(["Cetak", "PDF", "EPUB"]);
    setCoverUrl("/covers/kota-hujan.png");
    setRoyaltyCetak(String(state.settings.defaultRoyaltyCetak));
    setRoyaltyDigital(String(state.settings.defaultRoyaltyDigital));
    setFormats(buildInitialFormats(undefined));
  }, [
    bukuId,
    proyekId,
    existingBook,
    sourceProject,
    isReadyToPublishProject,
    state.settings.brandName,
    state.settings.defaultRoyaltyCetak,
    state.settings.defaultRoyaltyDigital,
  ]);

  const updateFormat = (name: BookFormat["name"], patch: Partial<BookFormat>) => {
    setFormats((curr) =>
      curr.map((f) => {
        if (f.name !== name) return f;
        const next = { ...f, ...patch };
        // Jika data yang diubah melanggar syarat aktif, otomatis matikan toggle
        if (next.active && !canActivateFormat(next).ok) {
          next.active = false;
        }
        return next;
      }),
    );
  };

  const toggleFormatActive = (name: BookFormat["name"], checked: boolean) => {
    const target = formats.find((f) => f.name === name);
    if (!target) return;
    if (checked) {
      const check = canActivateFormat(target);
      if (!check.ok) {
        toast.error("Tidak bisa mengaktifkan format", { description: check.reason });
        return;
      }
    }
    setFormats((curr) => curr.map((f) => (f.name === name ? { ...f, active: checked } : f)));
    toast.success(`Format ${name} ${checked ? "aktif" : "dinonaktifkan"}`);
  };

  const togglePlannedFormat = (name: BookFormatName, checked: boolean) => {
    setPlannedFormats((curr) => {
      if (checked) return curr.includes(name) ? curr : [...curr, name];
      return curr.filter((item) => item !== name);
    });
  };

  const pickFile = (target: string) => {
    setUploadTarget(target);
    fileInput.current?.click();
  };

  const computedSlug = existingBook?.slug ?? sourceProject?.slug ?? slugify(title || "buku-baru");

  const copyProductUrl = async () => {
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://ruangnaskah.id";
    const fullUrl = buildPublicBookUrl(computedSlug, origin);
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success("Link produk Perpusnas tersalin", { description: fullUrl });
    } catch {
      toast.info("Salin URL produk berikut", { description: fullUrl });
    }
  };

  const buildBookPayload = (): Book => {
    const cetakFmt = formats.find((f) => f.name === "Cetak");
    const digitalFmt =
      formats.find((f) => f.name === "PDF" && f.isbn) ?? formats.find((f) => f.name === "EPUB");
    const effectiveFormats =
      status === "pra_terbit" ? formats.map((f) => ({ ...f, active: false })) : formats;
    const draftBook: Book = {
      slug: computedSlug,
      ...(sourceProject
        ? { proyekId: sourceProject.id }
        : existingBook?.proyekId
          ? { proyekId: existingBook.proyekId }
          : {}),
      title: title.trim(),
      author: author.trim() || "Penulis Ruang Naskah",
      publisher: publisher.trim() || state.settings.brandName,
      category,
      price: 0,
      format: effectiveFormats.filter((f) => f.active).map((f) => f.name),
      plannedFormats: plannedFormats.length ? plannedFormats : ["Cetak", "PDF", "EPUB"],
      cover: coverUrl,
      ...(coverGallery.length > 0 ? { coverGallery } : {}),
      ...(existingBook?.highlight ? { highlight: existingBook.highlight } : {}),
      synopsis: synopsis.trim() || description.trim().slice(0, 160),
      description: description.trim() || synopsis.trim(),
      pages: Number(pages) || undefined,
      dimensions: dimensions.trim() || undefined,
      isbnCetak: cetakFmt?.isbn?.trim() || undefined,
      isbnDigital: digitalFmt?.isbn?.trim() || undefined,
      publishedAt:
        status === "terbit"
          ? (existingBook?.publishedAt ?? new Date().toISOString().slice(0, 10))
          : existingBook?.publishedAt,
      status,
      royaltyRate: {
        cetak:
          royaltyCetak.trim() === ""
            ? state.settings.defaultRoyaltyCetak
            : Math.min(100, Math.max(0, Math.round(Number(royaltyCetak)))),
        digital:
          royaltyDigital.trim() === ""
            ? state.settings.defaultRoyaltyDigital
            : Math.min(100, Math.max(0, Math.round(Number(royaltyDigital)))),
      },
      formats: effectiveFormats,
    };
    draftBook.price = getLowestActivePrice(draftBook);
    return draftBook;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      toast.error("Judul buku wajib diisi.");
      return;
    }

    const payload = buildBookPayload();

    try {
      if (isReadyToPublishProject && sourceProject) {
        const res = await publishProjectToStore(sourceProject.id, payload);
        if (!res.ok) {
          toast.error("Belum bisa menerbitkan", { description: res.message });
          return;
        }
        toast.success("Buku resmi terbit!", { description: res.message });
        navigate({ to: "/admin/toko" });
        return;
      }

      if (payload.status === "terbit" && payload.formats.every((f) => !f.active)) {
        toast.error("Status Terbit membutuhkan minimal 1 format aktif.");
        return;
      }

      const saved = await saveBook(payload, isNew);
      if (!saved.ok) {
        toast.error("Gagal menyimpan buku", { description: saved.message });
        return;
      }
    } catch (error) {
      toast.error("Gagal menyimpan buku", {
        description: error instanceof Error ? error.message : "Terjadi kesalahan pada server.",
      });
      return;
    }
    toast.success(
      payload.status === "pra_terbit"
        ? `Listing pra-terbit /buku/${payload.slug} tersimpan — siap untuk pengajuan Perpusnas RI`
        : isNew
          ? "Buku ditambahkan ke toko"
          : "Perubahan buku tersimpan",
    );
    navigate({ to: "/admin/toko" });
  };

  const previewPayload = buildBookPayload();
  const previewLowest = getLowestActivePrice(previewPayload);
  const perpusnasCheck = checkPerpusnasReadiness(previewPayload, state.settings.brandName);
  const existingStatusLabel =
    existingBook?.status === "terbit"
      ? "Terbit"
      : existingBook?.status === "pra_terbit"
        ? "Pra-Terbit (ISBN)"
        : existingBook?.status === "draft"
          ? "Draft"
          : "Arsip";

  return (
    <AdminShell
      title={
        isReadyToPublishProject && sourceProject
          ? `Siap Terbit: ${sourceProject.title}`
          : isNew
            ? "Tambah Buku"
            : `Kelola: ${existingBook?.title ?? "Buku"}`
      }
    >
      <Link
        to="/admin/toko"
        className="-mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Daftar buku toko
      </Link>

      {isReadyToPublishProject && sourceProject && (
        <div className="mt-4 border border-primary/40 bg-primary/5 p-4 text-sm">
          <p className="font-semibold text-primary">
            Prefill otomatis dari proyek {sourceProject.code} ({sourceProject.writer.name})
          </p>
          <p className="mt-1 text-muted-foreground">
            Periksa metadata, aktifkan minimal satu format (wajib ISBN + file master + berat untuk
            cetak), atur harga &amp; rate royalti, lalu klik tombol Terbitkan di bawah. URL produk{" "}
            <code className="text-xs font-semibold text-foreground">/buku/{computedSlug}</code>{" "}
            tetap dipertahankan agar tautan di Perpusnas RI tidak berubah.
          </p>
        </div>
      )}

      <form
        key={`${bukuId}-${proyekId ?? ""}`}
        onSubmit={handleSubmit}
        className="mt-4 grid gap-6 xl:grid-cols-[1fr_320px]"
      >
        <div className="min-w-0 space-y-6">
          <section aria-label="Metadata buku" className="border border-border bg-background p-5">
            <h2 className="font-semibold">Metadata</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="store-title">Judul *</Label>
                <Input
                  id="store-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 h-11"
                  placeholder="Judul buku"
                  required
                />
              </div>
              <div>
                <Label htmlFor="store-author">Penulis *</Label>
                <Input
                  id="store-author"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="mt-1.5 h-11"
                  placeholder="Nama tampil"
                  required
                />
              </div>
              <div>
                <Label htmlFor="store-publisher">Penerbit (tampil untuk Perpusnas RI)</Label>
                <Input
                  id="store-publisher"
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  className="mt-1.5 h-11"
                  placeholder="Ruang Naskah"
                />
              </div>
              <div>
                <Label htmlFor="store-category">Kategori</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="store-category" className="mt-1.5 h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BOOK_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="store-pages">Halaman</Label>
                  <Input
                    id="store-pages"
                    value={pages}
                    onChange={(e) => setPages(e.target.value.replace(/[^\d]/g, ""))}
                    inputMode="numeric"
                    className="mt-1.5 h-11"
                  />
                </div>
                <div>
                  <Label htmlFor="store-dimensions">Dimensi cetak</Label>
                  <Input
                    id="store-dimensions"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    className="mt-1.5 h-11"
                    placeholder="13 × 19 cm"
                  />
                  <Select
                    value={
                      UKURAN_CETAK_PRESET.some((p) => p.value === dimensions)
                        ? dimensions
                        : "__kustom"
                    }
                    onValueChange={(v) => {
                      if (v !== "__kustom") setDimensions(v);
                    }}
                  >
                    <SelectTrigger
                      className="mt-1.5 h-9 w-full bg-background text-xs"
                      aria-label="Pilih ukuran cetak preset"
                    >
                      <SelectValue placeholder="Preset ukuran" />
                    </SelectTrigger>
                    <SelectContent>
                      {UKURAN_CETAK_PRESET.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.label}
                        </SelectItem>
                      ))}
                      <SelectItem value="__kustom">Kustom…</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="store-synopsis">Sinopsis singkat</Label>
                <Textarea
                  id="store-synopsis"
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  rows={2}
                  className="mt-1.5"
                  placeholder="Tampil di ringkasan produk, halaman pra-terbit Perpusnas, & meta SEO"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="store-description">Deskripsi lengkap</Label>
                <Textarea
                  id="store-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="mt-1.5"
                  placeholder="Deskripsi lengkap untuk halaman produk"
                />
              </div>
              {status === "pra_terbit" && (
                <div className="sm:col-span-2 rounded-md border border-border bg-surface p-4">
                  <Label className="text-sm font-semibold">
                    Rencana format terbit (tampil di halaman pra-terbit Perpusnas RI)
                  </Label>
                  <div className="mt-2.5 flex flex-wrap gap-5">
                    {(["Cetak", "PDF", "EPUB"] as const).map((fmtName) => (
                      <label key={fmtName} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={plannedFormats.includes(fmtName)}
                          onCheckedChange={(checked) =>
                            togglePlannedFormat(fmtName, checked === true)
                          }
                        />
                        {fmtName}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section aria-label="Kelola format" className="border border-border bg-background">
            <h2 className="border-b border-border px-5 py-3.5 font-semibold">
              Kelola format{" "}
              <span className="text-sm font-normal text-muted-foreground">
                — harga, diskon, berat, ISBN, file master, status aktif
              </span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface text-left">
                    <th className="px-4 py-3 font-medium text-muted-foreground">Format</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">
                      {status === "pra_terbit" ? "Est. harga (ops.)" : "Harga"}
                    </th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Diskon (ops.)</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Berat (g)</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">ISBN format</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">File master</th>
                    <th className="px-4 py-3 font-medium text-muted-foreground">Aktif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {formats.map((format) => (
                    <tr key={format.name} className="align-middle">
                      <td className="px-4 py-3 font-semibold">{format.name}</td>
                      <td className="px-4 py-3">
                        <Input
                          value={format.price || ""}
                          onChange={(e) =>
                            updateFormat(format.name, {
                              price: Number(e.target.value.replace(/[^\d]/g, "")),
                            })
                          }
                          inputMode="numeric"
                          placeholder={status === "pra_terbit" ? "Opsional" : "0"}
                          aria-label={`Harga format ${format.name}`}
                          className="h-9 w-28"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          value={format.discountPrice ?? ""}
                          onChange={(e) => {
                            const num = Number(e.target.value.replace(/[^\d]/g, ""));
                            updateFormat(format.name, { discountPrice: num || undefined });
                          }}
                          placeholder="—"
                          inputMode="numeric"
                          aria-label={`Harga diskon format ${format.name}`}
                          className="h-9 w-24"
                        />
                      </td>
                      <td className="px-4 py-3">
                        {format.name === "Cetak" ? (
                          <Input
                            value={format.weightGram ?? ""}
                            onChange={(e) =>
                              updateFormat("Cetak", {
                                weightGram: Number(e.target.value.replace(/[^\d]/g, "")),
                              })
                            }
                            inputMode="numeric"
                            aria-label="Berat format cetak"
                            className="h-9 w-20"
                          />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          value={format.isbn ?? ""}
                          onChange={(e) => updateFormat(format.name, { isbn: e.target.value })}
                          aria-label={`ISBN format ${format.name}`}
                          className="h-9 w-40"
                          placeholder="978-…"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9"
                            onClick={() => pickFile(format.name)}
                            disabled={isNew || uploadingMaster !== null}
                            title={
                              isNew
                                ? "Simpan buku terlebih dahulu sebelum upload file master"
                                : undefined
                            }
                          >
                            {uploadingMaster === format.name ? (
                              "Mengunggah…"
                            ) : (
                              <>
                                <UploadCloud aria-hidden="true" /> Upload
                              </>
                            )}
                          </Button>
                          {format.masterFile ? (
                            <span className="inline-flex max-w-36 items-center gap-1 truncate text-xs text-muted-foreground">
                              <FileText
                                className="size-3.5 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                              <span className="truncate">{format.masterFile}</span>
                              {(() => {
                                const currentSlug = existingBook?.slug ?? computedSlug;
                                const v = [...masterVersi]
                                  .filter((m) => m.slug === currentSlug && m.format === format.name)
                                  .sort((a, b) => b.versiNo - a.versiNo)[0];
                                return v ? (
                                  <span className="shrink-0 rounded bg-info-soft px-1 text-[10px] font-semibold text-info-foreground">
                                    v{v.versiNo}
                                  </span>
                                ) : null;
                              })()}
                            </span>
                          ) : (
                            <span className="text-xs text-danger">
                              {isNew
                                ? "Simpan buku dulu"
                                : status === "pra_terbit"
                                  ? "Saat terbit"
                                  : "Wajib"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Switch
                          checked={status === "pra_terbit" ? false : format.active}
                          disabled={status === "pra_terbit"}
                          aria-label={`Aktifkan format ${format.name}`}
                          onCheckedChange={(checked) => toggleFormatActive(format.name, checked)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
              {status === "pra_terbit" ? (
                <>
                  Mode <strong>Pra-Terbit (ISBN)</strong>: pembelian dikunci otomatis dan harga
                  bersifat opsional (jika kosong akan tampil &ldquo;Harga diumumkan saat
                  terbit&rdquo;).
                </>
              ) : (
                <>
                  Validasi ketat: format hanya bisa aktif jika <strong>Harga &gt; 0</strong>,{" "}
                  <strong>ISBN terisi</strong>, <strong>File master terunggah</strong>, dan (untuk
                  Cetak) <strong>Berat &gt; 0 gram</strong>.
                </>
              )}
            </p>
          </section>

          <div className="flex justify-end gap-3">
            <Button asChild type="button" variant="outline" className="h-11">
              <Link to="/admin/toko">Batal</Link>
            </Button>
            <Button type="submit" className="h-12 px-6">
              {isReadyToPublishProject ? (
                <>
                  <BookUp aria-hidden="true" /> Terbitkan Buku &amp; Buat Eksemplar Penulis
                </>
              ) : (
                <>
                  <Save aria-hidden="true" /> Simpan buku
                </>
              )}
            </Button>
          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <div className="border border-border bg-background p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              URL Produk &amp; Link Perpusnas
            </h2>
            <div className="mt-2.5 flex items-center gap-2 rounded bg-surface px-3 py-2 text-xs font-medium text-foreground">
              {slugLocked && (
                <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <span className="truncate">/buku/{computedSlug}</span>
            </div>
            {slugLocked && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Slug dikunci permanen agar tautan yang diajukan ke Perpusnas RI tidak patah.
              </p>
            )}
            {(status === "pra_terbit" || status === "terbit") && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 flex-1"
                  onClick={copyProductUrl}
                >
                  <Copy className="size-3.5" aria-hidden="true" /> Salin Link
                </Button>
                {existingBook && (
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <Link to="/buku/$slug" params={{ slug: existingBook.slug }}>
                      <ExternalLink className="size-3.5" aria-hidden="true" /> Buka
                    </Link>
                  </Button>
                )}
              </div>
            )}
            {status === "pra_terbit" && (
              <div className="mt-3 border-t border-border pt-3 text-xs">
                {perpusnasCheck.ok ? (
                  <p className="flex items-center gap-1.5 font-medium text-success">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> Metadata lengkap
                    untuk verifikasi Perpusnas RI.
                  </p>
                ) : (
                  <div className="space-y-1 text-warning">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> Lengkapi
                      untuk Perpusnas RI:
                    </p>
                    <ul className="list-disc pl-5 text-muted-foreground">
                      {perpusnasCheck.missing.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border border-border bg-background p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Sampul {coverGallery.length > 1 ? `(${coverGallery.length} gambar)` : ""}
            </h2>
            <img
              src={coverUrl}
              alt={`Sampul ${title || "buku"}`}
              className="mt-3 aspect-[2/3] w-full max-w-40 border border-border object-cover"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              Sampul utama — tampil di katalog &amp; halaman produk.
            </p>

            {coverGallery.length > 1 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {coverGallery.map((url) => (
                  <div key={url} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        setCoverUrl(url);
                        void saveCoverGallery(computedSlug, coverGallery, url);
                      }}
                      className={cn(
                        "block aspect-[2/3] w-full overflow-hidden border",
                        url === coverUrl ? "border-primary ring-1 ring-primary" : "border-border",
                      )}
                      title="Jadikan sampul utama"
                    >
                      <img src={url} alt="Alternatif sampul" className="size-full object-cover" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = coverGallery.filter((g) => g !== url);
                        setCoverGallery(next);
                        void saveCoverGallery(computedSlug, next, next[0] ?? url).then(() => {
                          if (url === coverUrl) setCoverUrl(next[0] ?? "/covers/kota-hujan.png");
                        });
                      }}
                      className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border border-border bg-background text-[10px] text-danger"
                      title="Hapus sampul"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            {bukuId !== "baru" ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3 h-10 w-full"
                  onClick={() => coverInput.current?.click()}
                  disabled={uploadingCover}
                >
                  <UploadCloud aria-hidden="true" />{" "}
                  {uploadingCover
                    ? "Mengunggah…"
                    : coverGallery.length === 0
                      ? "Unggah sampul"
                      : "Tambah sampul"}
                </Button>
                <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                  Bisa pilih beberapa gambar sekaligus (JPG/PNG/WEBP, maks 5 MB per gambar). Klik
                  thumbnail untuk menjadikan sampul utama.
                </p>
              </>
            ) : (
              <p className="mt-3 text-[11px] leading-4 text-muted-foreground">
                Simpan buku terlebih dahulu untuk mengunggah sampul dari perangkat.
              </p>
            )}
          </div>

          <div className="border border-border bg-surface p-5 text-sm leading-6 text-muted-foreground">
            <h2 className="font-semibold text-foreground">Rate royalti &amp; status buku</h2>
            <div className="mt-3 grid gap-3">
              <div className="flex items-center justify-between gap-2">
                <span>Royalti cetak</span>
                <div className="flex items-center gap-1.5">
                  <Input
                    value={royaltyCetak}
                    onChange={(e) => setRoyaltyCetak(e.target.value.replace(/[^\d]/g, ""))}
                    aria-label="Rate royalti cetak persen"
                    className="h-9 w-20 bg-background"
                  />
                  <span>%</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Royalti digital</span>
                <div className="flex items-center gap-1.5">
                  <Input
                    value={royaltyDigital}
                    onChange={(e) => setRoyaltyDigital(e.target.value.replace(/[^\d]/g, ""))}
                    aria-label="Rate royalti digital persen"
                    className="h-9 w-20 bg-background"
                  />
                  <span>%</span>
                </div>
              </div>
              <div>
                <Label htmlFor="book-status-select">Status listing</Label>
                <Select
                  value={status}
                  onValueChange={(v) => setStatus(v as BookStatus)}
                  disabled={isReadyToPublishProject}
                >
                  <SelectTrigger
                    id="book-status-select"
                    className="mt-1.5 h-10 w-full bg-background"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft (Privat)</SelectItem>
                    <SelectItem value="pra_terbit">Pra-Terbit (Link ISBN Perpusnas)</SelectItem>
                    <SelectItem value="terbit">Terbit (Live Dijual)</SelectItem>
                    <SelectItem value="arsip">Arsip</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="mt-3">
              {status === "pra_terbit" ? "Estimasi harga termurah:" : "Harga termurah aktif:"}{" "}
              <span className="font-semibold text-foreground">
                {previewLowest > 0 ? formatRupiah(previewLowest) : "—"}
              </span>
            </p>
          </div>

          {existingBook && (
            <div className="border border-border bg-background p-5 text-sm">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Status saat ini
              </h2>
              <div className="mt-2 flex items-center gap-2">
                <StatusBadge status={existingStatusLabel} />{" "}
                {existingBook.publishedAt
                  ? `sejak ${new Date(existingBook.publishedAt).toLocaleDateString("id-ID")}`
                  : ""}
              </div>
            </div>
          )}
        </aside>
      </form>

      <input
        ref={coverInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length === 0) return;
          setUploadingCover(true);
          void uploadBookCovers(existingBook?.slug ?? bukuId, files)
            .then((result) => {
              if (!result.ok || !result.urls || result.urls.length === 0) {
                toast.error("Gagal mengunggah sampul", { description: result.message });
                return;
              }
              const gallery = [...coverGallery, ...result.urls];
              setCoverGallery(gallery);
              setCoverUrl(result.urls[0] ?? coverUrl);
              void saveCoverGallery(
                existingBook?.slug ?? bukuId,
                gallery,
                result.urls[0] ?? coverUrl,
              );
              toast.success(`${result.urls.length} sampul terunggah`, {
                description: "Sampul pertama dijadikan sampul utama.",
              });
            })
            .finally(() => {
              setUploadingCover(false);
              event.target.value = "";
            });
        }}
        aria-label="Pilih gambar sampul"
      />
      <input
        ref={fileInput}
        type="file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file || !uploadTarget) return;
          if (uploadTarget === "sampul") {
            event.target.value = "";
            return;
          }
          const fmtName = uploadTarget as BookFormat["name"];
          const slug = existingBook?.slug ?? computedSlug;
          setUploadingMaster(fmtName);
          void uploadBookMaster(slug, fmtName, file)
            .then((result) => {
              if (!result.ok || !result.key) {
                toast.error(`Gagal mengunggah file master ${fmtName}`, {
                  description: result.message,
                });
                return;
              }
              updateFormat(fmtName, { masterFile: result.key });
              void getMasterVersi().then((rows) => setMasterVersi(rows));
              toast.success(`File master ${fmtName} terunggah ke R2`, {
                description: file.name,
              });
            })
            .finally(() => {
              setUploadingMaster(null);
              event.target.value = "";
            });
        }}
        aria-label="Pilih file master format"
      />
    </AdminShell>
  );
}
