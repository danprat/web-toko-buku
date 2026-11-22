import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { AppStoreProvider, useAppStore } from "@/lib/store/app-store";

const wrapper = ({ children }: { children: ReactNode }) => (
  <AppStoreProvider>{children}</AppStoreProvider>
);

describe("App routing", () => {
  const paths = [
    "/",
    "/katalog",
    "/buku/kota-di-balik-hujan",
    "/buku/arah-angin",
    "/jasa-penerbitan",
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

  it("matches every storefront, author, and admin route without falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of paths) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId, `route ${path}`).not.toBe(rootRouteId);
    }
  });
});

describe("End-to-End Cross-Actor Workflows (AppStore)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("connects Cart -> Checkout -> Proof Upload -> Admin Verify -> Digital License + Royalty + Partial Refund", () => {
    const { result } = renderHook(() => useAppStore(), { wrapper });

    // Remove initial physical item & add Kebun Terakhir Cetak + PDF (mixed order)
    act(() => {
      result.current.clearCart();
      result.current.addToCart("kebun-terakhir", "Cetak");
      result.current.addToCart("kebun-terakhir", "PDF");
    });
    expect(result.current.state.cart).toHaveLength(2);

    // Prevent duplicate digital item in cart
    const dupRes = result.current.addToCart("kebun-terakhir", "PDF");
    expect(dupRes.ok).toBe(false);

    // Create order
    let orderCode = "";
    act(() => {
      const order = result.current.createOrder({
        address: {
          full: "Jl. Kenanga No. 12",
          kecamatan: "Cibinong",
          kota: "Kab. Bogor",
          postal: "16911",
        },
        courier: "JNE Reguler",
        shippingCost: 18000,
      });
      orderCode = order.code;
    });
    expect(result.current.state.cart).toHaveLength(0);

    // Submit payment proof -> enters admin verifications
    act(() => {
      result.current.submitOrderPaymentProof(orderCode, {
        fileName: "struk.png",
        senderName: "Dewi Anggraini",
        senderBank: "BCA",
        targetAccount: "BCA 3820 1188 42",
        transferDate: "2026-11-22",
        senderNote: "",
        nominal: 138000,
      });
    });

    const ver = result.current.state.verifications.find((v) => v.reference === orderCode);
    expect(ver).toBeDefined();

    // Admin approves payment -> order becomes dibayar, PDF license active immediately, Mira royalty added!
    const ledgerBefore = result.current.state.royaltyLedger.length;
    act(() => {
      result.current.verifyPayment(ver!.id);
    });

    const paidOrder = result.current.state.orders.find((o) => o.code === orderCode)!;
    expect(paidOrder.status).toBe("dibayar");
    const pdfLic = result.current.state.licenses.find(
      (l) => l.orderCode === orderCode && l.format === "PDF",
    );
    expect(pdfLic?.active).toBe(true);
    expect(pdfLic?.quotaLeft).toBe(3);
    expect(result.current.state.royaltyLedger.length).toBe(ledgerBefore + 2);

    // Partial refund ONLY the physical item -> digital license MUST remain active!
    const physicalItemId = paidOrder.items.find((i) => i.jenis === "fisik")!.id;
    act(() => {
      result.current.createOrderRefund(orderCode, {
        reason: "Buku cetak rusak",
        amount: 78000,
        itemIds: [physicalItemId],
      });
    });

    const partiallyRefunded = result.current.state.orders.find((o) => o.code === orderCode)!;
    expect(partiallyRefunded.status).toBe("direfund_sebagian");
    const pdfLicAfter = result.current.state.licenses.find((l) => l.id === pdfLic!.id)!;
    expect(pdfLicAfter.active).toBe(true);
    expect(result.current.state.refunds[0]?.status).toBe("Diproses");
  });

  it("fixes PH-10 reject counter (2nd reject voids immediately) & removes 1st reject from queue", () => {
    const { result } = renderHook(() => useAppStore(), { wrapper });

    // ver-003 already has rejectCount = 1 -> next reject MUST void (attempt = 2)
    let res = { voided: false, attempt: 0 };
    act(() => {
      res = result.current.rejectPayment("ver-003", "Nominal masih kurang Rp13.000");
    });
    expect(res.attempt).toBe(2);
    expect(res.voided).toBe(true);
    expect(result.current.state.verifications.find((v) => v.id === "ver-003")).toBeUndefined();
    expect(result.current.state.orders.find((o) => o.code === "ORD-20261120-003")?.status).toBe(
      "dibatalkan",
    );

    // ver-004 has rejectCount = 0 -> 1st reject removes from queue & returns order to menunggu_pembayaran
    act(() => {
      res = result.current.rejectPayment("ver-004", "Bukti buram");
    });
    expect(res.attempt).toBe(1);
    expect(res.voided).toBe(false);
    expect(result.current.state.verifications.find((v) => v.id === "ver-004")).toBeUndefined();
    const ord4 = result.current.state.orders.find((o) => o.code === "ORD-20261121-004")!;
    expect(ord4.status).toBe("menunggu_pembayaran");
    expect(ord4.lastRejectReason).toBe("Bukti buram");
  });

  it("fixes PH-12 roll-over status (NEVER Dibayar) & deducts ledger when payout is paid", () => {
    const { result } = renderHook(() => useAppStore(), { wrapper });

    const debtBefore = result.current.state.royaltyLedger.reduce((s, e) => s + e.amount, 0);

    // Roll-over Dimas -> status must be "Rolled over", NOT "Dibayar", debt unchanged
    act(() => {
      result.current.markPayoutRolledOver("PAY-202611-DIMAS", "Menunggu konfirmasi rekening");
    });
    const dimasPayout = result.current.state.payouts.find((p) => p.id === "PAY-202611-DIMAS")!;
    expect(dimasPayout.status).toBe("Rolled over");
    expect(result.current.state.royaltyLedger.reduce((s, e) => s + e.amount, 0)).toBe(debtBefore);

    // Mark Nadia paid -> status "Dibayar" & ledger decreases by 132000
    act(() => {
      result.current.markPayoutPaid("PAY-202611-NADIA", "bukti-tf.png");
    });
    const nadiaPayout = result.current.state.payouts.find((p) => p.id === "PAY-202611-NADIA")!;
    expect(nadiaPayout.status).toBe("Dibayar");
    expect(result.current.state.royaltyLedger.reduce((s, e) => s + e.amount, 0)).toBe(
      debtBefore - 132000,
    );
  });

  it("closes PH-04 quota reset end-to-end & PH-11 full publishing -> ISBN -> Siap Terbit -> Terbit + Eksemplar Penulis", () => {
    const { result } = renderHook(() => useAppStore(), { wrapper });

    // PH-04: Reset LIC-002 (Fiksi Fajar EPUB, quota 0, resetRequested: true)
    act(() => {
      result.current.resetLicenseQuota("LIC-002");
    });
    const lic2 = result.current.state.licenses.find((l) => l.id === "LIC-002")!;
    expect(lic2.quotaLeft).toBe(3);
    expect(lic2.resetRequested).toBe(false);

    // PH-11: Verify pra_terbit book "arah-angin" cannot be purchased before ISBN is issued
    const blockedBeforePublish = result.current.addToCart("arah-angin", "Cetak");
    expect(blockedBeforePublish.ok).toBe(false);
    expect(blockedBeforePublish.message).toContain("ISBN");

    // PH-11: Move PRJ-2026-009 ("Arah Angin", status isbn) -> ISBN Terbit -> siap_terbit -> Terbit + auto exemplar order
    act(() => {
      result.current.updateIsbnRecord("PRJ-2026-009", {
        isbnCetak: "978-623-8811-90-1",
        isbnDigital: "978-623-8811-91-8",
      });
    });
    act(() => {
      const isbnRes = result.current.markIsbnIssuedAndReady("PRJ-2026-009");
      expect(isbnRes.ok).toBe(true);
    });
    expect(result.current.state.projects.find((p) => p.id === "prj-2026-009")?.status).toBe(
      "siap_terbit",
    );

    act(() => {
      const pubRes = result.current.publishProjectToStore("prj-2026-009", {
        slug: "arah-angin-berubah",
        title: "Arah Angin",
        author: "Mira Sasmita",
        category: "Nonfiksi",
        price: 55000,
        format: ["Cetak", "PDF"],
        cover: "/covers/fiksi-fajar.png",
        synopsis: "Catatan perjalanan maritim.",
        description: "Catatan perjalanan maritim lengkap.",
        status: "terbit",
        royaltyRate: { cetak: 10, digital: 40 },
        formats: [
          {
            name: "Cetak",
            price: 99000,
            weightGram: 350,
            isbn: "978-623-8811-90-1",
            masterFile: "arah_angin_cetak_final.pdf",
            active: true,
          },
          {
            name: "PDF",
            price: 55000,
            isbn: "978-623-8811-91-8",
            masterFile: "arah_angin_master.pdf",
            active: true,
          },
        ],
      });
      expect(pubRes.ok).toBe(true);
    });

    const publishedPrj = result.current.state.projects.find((p) => p.id === "prj-2026-009")!;
    expect(publishedPrj.status).toBe("terbit");
    // Slug MUST stay locked to "arah-angin" (Perpusnas RI link never breaks) with ZERO duplicates
    expect(publishedPrj.storeLink).toBe("/buku/arah-angin");
    expect(result.current.state.books.filter((b) => b.slug === "arah-angin")).toHaveLength(1);
    expect(result.current.state.books.find((b) => b.slug === "arah-angin")?.status).toBe("terbit");

    // Once promoted to terbit, adding to cart now succeeds!
    act(() => {
      const buyRes = result.current.addToCart("arah-angin", "Cetak");
      expect(buyRes.ok).toBe(true);
    });

    // Auto-created exemplar order for Mira Sasmita (Lengkap = 20 copies!)
    const exOrder = result.current.state.orders.find(
      (o) => o.jenis === "eksemplar_penulis" && o.proyekId === "prj-2026-009",
    );
    expect(exOrder).toBeDefined();
    expect(exOrder?.items[0]?.qty).toBe(20);
    expect(exOrder?.total).toBe(0);
  });

  it("auto-creates Perpusnas RI pra_terbit product page on Approval 3 and validates readiness on submission", () => {
    const { result } = renderHook(() => useAppStore(), { wrapper });

    // Advance PRJ-2026-014 ("Rumah Angin"): editing -> layout_cover -> proof_cetak -> isbn
    act(() => {
      result.current.approveProjectStage("prj-2026-014");
    });
    expect(result.current.state.projects.find((p) => p.id === "prj-2026-014")?.status).toBe(
      "layout_cover",
    );

    act(() => {
      result.current.uploadStageResult("prj-2026-014", {
        fileName: "rumah_angin_cover_a.pdf",
        size: "4,2 MB",
        adminNote: "Dua opsi sampul",
        coverOptions: [
          {
            id: "cover-a",
            label: "Alternatif A",
            fileName: "rumah_angin_cover_a.pdf",
            size: "4,2 MB",
          },
        ],
      });
    });
    act(() => {
      result.current.approveProjectStage("prj-2026-014", { chosenCoverId: "cover-a" });
    });
    expect(result.current.state.projects.find((p) => p.id === "prj-2026-014")?.status).toBe(
      "proof_cetak",
    );

    act(() => {
      result.current.uploadStageResult("prj-2026-014", {
        fileName: "rumah_angin_proof_final.pdf",
        size: "12,8 MB",
        adminNote: "Proof final siap cetak",
      });
    });
    act(() => {
      result.current.approveProjectStage("prj-2026-014");
    });

    const prj = result.current.state.projects.find((p) => p.id === "prj-2026-014")!;
    expect(prj.status).toBe("isbn");
    expect(prj.slug).toBe("rumah-angin");
    expect(prj.storeLink).toBe("/buku/rumah-angin");

    const prepubBook = result.current.state.books.find((b) => b.slug === "rumah-angin");
    expect(prepubBook).toBeDefined();
    expect(prepubBook?.status).toBe("pra_terbit");
    expect(prepubBook?.proyekId).toBe("prj-2026-014");

    const isbnRow = result.current.state.isbnRecords.find((r) => r.projectCode === "PRJ-2026-014");
    expect(isbnRow?.productSlug).toBe("rumah-angin");

    // Cannot buy a pra_terbit book
    expect(result.current.addToCart("rumah-angin", "Cetak").ok).toBe(false);

    // If synopsis is missing, markIsbnSubmitted MUST block with helpful message
    act(() => {
      result.current.saveBook({ ...prepubBook!, synopsis: "" }, false);
    });
    let submitBlocked = { ok: true, message: "" };
    act(() => {
      submitBlocked = result.current.markIsbnSubmitted("PRJ-2026-014");
    });
    expect(submitBlocked.ok).toBe(false);
    expect(submitBlocked.message).toContain("Sinopsis");

    // Restore synopsis -> markIsbnSubmitted succeeds
    act(() => {
      result.current.saveBook(
        { ...prepubBook!, synopsis: "Novel tentang rumah di pesisir." },
        false,
      );
    });
    let submitOk = { ok: false, message: "" };
    act(() => {
      submitOk = result.current.markIsbnSubmitted("PRJ-2026-014");
    });
    expect(submitOk.ok).toBe(true);
    expect(
      result.current.state.isbnRecords.find((r) => r.projectCode === "PRJ-2026-014")?.status,
    ).toBe("Diajukan");
  });
});
