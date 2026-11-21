import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpenCheck, ChevronDown, Search, ShoppingBag, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StorefrontShellProps = {
  children: ReactNode;
  activePath?: string;
  onSearch?: (query: string) => void;
};

export function StorefrontShell({ children, activePath = "/", onSearch }: StorefrontShellProps) {
  const [query, setQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch?.(query.trim());
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-secondary text-secondary-foreground">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <span>Ruang untuk membaca, menerbitkan, dan bertumbuh.</span>
          <span className="hidden sm:inline">Harga yang tampil adalah contoh.</span>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label="Ruang Naskah, beranda"
          >
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <span className="hidden sm:block">
              <span className="block text-sm font-semibold leading-tight">Ruang Naskah</span>
              <span className="block text-xs text-muted-foreground">Buku & penerbitan</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            <Link
              to="/katalog"
              className={`rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent ${activePath === "/katalog" ? "font-semibold text-primary" : "text-muted-foreground"}`}
            >
              Katalog
            </Link>
            <Link
              to="/jasa-penerbitan"
              className={`rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent ${activePath === "/jasa-penerbitan" ? "font-semibold text-primary" : "text-muted-foreground"}`}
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
              className="size-11"
              aria-label="Buka keranjang"
              aria-expanded={cartOpen}
              onClick={() => {
                setCartOpen((open) => !open);
                setAccountOpen(false);
              }}
            >
              <ShoppingBag aria-hidden="true" />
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
              <div className="absolute right-12 top-12 z-50 w-[min(20rem,calc(100vw-2rem))] border border-border bg-popover p-4 shadow-lg">
                <p className="font-semibold">Keranjang Anda</p>
                <p className="mt-2 text-sm text-muted-foreground">Belum ada buku di keranjang.</p>
                <Button asChild className="mt-4 h-11 w-full">
                  <Link to="/checkout">Lanjut ke checkout</Link>
                </Button>
                <Button asChild variant="outline" className="mt-2 h-11 w-full">
                  <Link to="/katalog">Jelajahi katalog</Link>
                </Button>
              </div>
            )}
            {accountOpen && (
              <div className="absolute right-0 top-12 z-50 w-[min(18rem,calc(100vw-2rem))] border border-border bg-popover p-2 shadow-lg">
                <p className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                  Akun pembaca
                </p>
                <Link
                  to="/pesanan"
                  className="block rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                >
                  Pesanan Saya
                </Link>
                <Link
                  to="/library"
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
                  className="block rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                >
                  Dashboard penulis
                </Link>
                <Link to="/admin" className="block rounded-md px-3 py-2.5 text-sm hover:bg-accent">
                  Panel admin
                </Link>
                <div className="my-1 border-t border-border" />
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  Masuk dan pendaftaran belum diaktifkan — pratinjau sebagai akun contoh.
                </p>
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
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${activePath === "/katalog" ? "bg-accent font-medium text-primary" : "text-muted-foreground"}`}
          >
            Katalog
          </Link>
          <Link
            to="/jasa-penerbitan"
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${activePath === "/jasa-penerbitan" ? "bg-accent font-medium text-primary" : "text-muted-foreground"}`}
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
              Ruang Naskah
            </div>
            <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
              Membantu cerita menemukan pembaca—dan membantu penulis membawa naskahnya menjadi buku.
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
              <Link to="/admin" className="hover:text-foreground">
                Panel admin
              </Link>
            </div>
          </div>
        </div>
        <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground">
          © 2026 Ruang Naskah · Antarmuka pratinjau
        </div>
      </footer>
    </div>
  );
}
