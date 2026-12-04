import { requireAdminUser } from "@/lib/guard";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Pencil,
  Plus,
  QrCode,
  Save,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin-shell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  formatRupiah,
  type BankAccount,
  type PublishingAddOn,
  type PublishingPackage,
} from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";
import { decodeQRISImage } from "@/lib/qris/image";
import { parseQRIS } from "@/lib/qris/parser";
import { validateQRIS } from "@/lib/qris/validator";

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

function serializeScalarSettings(s: ReturnType<typeof useAppStore>["state"]["settings"]) {
  return JSON.stringify({
    defaultRoyaltyCetak: s.defaultRoyaltyCetak,
    defaultRoyaltyDigital: s.defaultRoyaltyDigital,
    minPayout: s.minPayout,
    taxRate: s.taxRate,
    invoiceExpiryDays: s.invoiceExpiryDays,
    orderExpiryHours: s.orderExpiryHours,
    couriers: s.couriers,
    leadTimeCetak: s.leadTimeCetak,
    maxDownloadDigital: s.maxDownloadDigital,
    brandName: s.brandName,
    supportContact: s.supportContact,
    legalText: s.legalText,
    faqText: s.faqText,
  });
}

function SettingsPage() {
  const {
    state,
    updateSettings,
    savePackage,
    reorderPackages,
    deletePackage,
    saveAddOn,
    deleteAddOn,
    saveBankAccount,
    deleteBankAccount,
    saveQrisSetting,
    deleteQrisSetting,
  } = useAppStore();
  const s = state.settings;
  const packages = s.packages;
  const addOns = s.addOns;
  const bankAccounts = s.bankAccounts;
  const qris = s.qris;
  const hasActiveQris = Boolean(qris?.active && qris.imageUrl);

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
  const scalarSnapshotRef = useRef(serializeScalarSettings(s));

  // Modal & aksi CRUD paket penerbitan
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkgCode, setEditingPkgCode] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState("");
  const [pkgCode, setPkgCode] = useState("");
  const [pkgDescription, setPkgDescription] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgExemplar, setPkgExemplar] = useState("5");
  const [pkgRoyaltyCetak, setPkgRoyaltyCetak] = useState(String(s.defaultRoyaltyCetak));
  const [pkgRoyaltyDigital, setPkgRoyaltyDigital] = useState(String(s.defaultRoyaltyDigital));
  const [pkgFeaturesText, setPkgFeaturesText] = useState("");
  const [pkgIncludedAddOns, setPkgIncludedAddOns] = useState<string[]>([]);
  const [pkgPopular, setPkgPopular] = useState(false);
  const [pkgActive, setPkgActive] = useState(true);
  const [pkgSubmitting, setPkgSubmitting] = useState(false);
  const [pkgBusyCode, setPkgBusyCode] = useState<string | null>(null);
  const [deletePkgTarget, setDeletePkgTarget] = useState<PublishingPackage | null>(null);

  // Modal & aksi CRUD add-on
  const [addOnModalOpen, setAddOnModalOpen] = useState(false);
  const [editingAddOnId, setEditingAddOnId] = useState<string | null>(null);
  const [addOnName, setAddOnName] = useState("");
  const [addOnDetail, setAddOnDetail] = useState("");
  const [addOnPrice, setAddOnPrice] = useState("");
  const [addOnActive, setAddOnActive] = useState(true);
  const [addOnSubmitting, setAddOnSubmitting] = useState(false);
  const [addOnBusyId, setAddOnBusyId] = useState<string | null>(null);
  const [deleteAddOnTarget, setDeleteAddOnTarget] = useState<PublishingAddOn | null>(null);

  // Modal & aksi CRUD rekening bank
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bankName, setBankName] = useState("");
  const [bankNo, setBankNo] = useState("");
  const [bankHolder, setBankHolder] = useState("PT Ruang Naskah Cipta");
  const [bankActive, setBankActive] = useState(true);
  const [bankSubmitting, setBankSubmitting] = useState(false);
  const [bankBusyId, setBankBusyId] = useState<string | null>(null);
  const [deleteBankTarget, setDeleteBankTarget] = useState<BankAccount | null>(null);

  // Modal & aksi CRUD QRIS
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [qrisMerchant, setQrisMerchant] = useState(s.brandName || "Ruang Naskah");
  const [qrisNmid, setQrisNmid] = useState("");
  const [qrisActive, setQrisActive] = useState(true);
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [qrisPreviewUrl, setQrisPreviewUrl] = useState<string | null>(null);
  const [qrisFileError, setQrisFileError] = useState("");
  const [qrisPayload, setQrisPayload] = useState("");
  const [qrisDecoded, setQrisDecoded] = useState<{ name: string; city: string } | null>(null);
  const [qrisSubmitting, setQrisSubmitting] = useState(false);
  const [qrisBusy, setQrisBusy] = useState(false);
  const [deleteQrisConfirm, setDeleteQrisConfirm] = useState(false);
  const qrisFileInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!qrisFile) {
      setQrisPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(qrisFile);
    setQrisPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [qrisFile]);

  useEffect(() => {
    const nextSnapshot = serializeScalarSettings(s);
    if (nextSnapshot === scalarSnapshotRef.current) return;
    scalarSnapshotRef.current = nextSnapshot;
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

  const openCreatePackageModal = () => {
    setEditingPkgCode(null);
    setPkgName("");
    setPkgCode("");
    setPkgDescription("");
    setPkgPrice("");
    setPkgExemplar("5");
    setPkgRoyaltyCetak(String(s.defaultRoyaltyCetak));
    setPkgRoyaltyDigital(String(s.defaultRoyaltyDigital));
    setPkgFeaturesText("ISBN & e-ISBN\nTata letak interior\nTerbit di toko buku\n5 buku cetak");
    setPkgIncludedAddOns([]);
    setPkgPopular(false);
    setPkgActive(true);
    setPkgModalOpen(true);
  };

  const openEditPackageModal = (plan: PublishingPackage) => {
    setEditingPkgCode(plan.code);
    setPkgName(plan.name);
    setPkgCode(plan.code);
    setPkgDescription(plan.description);
    setPkgPrice(String(plan.price));
    setPkgExemplar(String(plan.exemplarCopies));
    setPkgRoyaltyCetak(String(plan.royaltyCetak ?? s.defaultRoyaltyCetak));
    setPkgRoyaltyDigital(String(plan.royaltyDigital ?? s.defaultRoyaltyDigital));
    setPkgFeaturesText(plan.features.join("\n"));
    setPkgIncludedAddOns(plan.includedAddOns);
    setPkgPopular(plan.popular === true);
    setPkgActive(plan.active !== false);
    setPkgModalOpen(true);
  };

  const openDuplicatePackageModal = (plan: PublishingPackage) => {
    setEditingPkgCode(null);
    setPkgName(`${plan.name} (Salinan)`);
    setPkgCode(`${plan.code}_COPY`);
    setPkgDescription(plan.description);
    setPkgPrice(String(plan.price));
    setPkgExemplar(String(plan.exemplarCopies));
    setPkgRoyaltyCetak(String(plan.royaltyCetak ?? s.defaultRoyaltyCetak));
    setPkgRoyaltyDigital(String(plan.royaltyDigital ?? s.defaultRoyaltyDigital));
    setPkgFeaturesText(plan.features.join("\n"));
    setPkgIncludedAddOns(plan.includedAddOns);
    setPkgPopular(false);
    setPkgActive(true);
    setPkgModalOpen(true);
  };

  const handleSavePackage = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = pkgName.trim();
    const trimmedDesc = pkgDescription.trim();
    const parsedPrice = pkgPrice.trim() === "" ? NaN : Number(pkgPrice);
    const parsedExemplar = pkgExemplar.trim() === "" ? NaN : Number(pkgExemplar);
    const features = pkgFeaturesText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (trimmedName.length < 2) {
      toast.error("Nama paket minimal 2 karakter.");
      return;
    }
    if (!trimmedDesc) {
      toast.error("Deskripsi singkat paket wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      toast.error("Harga paket tidak valid.");
      return;
    }
    if (!Number.isFinite(parsedExemplar) || parsedExemplar < 0) {
      toast.error("Jumlah eksemplar cetak tidak valid.");
      return;
    }
    if (features.length === 0) {
      toast.error("Tambahkan minimal 1 fitur paket (1 fitur per baris).");
      return;
    }
    if (!pkgActive && !packages.some((p) => p.code !== editingPkgCode && p.active !== false)) {
      toast.error("Minimal 1 paket penerbitan harus aktif.");
      return;
    }

    setPkgSubmitting(true);
    try {
      const res = await savePackage({
        ...(editingPkgCode ? { originalCode: editingPkgCode } : {}),
        ...(pkgCode.trim() ? { code: pkgCode.trim() } : {}),
        name: trimmedName,
        description: trimmedDesc,
        price: Math.round(parsedPrice),
        exemplarCopies: Math.round(parsedExemplar),
        features,
        includedAddOns: pkgIncludedAddOns,
        royaltyCetak: parsePct(pkgRoyaltyCetak, s.defaultRoyaltyCetak),
        royaltyDigital: parsePct(pkgRoyaltyDigital, s.defaultRoyaltyDigital),
        popular: pkgPopular,
        active: pkgActive,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setPkgModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan paket penerbitan.");
    } finally {
      setPkgSubmitting(false);
    }
  };

  const handleTogglePackage = async (plan: PublishingPackage, checked: boolean) => {
    if (!checked && !packages.some((p) => p.code !== plan.code && p.active !== false)) {
      toast.error("Minimal 1 paket penerbitan harus aktif.");
      return;
    }
    setPkgBusyCode(plan.code);
    try {
      const res = await savePackage({
        originalCode: plan.code,
        code: plan.code,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        exemplarCopies: plan.exemplarCopies,
        features: plan.features,
        includedAddOns: plan.includedAddOns,
        royaltyCetak: plan.royaltyCetak ?? s.defaultRoyaltyCetak,
        royaltyDigital: plan.royaltyDigital ?? s.defaultRoyaltyDigital,
        popular: plan.popular === true,
        active: checked,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(
        checked ? `Paket ${plan.name} diaktifkan.` : `Paket ${plan.name} dinonaktifkan.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui status paket.");
    } finally {
      setPkgBusyCode(null);
    }
  };

  const handleMovePackage = async (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= packages.length) return;
    const next = [...packages];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(targetIndex, 0, moved);
    setPkgBusyCode(moved.code);
    try {
      const res = await reorderPackages(next.map((p) => p.code));
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success("Urutan paket diperbarui.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah urutan paket.");
    } finally {
      setPkgBusyCode(null);
    }
  };

  const handleConfirmDeletePackage = async () => {
    if (!deletePkgTarget) return;
    const target = deletePkgTarget;
    setPkgBusyCode(target.code);
    try {
      const res = await deletePackage(target.code);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setDeletePkgTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus paket.");
    } finally {
      setPkgBusyCode(null);
    }
  };

  const openCreateAddOnModal = () => {
    setEditingAddOnId(null);
    setAddOnName("");
    setAddOnDetail("");
    setAddOnPrice("");
    setAddOnActive(true);
    setAddOnModalOpen(true);
  };

  const openEditAddOnModal = (addon: PublishingAddOn) => {
    setEditingAddOnId(addon.id);
    setAddOnName(addon.name);
    setAddOnDetail(addon.detail);
    setAddOnPrice(String(addon.price));
    setAddOnActive(addon.active !== false);
    setAddOnModalOpen(true);
  };

  const handleSaveAddOn = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = addOnName.trim();
    const parsedPrice = addOnPrice.trim() === "" ? NaN : Number(addOnPrice);
    if (trimmedName.length < 2) {
      toast.error("Nama add-on minimal 2 karakter.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      toast.error("Harga add-on tidak valid.");
      return;
    }
    setAddOnSubmitting(true);
    try {
      const res = await saveAddOn({
        ...(editingAddOnId ? { id: editingAddOnId } : {}),
        name: trimmedName,
        detail: addOnDetail.trim() || "Layanan tambahan penerbitan",
        price: Math.round(parsedPrice),
        active: addOnActive,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setAddOnModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan add-on.");
    } finally {
      setAddOnSubmitting(false);
    }
  };

  const handleToggleAddOn = async (addon: PublishingAddOn, checked: boolean) => {
    setAddOnBusyId(addon.id);
    try {
      const res = await saveAddOn({
        id: addon.id,
        name: addon.name,
        detail: addon.detail,
        price: addon.price,
        active: checked,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(
        checked ? `Add-on ${addon.name} diaktifkan.` : `Add-on ${addon.name} dinonaktifkan.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui status add-on.");
    } finally {
      setAddOnBusyId(null);
    }
  };

  const handleConfirmDeleteAddOn = async () => {
    if (!deleteAddOnTarget) return;
    const target = deleteAddOnTarget;
    setAddOnBusyId(target.id);
    try {
      const res = await deleteAddOn(target.id);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setDeleteAddOnTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus add-on.");
    } finally {
      setAddOnBusyId(null);
    }
  };

  const openCreateBankModal = () => {
    setEditingBankId(null);
    setBankName("");
    setBankNo("");
    setBankHolder("PT Ruang Naskah Cipta");
    setBankActive(true);
    setBankModalOpen(true);
  };

  const openEditBankModal = (acc: BankAccount) => {
    setEditingBankId(acc.id);
    setBankName(acc.bank);
    setBankNo(acc.number);
    setBankHolder(acc.holder);
    setBankActive(acc.active);
    setBankModalOpen(true);
  };

  const handleToggleBank = async (acc: BankAccount, checked: boolean) => {
    if (!checked && !bankAccounts.some((b) => b.id !== acc.id && b.active) && !hasActiveQris) {
      toast.error("Minimal 1 metode pembayaran harus aktif (rekening bank atau QRIS).");
      return;
    }
    setBankBusyId(acc.id);
    try {
      const res = await saveBankAccount({
        id: acc.id,
        bank: acc.bank,
        number: acc.number,
        holder: acc.holder,
        active: checked,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(
        checked ? `Rekening ${acc.bank} diaktifkan.` : `Rekening ${acc.bank} dinonaktifkan.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui status rekening.");
    } finally {
      setBankBusyId(null);
    }
  };

  const handleSaveBank = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedBank = bankName.trim();
    const trimmedNo = bankNo.trim();
    const trimmedHolder = bankHolder.trim();
    if (!trimmedBank || !trimmedNo || !trimmedHolder) {
      toast.error("Nama bank, nomor rekening, dan atas nama wajib diisi.");
      return;
    }
    if (
      !bankActive &&
      !bankAccounts.some((b) => b.id !== editingBankId && b.active) &&
      !hasActiveQris
    ) {
      toast.error("Minimal 1 metode pembayaran harus aktif (rekening bank atau QRIS).");
      return;
    }
    setBankSubmitting(true);
    try {
      const res = await saveBankAccount({
        ...(editingBankId ? { id: editingBankId } : {}),
        bank: trimmedBank,
        number: trimmedNo,
        holder: trimmedHolder,
        active: bankActive,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setBankModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan rekening bank.");
    } finally {
      setBankSubmitting(false);
    }
  };

  const handleConfirmDeleteBank = async () => {
    if (!deleteBankTarget) return;
    const target = deleteBankTarget;
    setBankBusyId(target.id);
    try {
      const res = await deleteBankAccount(target.id);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setDeleteBankTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus rekening bank.");
    } finally {
      setBankBusyId(null);
    }
  };

  const openQrisModal = () => {
    setQrisMerchant(qris?.merchantName || brandName.trim() || "Ruang Naskah");
    setQrisNmid(qris?.nmid ?? "");
    setQrisActive(qris ? qris.active : true);
    setQrisFile(null);
    setQrisPayload(qris?.payload ?? "");
    setQrisDecoded(
      qris?.merchantCity ? { name: qris.merchantName, city: qris.merchantCity } : null,
    );
    setQrisFileError("");
    setQrisModalOpen(true);
  };

  const handlePickQrisFile = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    if (!picked) return;
    setQrisFileError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(picked.type)) {
      setQrisFileError("Format gambar QRIS harus JPG, PNG, atau WEBP.");
      return;
    }
    if (picked.size > 5 * 1024 * 1024) {
      setQrisFileError("Ukuran gambar QRIS maksimal 5 MB.");
      return;
    }
    setQrisFile(picked);
    setQrisPayload("");
    setQrisDecoded(null);
    void decodeQRISImage(picked)
      .then((payload) => {
        const validation = validateQRIS(payload);
        if (!validation.valid) throw new Error(validation.errors[0]);
        const parsed = parseQRIS(payload);
        if (parsed.method !== "static") throw new Error("QRIS harus berupa QRIS statis.");
        if (parsed.currency !== "360") throw new Error("QRIS harus menggunakan Rupiah.");
        setQrisPayload(payload);
        setQrisDecoded({ name: parsed.merchantName, city: parsed.merchantCity });
      })
      .catch((error: unknown) => {
        setQrisPayload("");
        setQrisDecoded(null);
        setQrisFileError(error instanceof Error ? error.message : "QRIS tidak dapat dibaca.");
      });
  };

  const handleToggleQris = async (checked: boolean) => {
    if (!qris?.imageUrl) return;
    if (!checked && !bankAccounts.some((b) => b.active)) {
      toast.error(
        "Minimal 1 metode pembayaran harus aktif (aktifkan rekening bank terlebih dahulu).",
      );
      return;
    }
    setQrisBusy(true);
    try {
      const res = await saveQrisSetting({
        merchantName: qris.merchantName,
        ...(qris.nmid ? { nmid: qris.nmid } : {}),
        active: checked,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(checked ? "QRIS diaktifkan." : "QRIS dinonaktifkan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui status QRIS.");
    } finally {
      setQrisBusy(false);
    }
  };

  const handleSaveQris = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedMerchant = qrisMerchant.trim();
    if (trimmedMerchant.length < 2) {
      toast.error("Nama merchant QRIS minimal 2 karakter.");
      return;
    }
    if (!qris?.imageUrl && !qrisFile) {
      toast.error("Pilih file gambar QRIS terlebih dahulu (JPG, PNG, atau WEBP).");
      return;
    }
    if (!qrisActive && !bankAccounts.some((b) => b.active)) {
      toast.error(
        "Minimal 1 metode pembayaran harus aktif (aktifkan rekening bank terlebih dahulu).",
      );
      return;
    }
    setQrisSubmitting(true);
    try {
      const res = await saveQrisSetting({
        file: qrisFile,
        merchantName: trimmedMerchant,
        nmid: qrisNmid.trim(),
        active: qrisActive,
        payload: qrisPayload,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setQrisFile(null);
      setQrisModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan QRIS.");
    } finally {
      setQrisSubmitting(false);
    }
  };

  const handleConfirmDeleteQris = async () => {
    setQrisBusy(true);
    try {
      const res = await deleteQrisSetting();
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setDeleteQrisConfirm(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus QRIS.");
    } finally {
      setQrisBusy(false);
    }
  };

  const handleSaveAll = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const parsedMinPayout =
        minPayout.trim() === "" ? 100000 : Math.max(0, Math.round(Number(minPayout) || 0));
      const res = await updateSettings({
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
            Atur paket penerbitan, harga, fitur, royalti per paket, urutan tampil, serta layanan
            add-on untuk halaman Jasa Penerbitan dan Pengajuan.
          </p>

          <div className="mt-4 space-y-3">
            <h3 className="text-sm font-medium text-foreground">Paket penerbitan</h3>
            {packages.length === 0 ? (
              <div className="border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
                Belum ada paket penerbitan. Tambahkan minimal 1 paket aktif untuk pengajuan penulis.
              </div>
            ) : (
              packages.map((plan, index) => (
                <div
                  key={plan.code}
                  className="flex flex-wrap items-start justify-between gap-3 border border-border bg-surface p-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{plan.name}</p>
                      <span className="border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {plan.code}
                      </span>
                      <Badge
                        variant={plan.active !== false ? "secondary" : "outline"}
                        className="text-[11px] font-medium"
                      >
                        {plan.active !== false ? "Aktif" : "Nonaktif"}
                      </Badge>
                      {plan.popular && (
                        <Badge className="gap-1 text-[11px] font-medium">
                          <Star className="size-3" aria-hidden="true" /> Paling dipilih
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm font-semibold tabular-nums">
                      {formatRupiah(plan.price)}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        · {plan.exemplarCopies} eks · {plan.features.length} fitur · Royalti{" "}
                        {plan.royaltyCetak ?? s.defaultRoyaltyCetak}%/
                        {plan.royaltyDigital ?? s.defaultRoyaltyDigital}%
                      </span>
                    </p>
                    <p className="line-clamp-1 text-xs text-muted-foreground">{plan.description}</p>
                    {plan.includedAddOns.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Termasuk add-on: {plan.includedAddOns.join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label={`Naikkan urutan paket ${plan.name}`}
                      disabled={index === 0 || pkgBusyCode === plan.code}
                      onClick={() => void handleMovePackage(index, -1)}
                    >
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label={`Turunkan urutan paket ${plan.name}`}
                      disabled={index === packages.length - 1 || pkgBusyCode === plan.code}
                      onClick={() => void handleMovePackage(index, 1)}
                    >
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </Button>
                    <Switch
                      checked={plan.active !== false}
                      disabled={pkgBusyCode === plan.code}
                      aria-label={`Aktifkan paket ${plan.name}`}
                      onCheckedChange={(checked) => void handleTogglePackage(plan, checked)}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label={`Edit paket ${plan.name}`}
                      disabled={pkgBusyCode === plan.code}
                      onClick={() => openEditPackageModal(plan)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label={`Duplikat paket ${plan.name}`}
                      disabled={pkgBusyCode === plan.code}
                      onClick={() => openDuplicatePackageModal(plan)}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 shrink-0 text-muted-foreground hover:text-danger"
                      aria-label={`Hapus paket ${plan.name}`}
                      disabled={pkgBusyCode === plan.code}
                      onClick={() => setDeletePkgTarget(plan)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={openCreatePackageModal}
              >
                <Plus aria-hidden="true" /> Tambah paket
              </Button>
              <span className="text-xs text-muted-foreground">
                Perubahan paket &amp; add-on langsung tersimpan otomatis.
              </span>
            </div>
          </div>

          <Separator className="my-5" />

          <div className="space-y-3">
            <h3 className="text-sm font-medium text-foreground">Layanan add-on</h3>
            {addOns.length === 0 ? (
              <div className="border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
                Belum ada layanan add-on tambahan.
              </div>
            ) : (
              addOns.map((addon) => (
                <div
                  key={addon.id}
                  className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">{addon.name}</p>
                      <Badge
                        variant={addon.active !== false ? "secondary" : "outline"}
                        className="text-[11px] font-medium"
                      >
                        {addon.active !== false ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatRupiah(addon.price)} · {addon.detail}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Switch
                      checked={addon.active !== false}
                      disabled={addOnBusyId === addon.id}
                      aria-label={`Aktifkan add-on ${addon.name}`}
                      onCheckedChange={(checked) => void handleToggleAddOn(addon, checked)}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label={`Edit add-on ${addon.name}`}
                      disabled={addOnBusyId === addon.id}
                      onClick={() => openEditAddOnModal(addon)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-9 shrink-0 text-muted-foreground hover:text-danger"
                      aria-label={`Hapus add-on ${addon.name}`}
                      disabled={addOnBusyId === addon.id}
                      onClick={() => setDeleteAddOnTarget(addon)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))
            )}
            <Button type="button" variant="outline" className="h-10" onClick={openCreateAddOnModal}>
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
            Rekening bank &amp; QRIS yang aktif langsung ditampilkan di halaman Checkout, Pengajuan,
            dan dropdown UploadBukti.
          </p>

          <div className="mt-4 space-y-3">
            <h3 className="text-sm font-medium text-foreground">Nomor rekening bank</h3>
            {bankAccounts.length === 0 ? (
              <div className="border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
                Belum ada rekening bank terdaftar. Tambahkan minimal 1 rekening atau aktifkan QRIS.
              </div>
            ) : (
              bankAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-3 border border-border bg-surface p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">
                        {acc.bank} · {acc.number}
                      </p>
                      <Badge
                        variant={acc.active ? "secondary" : "outline"}
                        className="text-[11px] font-medium"
                      >
                        {acc.active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">a.n. {acc.holder}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Switch
                      checked={acc.active}
                      disabled={bankBusyId === acc.id}
                      aria-label={`Aktifkan rekening ${acc.bank}`}
                      onCheckedChange={(checked) => void handleToggleBank(acc, checked)}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label={`Edit rekening ${acc.bank}`}
                      disabled={bankBusyId === acc.id}
                      onClick={() => openEditBankModal(acc)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-9 shrink-0 text-muted-foreground hover:text-danger"
                      aria-label={`Hapus rekening ${acc.bank}`}
                      disabled={bankBusyId === acc.id}
                      onClick={() => setDeleteBankTarget(acc)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={openCreateBankModal}
              >
                <Plus aria-hidden="true" /> Tambah rekening
              </Button>
              <span className="text-xs text-muted-foreground">
                Perubahan rekening bank &amp; QRIS langsung tersimpan otomatis.
              </span>
            </div>
          </div>

          <Separator className="my-5" />

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-foreground">QRIS</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Upload gambar QRIS statis (JPG, PNG, atau WEBP, maks. 5 MB) agar pembeli dan penulis
                bisa bayar via scan QRIS.
              </p>
            </div>
            {qris?.imageUrl ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <img
                    src={qris.imageUrl}
                    alt={`QRIS ${qris.merchantName}`}
                    className="size-20 shrink-0 border border-border bg-white object-contain p-1"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium">{qris.merchantName}</p>
                      <Badge
                        variant={qris.active ? "secondary" : "outline"}
                        className="text-[11px] font-medium"
                      >
                        {qris.active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </div>
                    {qris.nmid && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
                        NMID: {qris.nmid}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Tampil otomatis di instruksi transfer &amp; pilihan tujuan UploadBukti.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Switch
                    checked={qris.active}
                    disabled={qrisBusy}
                    aria-label="Aktifkan pembayaran QRIS"
                    onCheckedChange={(checked) => void handleToggleQris(checked)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
                    aria-label="Edit atau ganti gambar QRIS"
                    disabled={qrisBusy}
                    onClick={openQrisModal}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-9 shrink-0 text-muted-foreground hover:text-danger"
                    aria-label="Hapus QRIS"
                    disabled={qrisBusy}
                    onClick={() => setDeleteQrisConfirm(true)}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-border bg-surface p-4">
                <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                  <QrCode className="size-5 shrink-0" aria-hidden="true" />
                  <span>Belum ada gambar QRIS diunggah.</span>
                </div>
                <Button type="button" variant="outline" className="h-10" onClick={openQrisModal}>
                  <UploadCloud aria-hidden="true" /> Upload QRIS
                </Button>
              </div>
            )}
          </div>

          <Separator className="my-5" />

          <div className="grid gap-4 sm:grid-cols-2">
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
                value=""
                readOnly
                aria-readonly="true"
                placeholder="Dikelola via konfigurasi server"
                className="mt-1.5 h-11 bg-muted text-muted-foreground"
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

      {/* Modal Tambah / Edit Paket Penerbitan */}
      <Dialog
        open={pkgModalOpen}
        onOpenChange={(open) => {
          if (!pkgSubmitting) setPkgModalOpen(open);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingPkgCode ? "Edit paket penerbitan" : "Tambah paket penerbitan"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePackage} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pkg-name">Nama paket *</Label>
                <Input
                  id="pkg-name"
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  placeholder="Contoh: Eksekutif"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="pkg-code">Kode paket (opsional / otomatis)</Label>
                <Input
                  id="pkg-code"
                  value={pkgCode}
                  onChange={(e) => setPkgCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: EXEC"
                  className="mt-1.5 h-11 uppercase"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="pkg-desc">Deskripsi singkat *</Label>
              <Textarea
                id="pkg-desc"
                rows={2}
                value={pkgDescription}
                onChange={(e) => setPkgDescription(e.target.value)}
                placeholder="Ringkasan target penulis & manfaat utama paket"
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label htmlFor="pkg-price">Harga paket (Rp) *</Label>
                <Input
                  id="pkg-price"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="pkg-exemplar">Eksemplar cetak *</Label>
                <Input
                  id="pkg-exemplar"
                  value={pkgExemplar}
                  onChange={(e) => setPkgExemplar(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="pkg-royalty-cetak">Royalti cetak (%)</Label>
                <Input
                  id="pkg-royalty-cetak"
                  value={pkgRoyaltyCetak}
                  onChange={(e) => setPkgRoyaltyCetak(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="pkg-royalty-digital">Royalti digital (%)</Label>
                <Input
                  id="pkg-royalty-digital"
                  value={pkgRoyaltyDigital}
                  onChange={(e) => setPkgRoyaltyDigital(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="pkg-features">Daftar fitur paket (1 baris = 1 fitur) *</Label>
                <span className="text-xs text-muted-foreground">
                  {
                    pkgFeaturesText
                      .split("\n")
                      .map((line) => line.trim())
                      .filter(Boolean).length
                  }{" "}
                  fitur
                </span>
              </div>
              <Textarea
                id="pkg-features"
                rows={4}
                value={pkgFeaturesText}
                onChange={(e) => setPkgFeaturesText(e.target.value)}
                placeholder={"ISBN & e-ISBN\nTata letak interior\nDesain sampul"}
                className="mt-1.5"
              />
            </div>

            {addOns.length > 0 && (
              <div>
                <Label>Add-on yang sudah termasuk gratis dalam paket</Label>
                <div className="mt-1.5 grid gap-2 border border-border bg-surface p-3 sm:grid-cols-2">
                  {addOns.map((addon) => {
                    const checked = pkgIncludedAddOns.includes(addon.name);
                    return (
                      <label
                        key={addon.id}
                        className="flex cursor-pointer items-center gap-2.5 text-sm"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(next) => {
                            setPkgIncludedAddOns((curr) =>
                              next
                                ? Array.from(new Set([...curr, addon.name]))
                                : curr.filter((item) => item !== addon.name),
                            );
                          }}
                        />
                        <span className="min-w-0 truncate">
                          {addon.name}
                          {addon.active === false && " (nonaktif)"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between border border-border bg-surface p-3">
                <Label htmlFor="pkg-popular" className="cursor-pointer">
                  Tandai sebagai &ldquo;Paling dipilih&rdquo;
                </Label>
                <Switch id="pkg-popular" checked={pkgPopular} onCheckedChange={setPkgPopular} />
              </div>
              <div className="flex items-center justify-between border border-border bg-surface p-3">
                <Label htmlFor="pkg-active" className="cursor-pointer">
                  Aktif untuk pengajuan baru
                </Label>
                <Switch id="pkg-active" checked={pkgActive} onCheckedChange={setPkgActive} />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pkgSubmitting}
                onClick={() => setPkgModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={
                  pkgSubmitting ||
                  pkgName.trim().length < 2 ||
                  !pkgDescription.trim() ||
                  pkgPrice.trim() === ""
                }
              >
                {pkgSubmitting
                  ? "Menyimpan..."
                  : editingPkgCode
                    ? "Simpan perubahan"
                    : "Tambahkan paket"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Paket */}
      <AlertDialog
        open={Boolean(deletePkgTarget)}
        onOpenChange={(open) => {
          if (!open && !pkgBusyCode) setDeletePkgTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus paket penerbitan?</AlertDialogTitle>
            <AlertDialogDescription>
              Paket{" "}
              <span className="font-medium text-foreground">
                {deletePkgTarget?.name} ({deletePkgTarget?.code})
              </span>{" "}
              akan dihapus permanen. Paket yang sudah dipilih pada proyek penulis tidak dapat
              dihapus permanen dan sebaiknya dinonaktifkan saja.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(pkgBusyCode)}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(pkgBusyCode)}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDeletePackage();
              }}
              className="bg-danger text-white hover:bg-danger/90"
            >
              {pkgBusyCode === deletePkgTarget?.code ? "Menghapus..." : "Hapus paket"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal Tambah / Edit Add-on */}
      <Dialog
        open={addOnModalOpen}
        onOpenChange={(open) => {
          if (!addOnSubmitting) setAddOnModalOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingAddOnId ? "Edit layanan add-on" : "Tambah layanan add-on"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveAddOn} className="space-y-4">
            <div>
              <Label htmlFor="addon-form-name">Nama add-on *</Label>
              <Input
                id="addon-form-name"
                value={addOnName}
                onChange={(e) => setAddOnName(e.target.value)}
                placeholder="Contoh: Proofread bahasa Inggris"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="addon-form-detail">Deskripsi singkat</Label>
              <Input
                id="addon-form-detail"
                value={addOnDetail}
                onChange={(e) => setAddOnDetail(e.target.value)}
                placeholder="Penjelasan layanan"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="addon-form-price">Harga (Rp) *</Label>
              <Input
                id="addon-form-price"
                value={addOnPrice}
                onChange={(e) => setAddOnPrice(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div className="flex items-center justify-between border border-border bg-surface p-3">
              <Label htmlFor="addon-form-active" className="cursor-pointer">
                Aktif untuk dipilih penulis
              </Label>
              <Switch
                id="addon-form-active"
                checked={addOnActive}
                onCheckedChange={setAddOnActive}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={addOnSubmitting}
                onClick={() => setAddOnModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={
                  addOnSubmitting || addOnName.trim().length < 2 || addOnPrice.trim() === ""
                }
              >
                {addOnSubmitting
                  ? "Menyimpan..."
                  : editingAddOnId
                    ? "Simpan perubahan"
                    : "Tambahkan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Add-on */}
      <AlertDialog
        open={Boolean(deleteAddOnTarget)}
        onOpenChange={(open) => {
          if (!open && !addOnBusyId) setDeleteAddOnTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus layanan add-on?</AlertDialogTitle>
            <AlertDialogDescription>
              Layanan <span className="font-medium text-foreground">{deleteAddOnTarget?.name}</span>{" "}
              akan dihapus permanen dan dilepas dari daftar add-on gratis pada paket terkait. Add-on
              yang sudah tercatat pada proyek penulis tidak dapat dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(addOnBusyId)}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(addOnBusyId)}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDeleteAddOn();
              }}
              className="bg-danger text-white hover:bg-danger/90"
            >
              {addOnBusyId === deleteAddOnTarget?.id ? "Menghapus..." : "Hapus add-on"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal Upload / Edit QRIS */}
      <Dialog
        open={qrisModalOpen}
        onOpenChange={(open) => {
          if (!qrisSubmitting) setQrisModalOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{qris?.imageUrl ? "Edit pengaturan QRIS" : "Upload QRIS"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveQris} className="space-y-4">
            <div>
              <Label>Gambar QRIS {qris?.imageUrl ? "(opsional jika tidak diganti)" : "*"}</Label>
              <div className="mt-1.5 flex items-center gap-4 border border-dashed border-border bg-surface p-3.5">
                {qrisPreviewUrl || qris?.imageUrl ? (
                  <img
                    src={qrisPreviewUrl ?? qris?.imageUrl}
                    alt="Pratinjau QRIS"
                    className="size-24 shrink-0 border border-border bg-white object-contain p-1"
                  />
                ) : (
                  <div className="grid size-24 shrink-0 place-items-center border border-border bg-background text-muted-foreground">
                    <QrCode className="size-8" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="truncate text-xs text-muted-foreground">
                    {qrisFile
                      ? `${qrisFile.name} (${Math.max(1, Math.round(qrisFile.size / 1024))} KB)`
                      : "Format JPG, PNG, atau WEBP (maks. 5 MB)."}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9"
                    onClick={() => qrisFileInputRef.current?.click()}
                  >
                    <UploadCloud className="size-4" aria-hidden="true" />{" "}
                    {qrisPreviewUrl || qris?.imageUrl ? "Ganti gambar" : "Pilih gambar"}
                  </Button>
                </div>
                <input
                  ref={qrisFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePickQrisFile}
                  aria-label="Pilih file gambar QRIS"
                />
              </div>
              {qrisFileError && (
                <p className="mt-1.5 text-xs text-danger" role="alert">
                  {qrisFileError}
                </p>
              )}
              {qrisDecoded && !qrisFileError && (
                <p className="mt-1.5 text-xs text-success">
                  QRIS terbaca: {qrisDecoded.name} · {qrisDecoded.city}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="qris-merchant">Nama merchant QRIS *</Label>
              <Input
                id="qris-merchant"
                value={qrisMerchant}
                onChange={(e) => setQrisMerchant(e.target.value)}
                placeholder="Contoh: Ruang Naskah"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="qris-nmid">NMID (opsional)</Label>
              <Input
                id="qris-nmid"
                value={qrisNmid}
                onChange={(e) => setQrisNmid(e.target.value)}
                placeholder="Contoh: ID1026000000123"
                className="mt-1.5 h-11"
              />
            </div>
            <div className="flex items-center justify-between border border-border bg-surface p-3">
              <Label htmlFor="qris-active" className="cursor-pointer">
                Aktif untuk pembayaran
              </Label>
              <Switch id="qris-active" checked={qrisActive} onCheckedChange={setQrisActive} />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={qrisSubmitting}
                onClick={() => setQrisModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={
                  qrisSubmitting ||
                  qrisMerchant.trim().length < 2 ||
                  (!qris?.imageUrl && !qrisFile) ||
                  Boolean(qrisFile && !qrisPayload)
                }
              >
                {qrisSubmitting
                  ? "Menyimpan..."
                  : qris?.imageUrl
                    ? "Simpan perubahan"
                    : "Upload QRIS"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus QRIS */}
      <AlertDialog
        open={deleteQrisConfirm}
        onOpenChange={(open) => {
          if (!qrisBusy) setDeleteQrisConfirm(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus QRIS platform?</AlertDialogTitle>
            <AlertDialogDescription>
              Gambar dan konfigurasi QRIS{" "}
              <span className="font-medium text-foreground">{qris?.merchantName}</span> akan dihapus
              dari pengaturan pembayaran. Pembeli dan penulis tidak akan lagi melihat QRIS sebagai
              metode tujuan transfer (riwayat transaksi lama tetap tersimpan).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={qrisBusy}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={qrisBusy}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDeleteQris();
              }}
              className="bg-danger text-white hover:bg-danger/90"
            >
              {qrisBusy ? "Menghapus..." : "Hapus QRIS"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal Tambah / Edit Rekening Bank */}
      <Dialog
        open={bankModalOpen}
        onOpenChange={(open) => {
          if (!bankSubmitting) setBankModalOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingBankId ? "Edit rekening bank platform" : "Tambah rekening bank platform"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveBank} className="space-y-4">
            <div>
              <Label htmlFor="bank-form-name">Nama bank *</Label>
              <Input
                id="bank-form-name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Contoh: Mandiri, BCA, BSI"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="bank-form-no">Nomor rekening *</Label>
              <Input
                id="bank-form-no"
                value={bankNo}
                onChange={(e) => setBankNo(e.target.value)}
                placeholder="132 0011 8822 99"
                inputMode="numeric"
                className="mt-1.5 h-11"
              />
            </div>
            <div>
              <Label htmlFor="bank-form-holder">Atas nama *</Label>
              <Input
                id="bank-form-holder"
                value={bankHolder}
                onChange={(e) => setBankHolder(e.target.value)}
                className="mt-1.5 h-11"
              />
            </div>
            <div className="flex items-center justify-between border border-border bg-surface p-3">
              <Label htmlFor="bank-form-active" className="cursor-pointer">
                Aktif untuk pembayaran
              </Label>
              <Switch id="bank-form-active" checked={bankActive} onCheckedChange={setBankActive} />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={bankSubmitting}
                onClick={() => setBankModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={
                  bankSubmitting || !bankName.trim() || !bankNo.trim() || !bankHolder.trim()
                }
              >
                {bankSubmitting ? "Menyimpan..." : editingBankId ? "Simpan perubahan" : "Tambahkan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Rekening Bank */}
      <AlertDialog
        open={Boolean(deleteBankTarget)}
        onOpenChange={(open) => {
          if (!open && !bankBusyId) setDeleteBankTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus rekening bank?</AlertDialogTitle>
            <AlertDialogDescription>
              Rekening{" "}
              <span className="font-medium text-foreground">
                {deleteBankTarget?.bank} · {deleteBankTarget?.number}
              </span>{" "}
              (a.n. {deleteBankTarget?.holder}) akan dihapus permanen. Rekening yang sudah tercatat
              pada riwayat transaksi pembayaran tidak dapat dihapus permanen dan sebaiknya
              dinonaktifkan saja.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(bankBusyId)}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(bankBusyId)}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDeleteBank();
              }}
              className="bg-danger text-white hover:bg-danger/90"
            >
              {bankBusyId === deleteBankTarget?.id ? "Menghapus..." : "Hapus rekening"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminShell>
  );
}
