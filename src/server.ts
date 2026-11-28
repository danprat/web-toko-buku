import "./lib/error-capture";

import { and, eq } from "drizzle-orm";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { getDb } from "./server/db";
import { getBindings } from "./server/env";
import {
  bukuToko,
  formatBuku,
  lisensiDigital,
  lisensiUnduhan,
  masterVersi,
  users,
} from "./server/schema";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

// Nama berkas unduhan = watermark pasif tanpa biaya CPU:
// <Judul-Buku>_<kode-lisensi>_<Nama-Pembeli>.pdf
function slugBerkas(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "berkas"
  );
}

function halamanUnduhan(status: number, judul: string, pesan: string): Response {
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${judul} — Ruang Naskah</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:12vh auto;padding:0 1.5rem;line-height:1.6"><h1 style="font-size:1.25rem">${judul}</h1><p style="color:#525252">${pesan}</p><p style="font-size:.875rem"><a href="/library" style="color:#2563eb">Kembali ke Library Digital</a></p></body></html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

// Unduhan e-book berbasis token: /unduh/<token lisensi>.
// Streaming langsung dari R2 (bukan base64 lewat RPC) agar file besar tidak
// menggelembungkan memori. Kuota & log unduhan diperbarui dalam alur yang sama.
async function serveUnduhan(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/unduh/")) return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return halamanUnduhan(405, "Metode tidak didukung", "Gunakan tautan unduhan dari Library Digital.");
  }

  const token = url.pathname.slice("/unduh/".length).replace(/^\/+/, "");
  if (!token || !/^[a-zA-Z0-9_-]{8,80}$/.test(token)) {
    return halamanUnduhan(403, "Tautan unduhan tidak sah", "Periksa kembali tautan dari halaman Library Digital.");
  }

  const db = await getDb();
  const [baris] = await db
    .select({
      kode: lisensiDigital.kode,
      aktif: lisensiDigital.aktif,
      downloadCount: lisensiDigital.downloadCount,
      maxDownload: lisensiDigital.maxDownload,
      judul: bukuToko.judul,
      pembeli: users.nama,
      fileMasterPath: formatBuku.fileMasterPath,
    })
    .from(lisensiDigital)
    .innerJoin(formatBuku, eq(formatBuku.id, lisensiDigital.formatBukuId))
    .innerJoin(bukuToko, eq(bukuToko.id, formatBuku.bukuTokoId))
    .innerJoin(users, eq(users.id, lisensiDigital.userId))
    .where(eq(lisensiDigital.token, token))
    .limit(1);

  if (!baris) {
    return halamanUnduhan(403, "Tautan tidak dikenali", "Lisensi tidak ditemukan atau tautan sudah tidak berlaku.");
  }
  if (!baris.aktif) {
    return halamanUnduhan(410, "Lisensi nonaktif", "Lisensi ini dinonaktifkan (mis. karena refund). Hubungi admin bila keliru.");
  }
  const sisaKuota = Math.max(0, baris.maxDownload - baris.downloadCount);
  if (sisaKuota <= 0) {
    return halamanUnduhan(410, "Kuota unduhan habis", "Minta reset kuota ke admin dari halaman Library Digital.");
  }

  const { R2 } = await getBindings();
  // Kandidat kunci sama dengan jalur unduhan RPC (seed menyimpan nama berkas saja).
  const basename = baris.fileMasterPath?.split("/").pop();
  const candidates = [baris.fileMasterPath, basename ? `ebook-masters/${basename}` : null].filter(
    (k): k is string => Boolean(k),
  );
  let object: R2ObjectBody | null = null;
  let kunci = "";
  for (const key of candidates) {
    const found = await R2.get(key);
    if (found) {
      object = found;
      kunci = key;
      break;
    }
  }
  if (!object) {
    return halamanUnduhan(404, "Berkas belum tersedia", "File e-book belum diunggah admin. Hubungi halo@ruangnaskah.id.");
  }

  const now = Date.now();
  await db
    .update(lisensiDigital)
    .set({ downloadCount: baris.downloadCount + 1, updatedAt: now })
    .where(eq(lisensiDigital.kode, baris.kode));

  const [versi] = baris.fileMasterPath
    ? await db
        .select({ versiNo: masterVersi.versiNo })
        .from(masterVersi)
        .where(and(eq(masterVersi.path, baris.fileMasterPath)))
        .limit(1)
    : [];
  await db.insert(lisensiUnduhan).values({
    lisensiId: (
      await db
        .select({ id: lisensiDigital.id })
        .from(lisensiDigital)
        .where(eq(lisensiDigital.kode, baris.kode))
        .limit(1)
    )[0]!.id,
    versiNo: versi?.versiNo ?? 0,
    createdAt: now,
    updatedAt: now,
  });

  const ekstensi = kunci.split(".").pop()?.toLowerCase() ?? "pdf";
  const namaBerkas = `${slugBerkas(baris.judul)}_${baris.kode}_${slugBerkas(baris.pembeli)}.${ekstensi}`;

  const headers = new Headers();
  headers.set("content-type", object.httpMetadata?.contentType ?? "application/octet-stream");
  headers.set("content-length", String(object.size));
  headers.set("content-disposition", `attachment; filename="${namaBerkas}"`);
  headers.set("cache-control", "private, no-store");
  // Catatan: jangan set content-encoding — edge sudah mengompres.
  return new Response(object.body, { status: 200, headers });
}

// Sampul unggahan disajikan publik dari R2: /covers-r2/<nama> → objek covers/<nama>.
// Nitro memanggil entry ini tanpa argumen env — ambil binding lewat getBindings().
async function serveCoverObject(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/covers-r2/")) return null;
  const name = url.pathname.slice("/covers-r2/".length).replace(/\.\./g, "").replace(/^\/+/, "");
  if (!name) return new Response("Not found", { status: 404 });

  const { R2 } = await getBindings();
  const object = await R2.get(`covers/${name}`);
  if (!object) return new Response("Not found", { status: 404 });

  const headers = new Headers();
  headers.set("content-type", object.httpMetadata?.contentType ?? "image/jpeg");
  headers.set("cache-control", "public, max-age=86400");
  headers.set("content-length", String(object.size));
  return new Response(object.body, { status: 200, headers });
}

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const coverResponse = await serveCoverObject(request);
      if (coverResponse) return coverResponse;

      const unduhanResponse = await serveUnduhan(request);
      if (unduhanResponse) return unduhanResponse;

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
