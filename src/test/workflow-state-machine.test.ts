import { describe, expect, it } from "vitest";

import { adminOrders, getAdminOrder, verificationQueue } from "@/lib/admin-data";
import { authorProjects, initialAuthorProfiles, initialRoyaltyLedger } from "@/lib/author-data";
import {
  buildOrderTimeline,
  buildPublicBookUrl,
  calculatePayoutNet,
  calculateRoyaltyAmount,
  calculateShippingRates,
  calculateWeightGram,
  canActivateFormat,
  canTransitionOrder,
  canTransitionProject,
  checkPerpusnasReadiness,
  computeLedgerWithRunningBalance,
  getLowestActivePrice,
  getPackageIncludedAddOns,
  hasDigitalLicenseActive,
  isBookPubliclyViewable,
  isBookPurchasable,
  isEntryWithinPeriodCutoff,
} from "@/lib/domain/state-machine";
import {
  bankAccounts,
  books,
  initialDigitalLicenses,
  publishingAddOns,
  publishingPackages,
} from "@/lib/publishing-data";

describe("Workflow State Machines & Business Rules", () => {
  it("enforces valid publishing transitions including 1st reject retry & blocks skips", () => {
    expect(canTransitionProject("draft", "menunggu_verifikasi")).toBe(true);
    expect(canTransitionProject("menunggu_verifikasi", "draft")).toBe(true);
    expect(canTransitionProject("menunggu_verifikasi", "dibatalkan")).toBe(true);
    expect(canTransitionProject("menunggu_verifikasi", "kurasi")).toBe(true);
    expect(canTransitionProject("kurasi", "editing")).toBe(true);
    expect(canTransitionProject("kurasi", "ditolak_refund")).toBe(true);
    expect(canTransitionProject("editing", "layout_cover")).toBe(true);
    expect(canTransitionProject("layout_cover", "proof_cetak")).toBe(true);
    expect(canTransitionProject("proof_cetak", "isbn")).toBe(true);
    expect(canTransitionProject("isbn", "siap_terbit")).toBe(true);
    expect(canTransitionProject("siap_terbit", "terbit")).toBe(true);

    // Forbidden skips
    expect(canTransitionProject("draft", "editing")).toBe(false);
    expect(canTransitionProject("editing", "isbn")).toBe(false);
    expect(canTransitionProject("terbit", "draft")).toBe(false);
  });

  it("enforces order transitions & activates digital licenses starting from dibayar", () => {
    expect(canTransitionOrder("menunggu_verifikasi", "dibayar")).toBe(true);
    expect(canTransitionOrder("menunggu_verifikasi", "selesai")).toBe(true);
    expect(canTransitionOrder("menunggu_verifikasi", "menunggu_pembayaran")).toBe(true);
    expect(canTransitionOrder("dibayar", "direfund")).toBe(true);
    expect(canTransitionOrder("dikirim", "direfund_sebagian")).toBe(true);
    expect(canTransitionOrder("dibatalkan", "dibayar")).toBe(false);

    // PH-02: Digital license MUST be active as soon as order is dibayar (not waiting for selesai!)
    expect(hasDigitalLicenseActive("menunggu_pembayaran")).toBe(false);
    expect(hasDigitalLicenseActive("menunggu_verifikasi")).toBe(false);
    expect(hasDigitalLicenseActive("dibayar")).toBe(true);
    expect(hasDigitalLicenseActive("diproses_cetak")).toBe(true);
    expect(hasDigitalLicenseActive("dikemas")).toBe(true);
    expect(hasDigitalLicenseActive("dikirim")).toBe(true);
    expect(hasDigitalLicenseActive("selesai")).toBe(true);
    expect(hasDigitalLicenseActive("direfund_sebagian")).toBe(true);
    expect(hasDigitalLicenseActive("direfund")).toBe(false);
  });

  it("computes lowest active book price (not print price) & strictly validates format activation", () => {
    const kota = books.find((b) => b.slug === "kota-di-balik-hujan")!;
    expect(getLowestActivePrice(kota)).toBe(48000);

    // PH-11: MUST require BOTH ISBN AND masterFile (and weight > 0 for Cetak)
    expect(
      canActivateFormat({
        name: "Cetak",
        price: 90000,
        weightGram: 300,
        isbn: "978-623-0000-01-1",
        masterFile: "",
      }).ok,
    ).toBe(false);
    expect(
      canActivateFormat({
        name: "PDF",
        price: 50000,
        isbn: "",
        masterFile: "master.pdf",
      }).ok,
    ).toBe(false);
    expect(
      canActivateFormat({
        name: "Cetak",
        price: 90000,
        weightGram: 0,
        isbn: "978-623-0000-01-1",
        masterFile: "cetak.pdf",
      }).ok,
    ).toBe(false);
    expect(
      canActivateFormat({
        name: "Cetak",
        price: 90000,
        weightGram: 300,
        isbn: "978-623-0000-01-1",
        masterFile: "cetak.pdf",
      }).ok,
    ).toBe(true);
  });

  it("calculates dynamic shipping by weight, zone, and enabled couriers", () => {
    const weight1 = calculateWeightGram(
      [{ slug: "peta-bintang", format: "Cetak", qty: 1, physical: true }],
      books,
    );
    expect(weight1).toBe(220);

    const weight5 = calculateWeightGram(
      [{ slug: "kota-di-balik-hujan", format: "Cetak", qty: 5, physical: true }],
      books,
    );
    expect(weight5).toBe(1900); // 2 kg

    const rates1kg = calculateShippingRates("Kota Malang", weight1, {
      JNE: true,
      SiCepat: true,
      "J&T": false,
      AnterAja: true,
    });
    const rates2kg = calculateShippingRates("Kota Malang", weight5, {
      JNE: true,
      SiCepat: true,
      "J&T": false,
      AnterAja: true,
    });

    // Disabled J&T excluded; Same Day excluded outside Jabodetabek
    expect(rates1kg.map((r) => r.courier)).toEqual(["JNE", "SiCepat"]);
    expect(rates2kg[0]!.price).toBeGreaterThan(rates1kg[0]!.price);
  });

  it("prevents double-charging included add-ons in Lengkap package", () => {
    const included = getPackageIncludedAddOns("Lengkap", publishingPackages);
    expect(included).toContain("Suntingan substansi");
    expect(included).toContain("Paket promosi digital");
    expect(included).not.toContain("Pendaftaran HAKI");
  });

  it("builds adaptive timelines for digital-only, refunded, and physical orders", () => {
    const digitalOnly = adminOrders.find((o) => o.code === "ORD-20261118-001")!;
    const digitalSteps = buildOrderTimeline(digitalOnly);
    expect(digitalSteps).toHaveLength(2);
    expect(digitalSteps.map((s) => s.label)).not.toContain("Dicetak");

    const refunded = adminOrders.find((o) => o.code === "ORD-20261114-008")!;
    const refundSteps = buildOrderTimeline(refunded);
    expect(refundSteps[1]?.label).toBe("Direfund");
  });

  it("handles royalty calculation, tax net, cutoff date, and duplicate same-day ledger entries", () => {
    expect(calculateRoyaltyAmount(40000, 3, 40)).toBe(48000);
    expect(calculatePayoutNet(200000, 15)).toEqual({ gross: 200000, tax: 30000, net: 170000 });
    expect(isEntryWithinPeriodCutoff("2026-11-30", "2026-11")).toBe(true);
    expect(isEntryWithinPeriodCutoff("2026-12-01", "2026-11")).toBe(false);

    const sameDayLedger = computeLedgerWithRunningBalance([
      {
        id: "RL-A",
        date: "2026-11-20",
        writer: "Nadia",
        desc: "Penjualan 1× cetak — Fiksi Fajar",
        type: "penjualan_cetak",
        amount: 8900,
      },
      {
        id: "RL-B",
        date: "2026-11-20",
        writer: "Nadia",
        desc: "Penjualan 1× cetak — Fiksi Fajar",
        type: "penjualan_cetak",
        amount: 8900,
      },
    ]);
    // Newest first: RL-B has balance 17800, RL-A has balance 8900 (no key collision!)
    expect(sameDayLedger[0]?.balance).toBe(17800);
    expect(sameDayLedger[1]?.balance).toBe(8900);
  });

  it("keeps seed data 100% internally consistent across modules", () => {
    // PH-10: Every Order verification reference resolves cleanly via getAdminOrder
    for (const ver of verificationQueue) {
      if (ver.jenis === "Order") {
        expect(getAdminOrder(ver.reference)).toBeDefined();
      }
    }

    // PH-12: Nadia's payout bank MUST NOT equal company BCA bank account
    const companyAccounts = new Set(bankAccounts.map((b) => b.number.replace(/\s/g, "")));
    const nadiaProfile = initialAuthorProfiles.find((a) => a.name === "Nadia Pramesti")!;
    expect(companyAccounts.has(nadiaProfile.bankNumber.replace(/\s/g, ""))).toBe(false);
    expect(nadiaProfile.bankNumber).toBe("8801 2233 45");

    // PH-04: Dewi's licenses match ORD-20261118-001 exact formats (PDF for Kota, EPUB for Fiksi Fajar)
    const dewiLicenses = initialDigitalLicenses.filter((l) => l.ownerName === "Dewi Anggraini");
    expect(dewiLicenses.map((l) => `${l.slug}:${l.format}`)).toEqual([
      "kota-di-balik-hujan:PDF",
      "fiksi-fajar:EPUB",
    ]);

    // PH-08: PRJ-2026-009 package + addOn math equals invoice.amount exactly
    const prj009 = authorProjects.find((p) => p.code === "PRJ-2026-009")!;
    const pkgPrice = publishingPackages.find((p) => p.name === prj009.packageName)!.price;
    const addOnPrice = publishingAddOns
      .filter((a) => prj009.addOns.includes(a.name))
      .reduce((s, a) => s + a.price, 0);
    expect(pkgPrice + addOnPrice).toBe(prj009.invoice.amount);

    // Nadia's initial ledger sum matches Rp132.000
    const nadiaSum = initialRoyaltyLedger
      .filter((e) => e.writer === "Nadia Pramesti")
      .reduce((s, e) => s + e.amount, 0);
    expect(nadiaSum).toBe(132000);
  });

  it("supports Perpusnas RI pre-publish (pra_terbit) readiness, visibility, and purchase lock", () => {
    const arahAngin = books.find((b) => b.slug === "arah-angin")!;
    expect(arahAngin).toBeDefined();
    expect(arahAngin.status).toBe("pra_terbit");

    // Publicly viewable for Perpusnas RI verifier, but NEVER purchasable
    expect(isBookPubliclyViewable(arahAngin)).toBe(true);
    expect(isBookPurchasable(arahAngin)).toBe(false);
    expect(checkPerpusnasReadiness(arahAngin)).toEqual({ ok: true, missing: [] });
    expect(buildPublicBookUrl(arahAngin.slug, "https://ruangnaskah.id/")).toBe(
      "https://ruangnaskah.id/buku/arah-angin",
    );

    // Incomplete draft book fails Perpusnas readiness check with specific missing items
    const incomplete = checkPerpusnasReadiness({
      ...arahAngin,
      status: "draft",
      synopsis: "",
      pages: undefined,
      dimensions: "",
    });
    expect(incomplete.ok).toBe(false);
    expect(incomplete.missing).toContain("Sinopsis");
    expect(incomplete.missing).toContain("Jumlah halaman");
    expect(incomplete.missing).toContain("Dimensi cetak");
    expect(incomplete.missing).toContain("Status buku belum Pra-Terbit / Terbit");

    // Published book is both publicly viewable AND purchasable
    const kota = books.find((b) => b.slug === "kota-di-balik-hujan")!;
    expect(isBookPubliclyViewable(kota)).toBe(true);
    expect(isBookPurchasable(kota)).toBe(true);
  });
});
