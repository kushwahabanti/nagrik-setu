// Private image storage: Cloudinary "authenticated" delivery, or a local folder in development.
import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const hasCloudinary = () => !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
const localDir = path.join(process.cwd(), ".uploads");
function cld() {
  cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
  return cloudinary;
}
export async function saveImage(buffer, format) {
  if (hasCloudinary()) {
    const r = await new Promise((resolve, reject) =>
      cld().uploader.upload_stream({ folder: "grievances", type: "authenticated", resource_type: "image" }, (e, res) => (e ? reject(e) : resolve(res))).end(buffer));
    return { storage: "cloudinary", key: r.public_id };
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_UPLOADS !== "1") throw new Error("Cloudinary is not configured");
  await mkdir(localDir, { recursive: true });
  const key = `${randomUUID()}.${format}`;
  await writeFile(path.join(localDir, key), buffer);
  return { storage: "local", key };
}
export async function loadImage(upload) {
  if (upload.storage === "local") return readFile(path.join(localDir, path.basename(upload.key)));
  const url = cld().url(upload.key, { type: "authenticated", sign_url: true, format: upload.format, secure: true });
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Image fetch failed (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}
