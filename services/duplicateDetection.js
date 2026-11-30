// Finds possible duplicates for staff review. It never changes or deletes any complaint.
import Complaint from "../models/Complaint.js";
import { hamming } from "../lib/images.js";
import { distanceKm } from "./geo.js";

const RADIUS_M = 200;
const WINDOW_DAYS = 30;
const STOP = new Set("the a an is are was of on in at to and or for near with this that there it has have from my our please very".split(" "));
const tokens = (s) => new Set((s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter((w) => w.length > 2 && !STOP.has(w)));
export function textSimilarity(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const w of A) if (B.has(w)) common++;
  return common / (A.size + B.size - common);
}
export async function findDuplicates(complaint) {
  if (!complaint.location?.coordinates?.length) return [];
  const [lng, lat] = complaint.location.coordinates;
  const span = WINDOW_DAYS * 86400000;
  const nearby = await Complaint.find({
    _id: { $ne: complaint._id },
    status: { $ne: "REJECTED" },
    createdAt: { $gte: new Date(+complaint.createdAt - span), $lte: complaint.createdAt },
    location: { $near: { $geometry: { type: "Point", coordinates: [lng, lat] }, $maxDistance: RADIUS_M } },
  }).limit(30).populate("images", "sha256 dhash");

  const out = [];
  for (const c of nearby) {
    const distanceM = Math.round(distanceKm(lat, lng, c.location.coordinates[1], c.location.coordinates[0]) * 1000);
    const text = textSimilarity(`${complaint.title} ${complaint.description}`, `${c.title} ${c.description}`);
    let exact = false, similar = false;
    for (const a of complaint.images) for (const b of c.images) {
      if (a.sha256 === b.sha256) exact = true;
      else if (hamming(a.dhash, b.dhash) <= 8) similar = true;
    }
    const sameCategory = !!complaint.category && complaint.category === c.category;
    const score = Math.min(1, 0.2 * (1 - distanceM / RADIUS_M) + 0.5 * text + (exact ? 0.6 : similar ? 0.4 : 0) + (sameCategory ? 0.15 : 0));
    // Being nearby alone is not enough: require matching text or image.
    if (score < 0.35 || (!exact && !similar && text < 0.2)) continue;
    const reasons = [`${distanceM} m apart`];
    if (text >= 0.2) reasons.push(`${Math.round(text * 100)}% word overlap`);
    if (exact) reasons.push("identical image file");
    else if (similar) reasons.push("visually similar image");
    if (sameCategory) reasons.push("same category");
    out.push({ complaintId: c._id, referenceNo: c.referenceNo, score: Math.round(score * 100) / 100, distanceM, reasons });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}
