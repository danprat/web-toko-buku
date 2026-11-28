import { requireLogin } from "@/lib/guard";
import { createFileRoute } from "@tanstack/react-router";
import { Info, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AuthorShell } from "@/components/author-shell";
import { StatusBadge } from "@/components/status-badge";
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
import { SHIPPING_LOCATIONS } from "@/lib/domain/state-machine";
import { useAppStore } from "@/lib/store/app-store";

export const Route = createFileRoute("/penulis/profil")({
  beforeLoad: ({ location }) => requireLogin(location.pathname),
  head: () => ({
    meta: [
      { title: "Profil & Rekening — Ruang Penulis" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Profil & Rekening — Ruang Penulis" },
      { property: "og:description", content: "Identitas kontrak dan rekening payout royalti." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { state, updateAuthorProfile } = useAppStore();
  // Bundle penulis menyertakan profil sesi.
  const profile = useMemo(
    () =>
      state.authorProfiles[0] ?? {
        name: state.user?.nama ?? "",
        email: state.user?.email ?? "",
        phone: state.user?.phone ?? "",
        nik: "",
        addressKtp: "",
        shippingAddress: { full: "", kecamatan: "", kota: "", postal: "" },
        bankName: "",
        bankNumber: "",
        bankHolder: "",
        bankVerified: false,
      },
    [state.authorProfiles, state.user?.email, state.user?.nama, state.user?.phone],
  );

  const [name, setName] = useState(profile.name);
  const [nik, setNik] = useState(profile.nik);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email);
  const [addressKtp, setAddressKtp] = useState(profile.addressKtp);
  const [shipFull, setShipFull] = useState(profile.shippingAddress.full);
  const [shipKota, setShipKota] = useState(profile.shippingAddress.kota);
  const [shipKecamatan, setShipKecamatan] = useState(profile.shippingAddress.kecamatan);
  const [shipPostal, setShipPostal] = useState(profile.shippingAddress.postal);
  const [bankName, setBankName] = useState(profile.bankName || "BCA");
  const [accountNumber, setAccountNumber] = useState(profile.bankNumber);
  const [accountConfirm, setAccountConfirm] = useState(profile.bankNumber);
  const [bankHolder, setBankHolder] = useState(profile.bankHolder);

  useEffect(() => {
    setName(profile.name);
    setNik(profile.nik);
    setPhone(profile.phone);
    setEmail(profile.email);
    setAddressKtp(profile.addressKtp);
    setShipFull(profile.shippingAddress.full);
    setShipKota(profile.shippingAddress.kota);
    setShipKecamatan(profile.shippingAddress.kecamatan);
    setShipPostal(profile.shippingAddress.postal);
    setBankName(profile.bankName || "BCA");
    setAccountNumber(profile.bankNumber);
    setAccountConfirm(profile.bankNumber);
    setBankHolder(profile.bankHolder);
  }, [profile]);

  const cleanAccount = accountNumber.replace(/\s/g, "");
  const cleanConfirm = accountConfirm.replace(/\s/g, "");
  const mismatch = cleanConfirm !== cleanAccount;
  const nikInvalid = nik.trim().length > 0 && !/^\d{16}$/.test(nik.trim());
  const holderMismatch =
    bankHolder.trim().length > 0 &&
    name.trim().length > 0 &&
    bankHolder.trim().toLowerCase() !== name.trim().toLowerCase();

  const kotaList = Object.keys(SHIPPING_LOCATIONS);
  const kecamatanList = shipKota ? (SHIPPING_LOCATIONS[shipKota]?.kecamatans ?? []) : [];

  return (
    <AuthorShell title="Profil & Rekening">
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (mismatch || nikInvalid) {
            toast.error("Periksa kembali NIK (16 digit) dan konfirmasi nomor rekening.");
            return;
          }
          try {
            const res = await updateAuthorProfile({
              namaLengkapKtp: name.trim(),
              nik: nik.trim(),
              phone: phone.trim(),
              alamat: addressKtp.trim(),
              shippingAddress: {
                full: shipFull.trim(),
                kecamatan: shipKecamatan,
                kota: shipKota,
                postal: shipPostal.trim(),
              },
              bankName,
              bankNumber: accountNumber.trim(),
              bankHolder: bankHolder.trim(),
            });
            if (!res.ok) {
              toast.error("Gagal menyimpan profil", { description: res.message });
              return;
            }
            toast.success("Profil & rekening tersimpan", { description: res.message });
          } catch (err) {
            toast.error("Gagal menyimpan profil", {
              description: err instanceof Error ? err.message : "Terjadi kesalahan server.",
            });
          }
        }}
        className="grid gap-8 lg:grid-cols-[1fr_300px]"
      >
        <div className="min-w-0 space-y-6">
          <section
            aria-label="Identitas kontrak"
            className="border border-border bg-background p-5"
          >
            <h2 className="font-semibold">Identitas kontrak</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Dipakai pada perjanjian penerbitan dan e-ISBN — isi sesuai identitas resmi (KTP).
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="profile-name">Nama lengkap sesuai KTP</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="profile-nik">NIK (16 digit)</Label>
                <Input
                  id="profile-nik"
                  value={nik}
                  onChange={(e) => setNik(e.target.value.replace(/[^\d]/g, "").slice(0, 16))}
                  inputMode="numeric"
                  className={`mt-1.5 h-11 ${nikInvalid ? "border-danger" : ""}`}
                />
                {nikInvalid && (
                  <p className="mt-1 text-xs text-danger" role="alert">
                    NIK harus tepat 16 digit angka.
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="profile-phone">Nomor telepon</Label>
                <Input
                  id="profile-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  className="mt-1.5 h-11"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="profile-address">Alamat sesuai KTP</Label>
                <Input
                  id="profile-address"
                  value={addressKtp}
                  onChange={(e) => setAddressKtp(e.target.value)}
                  className="mt-1.5 h-11"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="profile-email">Email kontrak</Label>
                <Input
                  id="profile-email"
                  value={email}
                  readOnly
                  aria-readonly="true"
                  type="email"
                  className="mt-1.5 h-11 bg-muted text-muted-foreground"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Mengikuti email akun yang terdaftar untuk login.
                </p>
              </div>
            </div>
          </section>

          <section
            aria-label="Alamat pengiriman eksemplar"
            className="border border-border bg-background p-5"
          >
            <h2 className="font-semibold">Alamat pengiriman eksemplar penulis</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Digunakan otomatis saat buku Anda terbit untuk pengiriman eksemplar paket via kurir.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="ship-full">Alamat kirim lengkap</Label>
                <Input
                  id="ship-full"
                  value={shipFull}
                  onChange={(e) => setShipFull(e.target.value)}
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="ship-kota">Kota / Kabupaten</Label>
                <Select
                  value={shipKota}
                  onValueChange={(value) => {
                    setShipKota(value);
                    setShipKecamatan("");
                  }}
                >
                  <SelectTrigger id="ship-kota" className="mt-1.5 h-11 w-full">
                    <SelectValue placeholder="Pilih kota" />
                  </SelectTrigger>
                  <SelectContent>
                    {kotaList.map((k) => (
                      <SelectItem key={k} value={k}>
                        {k}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="ship-kecamatan">Kecamatan</Label>
                <Select value={shipKecamatan} disabled={!shipKota} onValueChange={setShipKecamatan}>
                  <SelectTrigger id="ship-kecamatan" className="mt-1.5 h-11 w-full">
                    <SelectValue placeholder="Pilih kecamatan" />
                  </SelectTrigger>
                  <SelectContent>
                    {kecamatanList.map((k) => (
                      <SelectItem key={k} value={k}>
                        {k}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="ship-postal">Kode pos</Label>
                <Input
                  id="ship-postal"
                  value={shipPostal}
                  onChange={(e) => setShipPostal(e.target.value)}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
            </div>
          </section>

          <section aria-label="Rekening payout" className="border border-border bg-background p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Rekening payout royalti</h2>
              <StatusBadge status={profile.bankVerified ? "Terverifikasi" : "Menunggu Review"} />
            </div>
            {profile.pendingReviewNote && !profile.bankVerified && (
              <p className="mt-2 rounded-md bg-warning/10 p-2.5 text-xs text-warning">
                {profile.pendingReviewNote}
              </p>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="payout-bank">Bank</Label>
                <Select value={bankName} onValueChange={setBankName}>
                  <SelectTrigger className="mt-1.5 h-11 w-full" id="payout-bank">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["BCA", "BNI", "BRI", "Mandiri", "BSI"].map((bank) => (
                      <SelectItem key={bank} value={bank}>
                        {bank}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="payout-number">Nomor rekening</Label>
                <Input
                  id="payout-number"
                  value={accountNumber}
                  onChange={(event) => setAccountNumber(event.target.value)}
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
              <div className="sm:col-span-3">
                <Label htmlFor="payout-number-confirm">Konfirmasi nomor rekening</Label>
                <Input
                  id="payout-number-confirm"
                  value={accountConfirm}
                  onChange={(event) => setAccountConfirm(event.target.value)}
                  inputMode="numeric"
                  className={`mt-1.5 h-11 ${mismatch ? "border-danger" : ""}`}
                />
                {mismatch && (
                  <p className="mt-1.5 text-sm text-danger" role="alert">
                    Nomor konfirmasi belum sama — periksa kembali.
                  </p>
                )}
              </div>
              <div className="sm:col-span-3">
                <Label htmlFor="payout-holder">Atas nama</Label>
                <Input
                  id="payout-holder"
                  value={bankHolder}
                  onChange={(e) => setBankHolder(e.target.value)}
                  className={`mt-1.5 h-11 ${holderMismatch ? "border-warning" : ""}`}
                />
                {holderMismatch && (
                  <p className="mt-1 text-xs text-warning">
                    Nama pemilik rekening berbeda dengan nama KTP — admin perlu verifikasi manual
                    sebelum payout.
                  </p>
                )}
              </div>
            </div>
            <p className="mt-4 flex gap-2 text-sm leading-6 text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-info-foreground" aria-hidden="true" />
              Rekening wajib benar dan terverifikasi admin — royalti dan refund kurasi dikirim ke
              sini.
            </p>
          </section>

          <div className="flex justify-end">
            <Button type="submit" className="h-12 px-6" disabled={mismatch || nikInvalid}>
              <Save aria-hidden="true" /> Simpan perubahan
            </Button>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="border border-border bg-surface p-5 text-sm leading-6 text-muted-foreground">
            <h2 className="font-semibold text-foreground">Kenapa data ini penting?</h2>
            <ul className="mt-3 list-disc space-y-2 pl-4">
              <li>Nama &amp; NIK dipakai pada perjanjian penerbitan dan pengajuan ISBN/HAKI.</li>
              <li>
                Alamat kirim terstruktur dipakai otomatis saat kirim eksemplar cetak buku Anda.
              </li>
              <li>Perubahan rekening wajib diverifikasi admin di modul Keuangan sebelum payout.</li>
            </ul>
          </div>
        </aside>
      </form>
    </AuthorShell>
  );
}
