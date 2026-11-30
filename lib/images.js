import sharp from "sharp";
import exifr from "exifr";
import { createHash } from "node:crypto";

const FORMATS = { jpeg: ["jpg", "image/jpeg"], png: ["png", "image/png"], webp: ["webp", "image/webp"] };

// 64-bit difference hash: similar pictures give hashes that differ in only a few bits.
export async function dHash(buffer) {
  const px = await sharp(buffer).rotate().grayscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
  let bits = 0n;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits = (bits << 1n) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1n : 0n);
  return bits.toString(16).padStart(16, "0");
}
export function hamming(a, b) {
  let x = BigInt("0x" + a) ^ BigInt("0x" + b), n = 0;
  while (x) { n += Number(x & 1n); x >>= 1n; }
  return n;
}
// Checks real file content (not the name or browser MIME type). Returns null if unsupported or corrupt.
export async function inspectImage(buffer) {
  try {
    const img = sharp(buffer, { limitInputPixels: 40_000_000 });
    const m = await img.metadata();
    if (!FORMATS[m.format]) return null;
    await img.stats(); // forces a full decode
    const exif = await exifr.parse(buffer, { gps: true, tiff: true, exif: true }).catch(() => null);
    const [format, mime] = FORMATS[m.format];
    return {
      format, mime, width: m.width, height: m.height, bytes: buffer.length,
      sha256: createHash("sha256").update(buffer).digest("hex"),
      dhash: await dHash(buffer),
      meta: {
        hasExif: !!exif,
        software: exif?.Software ? String(exif.Software).slice(0, 100) : undefined,
        takenAt: exif?.DateTimeOriginal instanceof Date && !isNaN(exif.DateTimeOriginal) ? exif.DateTimeOriginal : undefined,
        gps: Number.isFinite(exif?.latitude) && Number.isFinite(exif?.longitude) ? { lat: exif.latitude, lng: exif.longitude } : undefined,
      },
    };
  } catch { return null; }
}
