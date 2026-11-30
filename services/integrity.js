// Basic evidence signals. These only ask a human to look; they never mean a complaint is fake.
import Upload from "../models/Upload.js";
import { distanceKm } from "./geo.js";

export async function integritySignals(complaint) {
  const flags = new Set();
  for (const img of complaint.images) {
    const reused = await Upload.exists({ sha256: img.sha256, complaintId: { $nin: [complaint._id, null] } });
    if (reused) flags.add("Needs evidence review: the same image file appears in another complaint");
    if (/photoshop|gimp|snapseed|lightroom|picsart|canva/i.test(img.meta?.software || "")) flags.add(`Needs evidence review: image metadata lists editing software (${img.meta.software})`);
    if (img.meta?.takenAt && complaint.createdAt - img.meta.takenAt > 90 * 86400000) flags.add("Needs evidence review: photo metadata date is over 90 days old");
    const gps = img.meta?.gps, c = complaint.location?.coordinates;
    if (gps?.lat != null && c?.length && distanceKm(gps.lat, gps.lng, c[1], c[0]) > 2) flags.add("Needs evidence review: photo GPS is over 2 km from the selected location");
  }
  return [...flags];
}
