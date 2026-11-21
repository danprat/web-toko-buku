import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, BookOpenCheck, FileText, Megaphone, PenLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { authorProjects } from "@/lib/author-data";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/penulis", label: "Ringkasan", match: "/penulis" },
  { to: "/penulis", label: "Proyek Saya", hash: "proyek-saya", match: "proyek-saya" },
  { to: "/penulis", label: "Notifikasi", hash: "notifikasi", match: "notifikasi" },
  { to: "/penulis/royalti", label: "Royalti", match: "/penulis/royalti" },
  { to: "/penulis/profil", label: "Profil & Rekening", match: "/penulis/profil" },
];

const notifications = [
  {
    icon: PenLine,
    title: "Rumah Angin menunggu persetujuan Anda",
    detail: "Hasil editing round 2 siap ditinjau — tim produksi menunggu keputusan Anda.",
    to: "/penulis/proyek/prj-2026-014",
    unread: true,
  },
  {
    icon: Megaphone,
    title: "ISBN Kota di Balik Hujan tercatat",
    detail: "ISBN cetak 978-623-8811-02-4 · digital 978-623-8811-03-1 — buku terbit 30 Okt.",
    to: "/penulis/proyek/prj-2026-006",
    unread: false,
  },
  {
    icon: FileText,
    title: "Eksemplar cetak dalam perjalanan",
    detail: "5 eksemplar dikirim via JNE 8812003456.",
    to: "/penulis",
    unread: false,
  },
];

const waitingApproval = authorProjects.filter((project) =>
  ["editing", "layout_cover", "proof_cetak"].includes(project.status),
).length;

export function AuthorShell({
  children,
  activePath = "/penulis",
  title = "Ringkasan",
}: {
  children: ReactNode;
  activePath?: string;
  title?: string;
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const isItemActive = (item: (typeof navItems)[number]) =>
    item.match.startsWith("/") ? activePath === item.match : activePath.includes(item.match);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label="Ruang Naskah, beranda"
          >
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">Ruang Penulis</span>
              <span className="block text-xs text-muted-foreground">Nadia Pramesti</span>
            </span>
          </Link>
          <Button asChild variant="ghost" size="sm" className="ml-auto h-10 text-muted-foreground">
            <Link to="/">← Kembali ke toko</Link>
          </Button>
          <div className="relative">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={`Notifikasi${waitingApproval ? `, ${waitingApproval} perlu persetujuan Anda` : ""}`}
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((open) => !open)}
            >
              <Bell aria-hidden="true" />
              {waitingApproval > 0 && (
                <span className="absolute right-1.5 top-1.5 grid size-4.5 place-items-center rounded-full bg-warning text-[10px] font-bold text-white">
                  {waitingApproval}
                </span>
              )}
            </Button>
            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] border border-border bg-popover p-2 shadow-lg">
                <p className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                  Notifikasi
                </p>
                {notifications.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate({ to: item.to });
                    }}
                    className="flex w-full gap-3 rounded-md px-3 py-2.5 text-left hover:bg-accent"
                  >
                    <item.icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        item.unread ? "text-warning" : "text-muted-foreground",
                      )}
                      aria-hidden="true"
                    />
                    <span>
                      <span className={cn("block text-sm", item.unread && "font-semibold")}>
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <nav
          className="flex gap-2 overflow-x-auto border-t border-border px-4 py-2 md:hidden"
          aria-label="Navigasi dashboard penulis"
        >
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              {...(item.hash ? { hash: item.hash } : {})}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-2 text-sm",
                isItemActive(item) ? "bg-accent font-medium text-primary" : "text-muted-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <aside className="hidden w-60 shrink-0 md:block" aria-label="Menu dashboard penulis">
          <nav className="sticky top-24 grid gap-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                {...(item.hash ? { hash: item.hash } : {})}
                className={cn(
                  "rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-accent",
                  isItemActive(item)
                    ? "bg-accent font-semibold text-primary"
                    : "text-muted-foreground",
                )}
              >
                {item.label}
              </Link>
            ))}
            <Button asChild className="mt-3 h-12">
              <Link to="/penulis/pengajuan">
                <PenLine aria-hidden="true" /> Ajukan Terbit
              </Link>
            </Button>
          </nav>
        </aside>
        <main className="min-w-0 flex-1 pb-16">
          <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
          <div className="mt-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
