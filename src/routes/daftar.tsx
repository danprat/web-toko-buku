import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpenCheck, UserRoundPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeRedirectPath } from "@/lib/domain/state-machine";

export const Route = createFileRoute("/daftar")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Daftar — Ruang Naskah" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Daftar — Ruang Naskah" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          nama: nama.trim(),
          email: email.trim(),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          password,
        }),
      });
      const result = (await response.json()) as {
        ok: boolean;
        message?: string;
        user?: { nama: string };
      };
      if (!response.ok || !result.ok || !result.user) {
        setError(result.message ?? "Gagal mendaftar.");
        return;
      }
      queryClient.clear();
      toast.success(`Akun dibuat — selamat datang, ${result.user.nama}!`);
      window.location.assign(sanitizeRedirectPath(search.redirect));
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StorefrontShell activePath="/daftar">
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="border border-border bg-background p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-semibold">Daftar akun baru</h1>
              <p className="text-sm text-muted-foreground">
                Satu akun untuk belanja buku dan mengajukan penerbitan.
              </p>
            </div>
          </div>

          <form className="mt-6 grid gap-4" onSubmit={(event) => void submit(event)}>
            <div>
              <Label htmlFor="daftar-nama">Nama lengkap</Label>
              <Input
                id="daftar-nama"
                required
                value={nama}
                onChange={(event) => setNama(event.target.value)}
                className="mt-1.5 h-11"
                placeholder="Nama Anda"
              />
            </div>
            <div>
              <Label htmlFor="daftar-email">Email</Label>
              <Input
                id="daftar-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1.5 h-11"
                placeholder="nama@email.com"
              />
            </div>
            <div>
              <Label htmlFor="daftar-phone">Nomor WhatsApp (opsional)</Label>
              <Input
                id="daftar-phone"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="mt-1.5 h-11"
                placeholder="08xxxxxxxxxx"
              />
            </div>
            <div>
              <Label htmlFor="daftar-password">Password</Label>
              <Input
                id="daftar-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 h-11"
                placeholder="Minimal 8 karakter"
              />
            </div>
            {error && (
              <p className="text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="h-12" disabled={busy}>
              <UserRoundPlus aria-hidden="true" /> {busy ? "Memproses…" : "Buat akun"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Sudah punya akun?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </StorefrontShell>
  );
}
