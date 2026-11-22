import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Bell, BookOpenCheck, FileText, PenLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/penulis", label: "Ringkasan", match: "/penulis", exact: true },
  { to: "/penulis", label: "Proyek Saya", hash: "proyek-saya", match: "proyek-saya", exact: false },
  { to: "/penulis", label: "Notifikasi", hash: "notifikasi", match: "notifikasi", exact: false },
  { to: "/penulis/royalti", label: "Royalti", match: "/penulis/royalti", exact: false },
  { to: "/penulis/profil", label: "Profil & Rekening", match: "/penulis/profil", exact: false },
];

export function AuthorShell({
  children,
  activePath,
  title = "Ringkasan",
}: {
  children: ReactNode;
  activePath?: string;
  title?: string;
}) {
  const { state, markNotificationRead } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);

  const currentPath = activePath ?? location.pathname;
  const currentHash = location.hash?.replace(/^#/, "") ?? "";

  const myProjects = state.projects.filter(
    (project) => project.writer.name === state.activeAuthorName,
  );
  const waitingApproval = myProjects.filter(
    (project) =>
      ["editing", "layout_cover", "proof_cetak"].includes(project.status) &&
      project.stageStatus === "menunggu_approval" &&
      Boolean(project.activeResult),
  ).length;

  const myNotifications = state.notifications.filter(
    (n) => n.audience === "penulis" && n.recipientName === state.activeAuthorName,
  );
  const unreadCount = myNotifications.filter((n) => n.unread).length;
  const badgeCount = Math.max(waitingApproval, unreadCount);

  const isItemActive = (item: (typeof navItems)[number]) => {
    if (item.hash) {
      return currentPath === "/penulis" && currentHash === item.hash;
    }
    if (item.exact) {
      return (currentPath === "/penulis" || currentPath === "/penulis/") && !currentHash;
    }
    return currentPath.startsWith(item.match);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label={`${state.settings.brandName}, beranda`}
          >
            <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <BookOpenCheck className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">Ruang Penulis</span>
              <span className="block text-xs text-muted-foreground">{state.activeAuthorName}</span>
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
              className="relative size-11"
              aria-label={`Notifikasi${badgeCount ? `, ${badgeCount} belum dibaca atau butuh persetujuan` : ""}`}
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((open) => !open)}
            >
              <Bell aria-hidden="true" />
              {badgeCount > 0 && (
                <span className="absolute right-1.5 top-1.5 grid size-4.5 place-items-center rounded-full bg-warning text-[10px] font-bold text-white">
                  {badgeCount}
                </span>
              )}
            </Button>
            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] border border-border bg-popover p-2 shadow-lg">
                <p className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                  Notifikasi ({myNotifications.length})
                </p>
                {myNotifications.length === 0 ? (
                  <p className="px-3 py-4 text-sm text-muted-foreground">Belum ada notifikasi.</p>
                ) : (
                  myNotifications.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(item.id);
                        setNotifOpen(false);
                        navigate({ to: item.to });
                      }}
                      className="flex w-full gap-3 rounded-md px-3 py-2.5 text-left hover:bg-accent"
                    >
                      <FileText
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
                  ))
                )}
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
                  "flex items-center justify-between rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-accent",
                  isItemActive(item)
                    ? "bg-accent font-semibold text-primary"
                    : "text-muted-foreground",
                )}
              >
                <span>{item.label}</span>
                {item.hash === "proyek-saya" && waitingApproval > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warning px-1.5 text-[11px] font-bold text-white">
                    {waitingApproval}
                  </span>
                )}
                {item.hash === "notifikasi" && unreadCount > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warning px-1.5 text-[11px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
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
