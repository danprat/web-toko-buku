// Konstanta env untuk generator seed — diimport dari process env.
export const ADMIN_PASSWORD =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.ADMIN_PASSWORD ?? "ruangnaskah-admin-2026";
export const DEMO_PASSWORD =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.DEMO_PASSWORD ?? "ruangnaskah-demo";
