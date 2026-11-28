// Test routing: semua route terdaftar dan tidak jatuh ke not-found.
// Alur bisnis end-to-end kini diverifikasi lewat prod-parity lokal
// (bun run build + wrangler dev + walkthrough browser) karena state sudah server-side.

import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

describe("App routing", () => {
  const paths = [
    "/",
    "/katalog",
    "/buku/kota-di-balik-hujan",
    "/jasa-penerbitan",
    "/login",
    "/daftar",
    "/checkout",
    "/library",
    "/pesanan",
    "/pesanan/ORD-20261118-001",
    "/penulis",
    "/penulis/pengajuan",
    "/penulis/proyek/prj-2026-014",
    "/penulis/royalti",
    "/penulis/profil",
    "/admin",
    "/admin/verifikasi",
    "/admin/proyek",
    "/admin/proyek/prj-2026-014",
    "/admin/isbn",
    "/admin/toko",
    "/admin/toko/buku/kota-di-balik-hujan",
    "/admin/pesanan",
    "/admin/pesanan/ORD-20261121-004",
    "/admin/keuangan",
    "/admin/pengaturan",
  ];

  it("matches every storefront, author, admin, and auth route without falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of paths) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId, `route ${path}`).not.toBe(rootRouteId);
    }
  });

  it("unknown path falls back to not-found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/halaman-tidak-ada");
    expect(matches.at(-1)?.routeId, "route /halaman-tidak-ada").toBe(rootRouteId);
  });
});
