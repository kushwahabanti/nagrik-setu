import { route, fail, rateLimit } from "@/lib/api";
import { inspectImage } from "@/lib/images";
import { saveImage } from "@/lib/storage";
import { MAX_IMAGE_BYTES } from "@/lib/constants";
import Upload from "@/models/Upload";

export const POST = route({ roles: ["citizen"] }, async ({ req, user }) => {
  await rateLimit(`upload:${user.id}`, 30, 3600);
  if (Number(req.headers.get("content-length")) > MAX_IMAGE_BYTES + 100_000) fail(413, "Image must be 4 MB or smaller");
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!file || typeof file === "string") fail(400, "No image received");
  if (file.size > MAX_IMAGE_BYTES) fail(413, "Image must be 4 MB or smaller");
  const buffer = Buffer.from(await file.arrayBuffer());
  const info = await inspectImage(buffer);
  if (!info) fail(415, "Only valid JPEG, PNG or WebP images are allowed");
  const saved = await saveImage(buffer, info.format);
  const doc = await Upload.create({ ...info, ...saved, ownerId: user.id });
  return { id: String(doc._id) };
});
