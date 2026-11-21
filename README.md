# Ruang Naskah

Toko buku dan layanan penerbitan untuk penulis Indonesia — katalog buku cetak & digital, paket penerbitan mandiri, dashboard penulis, dan panel admin, dalam satu aplikasi TanStack Start.

## Spesifikasi produk

Dokumen produk & desain ada di [`docs/`](docs/):

- `01-ikhtisar.md` — konsep produk & keputusan yang sudah dikunci
- `02-workflow-penerbitan.md` — alur produksi naskah → ISBN → terbit
- `03-workflow-toko.md` — alur katalog, checkout, POD, pengiriman
- `04-workflow-keuangan.md` — invoice, verifikasi transfer, refund, royalti
- `05-uiux-spesifikasi.md` — design tokens & aturan UI
- `06-erd-skema-data.md` — skema data lengkap
- `wireframes/` — wireframe low-fi per halaman

## Development

```sh
bun install
bun run dev
```

Perintah lain: `bun run build` (build produksi, output `.output/` dengan preset `cloudflare-module`), `bun run test`, `bun run lint`, `bun run format`.

## Dibangun dengan

- TanStack Start (React 19, TanStack Router + Query)
- Tailwind CSS v4 + shadcn/ui
- Vite 8 + Nitro (target Cloudflare Workers)
- Bun sebagai package manager
