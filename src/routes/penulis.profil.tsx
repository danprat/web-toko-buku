import { createFileRoute } from "@tanstack/react-router";
import { Info, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AuthorShell } from "@/components/author-shell";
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

export const Route = createFileRoute("/penulis/profil")({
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
  const [accountNumber, setAccountNumber] = useState("3820 1188 42");
  const [accountConfirm, setAccountConfirm] = useState("3820 1188 42");
  const mismatch = accountConfirm.replace(/\s/g, "") !== accountNumber.replace(/\s/g, "");

  return (
    <AuthorShell title="Profil & Rekening">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          toast.success("Profil tersimpan", {
            description: "Perubahan identitas kontrak direview admin sebelum dipakai di kontrak.",
          });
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
              Dipakai pada perjanjian penerbitan — isi sesuai identitas resmi (KTP).
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="profile-name">Nama lengkap sesuai KTP</Label>
                <Input id="profile-name" defaultValue="Nadia Pramesti" className="mt-1.5 h-11" />
              </div>
              <div>
                <Label htmlFor="profile-nik">NIK</Label>
                <Input
                  id="profile-nik"
                  defaultValue="3175012345670002"
                  inputMode="numeric"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <Label htmlFor="profile-phone">Nomor telepon</Label>
                <Input
                  id="profile-phone"
                  defaultValue="0812-3456-7890"
                  inputMode="tel"
                  className="mt-1.5 h-11"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="profile-address">Alamat sesuai KTP</Label>
                <Input
                  id="profile-address"
                  defaultValue="Jl. Cempaka Putih No. 21, Jakarta Pusat"
                  className="mt-1.5 h-11"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="profile-email">Email kontrak</Label>
                <Input
                  id="profile-email"
                  defaultValue="nadia.pramesti@mail.com"
                  type="email"
                  className="mt-1.5 h-11"
                />
              </div>
            </div>
          </section>

          <section aria-label="Rekening payout" className="border border-border bg-background p-5">
            <h2 className="font-semibold">Rekening payout royalti</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="payout-bank">Bank</Label>
                <Select defaultValue="bca">
                  <SelectTrigger className="mt-1.5 h-11 w-full" id="payout-bank">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["BCA", "BNI", "BRI", "Mandiri", "BSI"].map((bank) => (
                      <SelectItem key={bank} value={bank.toLowerCase()}>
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
                <Input id="payout-holder" defaultValue="Nadia Pramesti" className="mt-1.5 h-11" />
              </div>
            </div>
            <p className="mt-4 flex gap-2 text-sm leading-6 text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-info-foreground" aria-hidden="true" />
              Rekening wajib benar — royalti dikirim ke sini. Nama pemilik rekening harus sama
              dengan nama kontrak.
            </p>
          </section>

          <div className="flex justify-end">
            <Button type="submit" className="h-12 px-6" disabled={mismatch}>
              <Save aria-hidden="true" /> Simpan perubahan
            </Button>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="border border-border bg-surface p-5 text-sm leading-6 text-muted-foreground">
            <h2 className="font-semibold text-foreground">Kenapa data ini penting?</h2>
            <ul className="mt-3 list-disc space-y-2 pl-4">
              <li>Nama & NIK dipakai pada perjanjian penerbitan dan pengajuan ISBN/HAKI.</li>
              <li>Royalti hanya bisa dikirim bila rekening valid dan atas nama sesuai kontrak.</li>
              <li>Perubahan rekening direview admin sebelum payout berikutnya.</li>
            </ul>
          </div>
        </aside>
      </form>
    </AuthorShell>
  );
}
