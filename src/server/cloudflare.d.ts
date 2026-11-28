// Tipe binding Cloudflare untuk kode server (D1 + R2), scoped ke src/server.
/// <reference types="@cloudflare/workers-types" />

declare global {
  // Nitro cloudflare-module menyetel ini pada setiap handler di Workers;
  // di dev, env.ts mengisinya dari wrangler getPlatformProxy().
  var __env__: Record<string, unknown> | undefined;
}

export {};
