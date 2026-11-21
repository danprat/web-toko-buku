import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpenCheck,
  ClipboardCheck,
  LayoutDashboard,
  Library,
  Package,
  PenLine,
  Settings,
  Store,
  Wallet,
} from "lucide-react";

import { adminQueues } from "@/lib/admin-data";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, match: "/admin" },
  {
    to: "/admin/verifikasi",
    label: "Verifikasi Pembayaran",
    icon: ClipboardCheck,
    match: "/admin/verifikasi",
    badge: adminQueues.verifikasi,
    badgeTone: "warning" as const,
  },
  {
    to: "/admin/proyek",
    label: "Proyek",
    icon: PenLine,
    match: "/admin/proyek",
    badge: adminQueues.proyek,
    badgeTone: "warning" as const,
  },
  { to: "/admin/isbn", label: "ISBN", icon: Library, match: "/admin/isbn" },
  { to: "/admin/toko", label: "Toko", icon: Store, match: "/admin/toko" },
  {
    to: "/admin/pesanan",
    label: "Pesanan",
    icon: Package,
    match: "/admin/pesanan",
    badge: adminQueues.pesanan,
    badgeTone: "info" as const,
  },
  { to: "/admin/keuangan", label: "Keuangan & Royalti", icon: Wallet, match: "/admin/keuangan" },
  { to: "/admin/pengaturan", label: "Pengaturan", icon: Settings, match: "/admin/pengaturan" },
];

export function AdminShell({
  children,
  activePath = "/admin",
  title = "Dashboard",
}: {
  children: ReactNode;
  activePath?: string;
  title?: string;
}) {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-background lg:block"
        aria-label="Menu panel admin"
      >
        <div className="flex items-center gap-2.5 px-5 py-5">
          <Link to="/" className="flex items-center gap-2.5" aria-label="Ruang Naskah, beranda">
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">Panel Admin</span>
              <span className="block text-xs text-muted-foreground">Ruang Naskah</span>
            </span>
          </Link>
        </div>
        <nav className="mt-2 grid gap-1 px-3">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors",
                activePath.startsWith(item.match)
                  ? "bg-accent font-semibold text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <item.icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              {item.badge ? (
                <span
                  className={cn(
                    "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold",
                    item.badgeTone === "warning"
                      ? "bg-warning text-white"
                      : "bg-primary text-primary-foreground",
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <p className="absolute bottom-4 px-6 text-xs leading-5 text-muted-foreground">
          Sidebar mengikuti urutan kerja harian — indikator merah = antrean butuh aksi.
        </p>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3 px-4 py-3">
            <Link to="/" className="flex items-center gap-2.5" aria-label="Ruang Naskah, beranda">
              <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
                <BookOpenCheck className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold leading-tight">Panel Admin</span>
                <span className="block text-xs text-muted-foreground">Ruang Naskah</span>
              </span>
            </Link>
            <Link to="/" className="ml-auto text-sm text-muted-foreground hover:text-foreground">
              ← Toko
            </Link>
          </div>
          <nav
            className="flex gap-2 overflow-x-auto border-t border-border px-4 py-2"
            aria-label="Navigasi panel admin"
          >
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className={cn(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm",
                  activePath.startsWith(item.match)
                    ? "bg-accent font-medium text-primary"
                    : "text-muted-foreground",
                )}
              >
                {item.label}
                {item.badge ? (
                  <span
                    className={cn(
                      "grid h-4.5 min-w-4.5 place-items-center rounded-full px-1 text-[10px] font-bold",
                      item.badgeTone === "warning"
                        ? "bg-warning text-white"
                        : "bg-primary text-primary-foreground",
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        </header>

        <main className="px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
            <Link
              to="/"
              className="hidden text-sm text-muted-foreground hover:text-foreground lg:block"
            >
              ← Lihat toko
            </Link>
          </div>
          <div className="mt-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
