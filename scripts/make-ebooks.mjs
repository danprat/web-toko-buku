// Buat placeholder PDF/EPUB kecil untuk demo unduhan lisensi.
import { writeFileSync, mkdirSync } from "node:fs";

const pdf = (title, lines) => {
  const content = [
    "BT /F1 20 Tf 60 760 Td (" + title + ") Tj ET",
    ...lines.map((l, i) => `BT /F1 12 Tf 60 ${700 - i * 22} Td (${l}) Tj ET`),
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    out += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
};

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const dosTime = new Date(2026, 10, 1);

// Zip store-only (tanpa kompresi) — cukup untuk EPUB demo.
function zipStore(entries) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    chunks.push(local, nameBuf, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0, 8);
    c.writeUInt16LE(0, 10);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(nameBuf.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([c, nameBuf]));
    offset += 30 + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, centralBuf, end]);
}

const epub = (title) =>
  zipStore([
    ["mimetype", Buffer.from("application/epub+zip")],
    [
      "META-INF/container.xml",
      Buffer.from(
        '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/index.xhtml" media-type="application/xhtml+xml"/></rootfiles></container>',
      ),
    ],
    [
      "OEBPS/index.xhtml",
      Buffer.from(
        `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1><p>Edisi digital demo — Ruang Naskah. File placeholder untuk pengujian unduhan lisensi.</p></body></html>`,
      ),
    ],
  ]);

mkdirSync("seed/ebooks", { recursive: true });
const items = [
  ["kota_hujan_master.pdf", "Kota di Balik Hujan (PDF Demo)", "pdf"],
  ["kota_hujan_master.epub", "Kota di Balik Hujan (EPUB Demo)", "epub"],
  ["kebun_terakhir_master.pdf", "Kebun Terakhir (PDF Demo)", "pdf"],
  ["fiksi_fajar_master.epub", "Fiksi Fajar (EPUB Demo)", "epub"],
  ["peta_bintang_master.epub", "Peta Bintang (EPUB Demo)", "epub"],
];
for (const [file, title, kind] of items) {
  const data =
    kind === "pdf"
      ? pdf(title, [
          "Dokumen demo print-on-demand & lisensi digital.",
          "Ruang Naskah — watermark per pembeli diterapkan pada edisi produksi.",
        ])
      : epub(title);
  writeFileSync(`seed/ebooks/${file}`, data);
  console.log("ok", file, data.length, "bytes");
}
