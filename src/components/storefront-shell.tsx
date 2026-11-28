import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpenCheck,
  ChevronDown,
  LogOut,
  Search,
  ShoppingBag,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/publishing-data";
import { useAppStore } from "@/lib/store/app-store";

type StorefrontShellProps = {
  children: ReactNode;
  activePath?: string;
  onSearch?: (query: string) => void;
};

export function StorefrontShell({ children, activePath, onSearch }: StorefrontShellProps) {
  const { state, removeFromCart } = useAppStore();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = activePath ?? location.pathname;

  const [query, setQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const cartCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSubtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // tetap bersihkan state klien meski jaringan putus
    }
    queryClient.clear();
    setAccountOpen(false);
    toast.info("Anda telah keluar.");
    window.location.assign("/");
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (onSearch) {
      onSearch(trimmed);
      return;
    }
    navigate({ to: "/katalog", search: trimmed ? { q: trimmed } : {} });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-secondary text-secondary-foreground">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <span>Ruang untuk membaca, menerbitkan, dan bertumbuh.</span>
          <span className="hidden sm:inline">
            {state.user ? (
              <>
                Masuk sebagai <strong className="font-medium">{state.user.nama}</strong> ·{" "}
              </>
            ) : null}
            {state.settings.supportContact}
          </span>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label={`${state.settings.brandName}, beranda`}
          >
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <span className="hidden sm:block">
              <span className="block text-sm font-semibold leading-tight">
                {state.settings.brandName}
              </span>
              <span className="block text-xs text-muted-foreground">Buku &amp; penerbitan</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            <Link
              to="/katalog"
              className={`rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent ${currentPath === "/katalog" ? "font-semibold text-primary" : "text-muted-foreground"}`}
            >
              Katalog
            </Link>
            <Link
              to="/jasa-penerbitan"
              className={`rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent ${currentPath === "/jasa-penerbitan" ? "font-semibold text-primary" : "text-muted-foreground"}`}
            >
              Jasa Penerbitan
            </Link>
          </nav>

          <form
            onSubmit={submitSearch}
            className="ml-auto hidden w-full max-w-sm items-center gap-2 sm:flex"
          >
            <label className="sr-only" htmlFor="global-book-search">
              Cari buku atau penulis
            </label>
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="global-book-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari buku atau penulis"
                className="h-10 rounded-md bg-surface pl-9"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              size="icon"
              className="size-10 shrink-0"
              aria-label="Cari"
            >
              <Search aria-hidden="true" />
            </Button>
          </form>

          <div className="relative ml-auto flex shrink-0 items-center gap-1 sm:ml-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative size-11"
              aria-label={`Buka keranjang (${cartCount} item)`}
              aria-expanded={cartOpen}
              onClick={() => {
                setCartOpen((open) => !open);
                setAccountOpen(false);
              }}
            >
              <ShoppingBag aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute right-1.5 top-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {cartCount}
                </span>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label="Buka menu akun"
              aria-expanded={accountOpen}
              onClick={() => {
                setAccountOpen((open) => !open);
                setCartOpen(false);
              }}
            >
              <UserRound aria-hidden="true" />
            </Button>
            <span className="hidden text-xs text-muted-foreground xl:inline">Akun</span>
            <ChevronDown
              className="hidden size-3 text-muted-foreground xl:block"
              aria-hidden="true"
            />

            {cartOpen && (
              <div className="absolute right-12 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] border border-border bg-popover p-4 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">Keranjang Anda ({cartCount})</p>
                  {state.cart.length > 0 && (
                    <span className="text-xs font-semibold text-primary">
                      {formatRupiah(cartSubtotal)}
                    </span>
                  )}
                </div>
                {state.cart.length === 0 ? (
                  <>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Belum ada buku di keranjang.
                    </p>
                    <Button
                      asChild
                      variant="outline"
                      className="mt-4 h-11 w-full"
                      onClick={() => setCartOpen(false)}
                    >
                      <Link to="/katalog">Jelajahi katalog</Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <ul className="mt-3 max-h-60 divide-y divide-border overflow-y-auto">
                      {state.cart.map((item) => {
                        const book = state.books.find((b) => b.slug === item.slug);
                        return (
                          <li
                            key={`${item.slug}-${item.format}`}
                            className="flex items-center justify-between gap-2 py-2.5 text-sm"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{book?.title ?? item.slug}</p>
                              <p className="text-xs text-muted-foreground">
                                {item.format} × {item.qty} · {formatRupiah(item.price * item.qty)}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 shrink-0 text-muted-foreground hover:text-danger"
                              aria-label={`Hapus ${book?.title ?? item.slug} (${item.format})`}
                              onClick={() => removeFromCart(item.slug, item.format)}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                    <Button asChild className="mt-4 h-11 w-full" onClick={() => setCartOpen(false)}>
                      <Link to="/checkout">Lanjut ke checkout</Link>
                    </Button>
                  </>
                )}
              </div>
            )}

            {accountOpen && (
              <div className="absolute right-0 top-12 z-50 w-[min(19rem,calc(100vw-2rem))] border border-border bg-popover p-2 shadow-lg">
                {state.user ? (
                  <>
                    <p className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                      Masuk sebagai
                    </p>
                    <p className="px-3 pb-2 text-sm">
                      <span className="block font-semibold">{state.user.nama}</span>
                      <span className="block text-xs text-muted-foreground">
                        {state.user.email}
                      </span>
                    </p>
                    <Link
                      to="/pesanan"
                      onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                    >
                      Pesanan Saya
                    </Link>
                    <Link
                      to="/library"
                      onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                    >
                      Library Digital
                    </Link>
                    <div className="my-1 border-t border-border" />
                    <p className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                      Ruang kerja
                    </p>
                    <Link
                      to="/penulis"
                      onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                    >
                      Dashboard penulis
                    </Link>
                    {state.user.isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setAccountOpen(false)}
                        className="block rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                      >
                        Panel admin
                      </Link>
                    )}
                    <div className="my-1 border-t border-border" />
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm text-danger hover:bg-accent"
                    >
                      <LogOut className="size-4" aria-hidden="true" /> Keluar
                    </button>
                  </>
                ) : (
                  <>
                    <p className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                      Akun
                    </p>
                    <p className="px-3 pb-2 text-xs text-muted-foreground">
                      Masuk untuk berbelanja, mengunggah naskah, dan mengakses library digital.
                    </p>
                    <div className="grid gap-1.5 px-2 pb-2">
                      <Button asChild className="h-10">
                        <Link to="/login" onClick={() => setAccountOpen(false)}>
                          Masuk
                        </Link>
                      </Button>
                      <Button asChild variant="outline" className="h-10">
                        <Link to="/daftar" onClick={() => setAccountOpen(false)}>
                          Daftar akun baru
                        </Link>
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <nav
          className="flex gap-2 overflow-x-auto border-t border-border px-4 py-2 lg:hidden"
          aria-label="Navigasi seluler"
        >
          <Link
            to="/katalog"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${currentPath === "/katalog" ? "bg-accent font-medium text-primary" : "text-muted-foreground"}`}
          >
            Katalog
          </Link>
          <Link
            to="/jasa-penerbitan"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${currentPath === "/jasa-penerbitan" ? "bg-accent font-medium text-primary" : "text-muted-foreground"}`}
          >
            Jasa Penerbitan
          </Link>
          <Link
            to="/penulis"
            className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground"
          >
            Dashboard Penulis
          </Link>
        </nav>
      </header>
      {children}
      <footer className="mt-20 border-t border-border bg-surface">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="sm:col-span-2">
            <div className="flex items-center gap-2 font-semibold">
              <BookOpenCheck className="size-5 text-primary" aria-hidden="true" />
              {state.settings.brandName}
            </div>
            <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
              {state.settings.legalText}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Dukungan:{" "}
              <a
                href={`mailto:${state.settings.supportContact}`}
                className="font-medium text-primary hover:underline"
              >
                {state.settings.supportContact}
              </a>
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Jelajahi</h2>
            <div className="mt-3 grid gap-2 text-sm text-muted-foreground">
              <Link to="/katalog" className="hover:text-foreground">
                Katalog buku
              </Link>
              <Link to="/jasa-penerbitan" className="hover:text-foreground">
                Paket penerbitan
              </Link>
              <Link to="/pesanan" className="hover:text-foreground">
                Pesanan Saya
              </Link>
              <Link to="/library" className="hover:text-foreground">
                Library Digital
              </Link>
            </div>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Ruang kerja</h2>
            <div className="mt-3 grid gap-2 text-sm text-muted-foreground">
              <Link to="/penulis" className="hover:text-foreground">
                Dashboard penulis
              </Link>
              {state.user?.isAdmin && (
                <Link to="/admin" className="hover:text-foreground">
                  Panel admin
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground">
          © 2026 {state.settings.brandName} · Penerbitan mandiri &amp; toko buku independen
        </div>
      </footer>
    </div>
  );
}
