import type { ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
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

import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export function AdminShell({
  children,
  activePath,
  title = "Dashboard",
}: {
  children: ReactNode;
  activePath?: string;
  title?: string;
}) {
  const { state } = useAppStore();
  const location = useLocation();
  const currentPath = activePath ?? location.pathname;

  const verifikasiCount = state.verifications.length;
  // Proyek butuh aksi admin (TIDAK double-count menunggu_verifikasi yang sudah di antrean Verifikasi)
  const proyekCount = state.projects.filter(
    (p) =>
      p.status === "kurasi" ||
      p.status === "siap_terbit" ||
      (["editing", "layout_cover", "proof_cetak"].includes(p.status) &&
        p.stageStatus !== "menunggu_approval"),
  ).length;
  const isbnPendingCount = state.isbnRecords.filter((r) => r.status !== "Terbit").length;
  const pesananCount = state.orders.filter(
    (o) =>
      ["dibayar", "diproses_cetak", "dikemas"].includes(o.status) ||
      o.complaints?.some((c) => c.status === "terbuka"),
  ).length;
  const keuanganPendingCount =
    state.payouts.filter((p) => p.status === "Menunggu transfer").length +
    state.refunds.filter((r) => r.status === "Diproses").length;

  const navItems = [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, match: "/admin", exact: true },
    {
      to: "/admin/verifikasi",
      label: "Verifikasi Pembayaran",
      icon: ClipboardCheck,
      match: "/admin/verifikasi",
      badge: verifikasiCount,
      badgeTone: "warning" as const,
    },
    {
      to: "/admin/proyek",
      label: "Proyek",
      icon: PenLine,
      match: "/admin/proyek",
      badge: proyekCount,
      badgeTone: "warning" as const,
    },
    {
      to: "/admin/isbn",
      label: "ISBN",
      icon: Library,
      match: "/admin/isbn",
      badge: isbnPendingCount,
      badgeTone: "info" as const,
    },
    { to: "/admin/toko", label: "Toko", icon: Store, match: "/admin/toko" },
    {
      to: "/admin/pesanan",
      label: "Pesanan",
      icon: Package,
      match: "/admin/pesanan",
      badge: pesananCount,
      badgeTone: "info" as const,
    },
    {
      to: "/admin/keuangan",
      label: "Keuangan & Royalti",
      icon: Wallet,
      match: "/admin/keuangan",
      badge: keuanganPendingCount,
      badgeTone: "warning" as const,
    },
    { to: "/admin/pengaturan", label: "Pengaturan", icon: Settings, match: "/admin/pengaturan" },
  ];

  const isNavActive = (item: (typeof navItems)[number]) =>
    item.exact
      ? currentPath === "/admin" || currentPath === "/admin/"
      : currentPath.startsWith(item.match);

  return (
    <div className="min-h-screen bg-surface text-foreground">
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-background lg:block"
        aria-label="Menu panel admin"
      >
        <div className="flex items-center gap-2.5 px-5 py-5">
          <Link
            to="/"
            className="flex items-center gap-2.5"
            aria-label={`${state.settings.brandName}, beranda`}
          >
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">Panel Admin</span>
              <span className="block text-xs text-muted-foreground">
                {state.settings.brandName}
              </span>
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
                isNavActive(item)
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
          Urutan sidebar mengikuti alur kerja harian — badge oranye menandai antrean prioritas.
        </p>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3 px-4 py-3">
            <Link
              to="/"
              className="flex items-center gap-2.5"
              aria-label={`${state.settings.brandName}, beranda`}
            >
              <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
                <BookOpenCheck className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold leading-tight">Panel Admin</span>
                <span className="block text-xs text-muted-foreground">
                  {state.settings.brandName}
                </span>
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
                  isNavActive(item)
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
