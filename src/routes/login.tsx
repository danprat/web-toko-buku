import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpenCheck, LogIn } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeRedirectPath } from "@/lib/domain/state-machine";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Masuk — Ruang Naskah" },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Masuk — Ruang Naskah" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const result = (await response.json()) as {
        ok: boolean;
        message?: string;
        user?: { nama: string };
      };
      if (!response.ok || !result.ok || !result.user) {
        setError(result.message ?? "Gagal masuk.");
        return;
      }
      queryClient.clear();
      toast.success(`Selamat datang kembali, ${result.user.nama}!`);
      window.location.assign(sanitizeRedirectPath(search.redirect));
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StorefrontShell activePath="/login">
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="border border-border bg-background p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-semibold">Masuk ke Ruang Naskah</h1>
              <p className="text-sm text-muted-foreground">
                Untuk berbelanja, mengunggah naskah, dan mengakses library digital.
              </p>
            </div>
          </div>

          <form className="mt-6 grid gap-4" onSubmit={(event) => void submit(event)}>
            <div>
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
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
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 h-11"
                placeholder="••••••••"
              />
            </div>
            {error && (
              <p className="text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="h-12" disabled={busy}>
              <LogIn aria-hidden="true" /> {busy ? "Memproses…" : "Masuk"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Belum punya akun?{" "}
            <Link to="/daftar" className="font-medium text-primary hover:underline">
              Daftar sekarang
            </Link>
          </p>
        </div>
      </div>
    </StorefrontShell>
  );
}
