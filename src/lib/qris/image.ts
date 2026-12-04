import jsQR from "jsqr";

/** Decode a QRIS payload from a browser image file. */
export async function decodeQRISImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung pembacaan gambar.");
  ctx.drawImage(bitmap, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(image.data, image.width, image.height);
  if (!result?.data) throw new Error("QR code tidak terbaca. Upload gambar QRIS yang lebih jelas.");
  return result.data;
}
