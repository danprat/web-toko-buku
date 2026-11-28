// Akses binding Cloudflare (D1 + R2) dari kode server.
//
// - Produksi (Workers, preset cloudflare-module): nitro menyetel `globalThis.__env__`
//   pada setiap handler — binding tersedia langsung.
// - Dev (`vite dev` di Node): globalThis.__env__ tidak ada; kita mulai miniflare lokal
//   lewat wrangler.getPlatformProxy() yang membaca wrangler.jsonc (state di .wrangler/state/v3).
//
// Import "wrangler" sengaja tidak-statis (specifier via variabel + @vite-ignore) supaya
// bundler Worker tidak mencoba memasukkan wrangler ke bundle produksi — jalur dev
// tidak pernah dieksekusi di Workers karena __env__ selalu terisi di sana.

export type Bindings = {
  DB: D1Database;
  R2: R2Bucket;
};

let devProxyPromise:
  | Promise<{ env: Record<string, unknown>; dispose: () => Promise<void> }>
  | undefined;

async function getDevProxy() {
  devProxyPromise ??= (async () => {
    const specifier = "wrangler";
    const mod = (await import(/* @vite-ignore */ specifier)) as {
      getPlatformProxy: (opts?: { configPath?: string }) => Promise<{
        env: Record<string, unknown>;
        dispose: () => Promise<void>;
      }>;
    };
    return mod.getPlatformProxy({ configPath: "./wrangler.jsonc" });
  })();
  return devProxyPromise;
}

export async function getBindings(): Promise<Bindings> {
  const env = globalThis.__env__;
  if (env && (env as Bindings).DB && (env as Bindings).R2) {
    return env as unknown as Bindings;
  }
  const proxy = await getDevProxy();
  return proxy.env as unknown as Bindings;
}
