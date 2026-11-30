// import Complaint from "../models/Complaint.js";
// import AIAnalysis from "../models/AIAnalysis.js";
// import { Category } from "../models/misc.js";
// import "../models/Upload.js";
// import { suggestCategory, AI_MODEL } from "../lib/ai.js";
// import { loadImage } from "../lib/storage.js";
// import { findDuplicates } from "./duplicateDetection.js";
// import { integritySignals } from "./integrity.js";
// import { routeComplaint } from "./routing.js";
// import { recordHistory } from "./workflow.js";

// export const MIN_CONFIDENCE = 0.7;

// // Runs after the complaint is saved. Each step may fail without affecting the complaint itself.
// export async function analyzeComplaint(id) {
//   const c = await Complaint.findById(id).populate("images");
//   if (!c) return null;
//   let ai = {}, aiOk = false;
//   try {
//     const categories = await Category.find({ active: true }).lean();
//     const images = await Promise.all(c.images.slice(0, 3).map(async (u) => ({ mime: u.mime, buffer: await loadImage(u) })));
//     ai = await suggestCategory({ title: c.title, description: c.description, images, categories });
//     aiOk = true;
//   } catch (e) {
//     ai = { error: String(e.message).slice(0, 300) };
//   }
//   const duplicateCandidates = await findDuplicates(c).catch((e) => (console.error(e), []));
//   const integrityFlags = await integritySignals(c).catch((e) => (console.error(e), []));
//   const analysis = await AIAnalysis.create({ complaintId: c._id, ...ai, duplicateCandidates, integrityFlags, model: AI_MODEL() });

//   const confident = aiOk && ai.confidence >= MIN_CONFIDENCE && !ai.imageUnclear && ai.suggestedCategory !== "OTHER";
//   const disagrees = confident && c.citizenCategory && c.citizenCategory !== ai.suggestedCategory;
//   await Complaint.updateOne({ _id: c._id }, {
//     aiState: aiOk ? "DONE" : "UNAVAILABLE",
//     possibleDuplicate: duplicateCandidates.length > 0,
//     needsReview: !aiOk || !confident || !!disagrees || integrityFlags.length > 0,
//   });

//   // AI may only fill a missing category on an untouched complaint.
//   if (confident && !c.category) {
//     const r = await routeComplaint(ai.suggestedCategory, c.location?.coordinates);
//     const updated = await Complaint.findOneAndUpdate(
//       { _id: c._id, status: "SUBMITTED", category: null, departmentId: null },
//       { category: ai.suggestedCategory, categorySource: "AI", departmentId: r.departmentId, routingNote: r.reason, ...(r.departmentId && { status: "ASSIGNED" }), $inc: { __v: 1 } },
//       { returnDocument: "after" },
//     );
//     if (updated?.departmentId) await recordHistory(updated, "SUBMITTED", null, `${r.reason} (AI-suggested category, awaiting officer review)`);
//   }
//   return analysis;
// }


import Complaint from "../models/Complaint.js";
import AIAnalysis from "../models/AIAnalysis.js";
import { Category } from "../models/misc.js";
import "../models/Upload.js";
import { suggestCategory, AI_MODEL } from "../lib/ai.js";
import { loadImage } from "../lib/storage.js";
import { findDuplicates } from "./duplicateDetection.js";
import { integritySignals } from "./integrity.js";
import { routeComplaint } from "./routing.js";
import { recordHistory } from "./workflow.js";

export const MIN_CONFIDENCE = 0.7;

// Runs after the complaint is saved. Each step may fail without affecting the complaint itself.
export async function analyzeComplaint(id) {
  const c = await Complaint.findById(id).populate("images");
  if (!c) return null;
  let ai = {}, aiOk = false;
  try {
    const categories = await Category.find({ active: true }).lean();
    const images = await Promise.all(c.images.slice(0, 3).map(async (u) => ({ mime: u.mime, buffer: await loadImage(u) })));
    ai = await suggestCategory({ title: c.title, description: c.description, images, categories });
    aiOk = true;
  } catch (e) {
    ai = { error: String(e.message).slice(0, 300) };
  }
  const duplicateCandidates = await findDuplicates(c).catch((e) => (console.error(e), []));
  const integrityFlags = await integritySignals(c).catch((e) => (console.error(e), []));
  const analysis = await AIAnalysis.create({ complaintId: c._id, ...ai, duplicateCandidates, integrityFlags, model: ai.model || AI_MODEL() });

  const confident = aiOk && ai.confidence >= MIN_CONFIDENCE && !ai.imageUnclear && ai.suggestedCategory !== "OTHER";
  const disagrees = confident && c.citizenCategory && c.citizenCategory !== ai.suggestedCategory;
  await Complaint.updateOne({ _id: c._id }, {
    aiState: aiOk ? "DONE" : "UNAVAILABLE",
    possibleDuplicate: duplicateCandidates.length > 0,
    needsReview: !aiOk || !confident || !!disagrees || integrityFlags.length > 0,
  });

  // AI may only fill a missing category on an untouched complaint.
  if (confident && !c.category) {
    const r = await routeComplaint(ai.suggestedCategory, c.location?.coordinates);
    const updated = await Complaint.findOneAndUpdate(
      { _id: c._id, status: "SUBMITTED", category: null, departmentId: null },
      { category: ai.suggestedCategory, categorySource: "AI", departmentId: r.departmentId, routingNote: r.reason, ...(r.departmentId && { status: "ASSIGNED" }), $inc: { __v: 1 } },
      { returnDocument: "after" },
    );
    if (updated?.departmentId) await recordHistory(updated, "SUBMITTED", null, `${r.reason} (AI-suggested category, awaiting officer review)`);
  }
  return analysis;
}