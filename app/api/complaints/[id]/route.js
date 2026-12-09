import { route, readJson, str, objectId, fail, rateLimit } from "@/lib/api";
import { canAccess } from "@/lib/access";
import { STAFF_TRANSITIONS, NOTE_REQUIRED, REOPEN_DAYS, MAX_IMAGES } from "@/lib/constants";
import Complaint from "@/models/Complaint";
import StatusHistory from "@/models/StatusHistory";
import Upload from "@/models/Upload";
import AIAnalysis from "@/models/AIAnalysis";
import "@/models/User";
import "@/models/Department";
import { Category } from "@/models/misc";
import { routeComplaint } from "@/services/routing";
import { recordHistory, notifyOfficers } from "@/services/workflow";

// 404 (not 403) so outsiders cannot discover which complaints exist.
async function load(user, id) {
  const c = await Complaint.findById(objectId(id));
  if (!c || !canAccess(user, c)) fail(404, "Complaint not found");
  return c;
}

export const GET = route({}, async ({ user, params }) => {
  const doc = await load(user, params.id);
  const staff = user.role !== "citizen";
  await doc.populate([{ path: "departmentId", select: "name" }, { path: "officerId", select: "name" }, ...(staff ? [{ path: "citizenId", select: "name email mobile" }] : [])]);
  const complaint = doc.toObject();
  if (!staff) for (const k of ["possibleDuplicate", "needsReview", "routingNote", "aiState"]) delete complaint[k];
  const history = await StatusHistory.find({ complaintId: doc._id }, "oldStatus newStatus actorId actorRole note timestamp").sort({ timestamp: 1, _id: 1 }).populate("actorId", "name").lean();
  let analysis = null;
  if (staff) {
    analysis = await AIAnalysis.findOne({ complaintId: doc._id }).sort({ createdAt: -1, _id: -1 }).lean();
    if (analysis?.duplicateCandidates.length) {
      const others = await Complaint.find({ _id: { $in: analysis.duplicateCandidates.map((d) => d.complaintId) } }, "departmentId citizenId title status").lean();
      analysis.duplicateCandidates = analysis.duplicateCandidates.map((d) => {
        const o = others.find((x) => String(x._id) === String(d.complaintId));
        const visible = o && canAccess(user, o);
        return { ...d, accessible: !!visible, title: visible ? o.title : undefined, status: o?.status };
      });
    }
  }
  const allowed = staff ? STAFF_TRANSITIONS[doc.status].filter((s) => s !== "CLOSED" || user.role === "admin").filter((s) => s !== "ASSIGNED" || doc.departmentId) : [];
  return { complaint, history, analysis, allowed };
});

export const PATCH = route({}, async ({ req, user, params }) => {
  await rateLimit(`update:${user.id}`, 120, 3600);
  const c = await load(user, params.id);
  const b = await readJson(req);
  const old = c.status;
  const save = async (note) => { await c.save(); await recordHistory(c, old, user, note); return { ok: true }; };

  if (user.role === "citizen") {
    const within = !c.resolvedAt || Date.now() - c.resolvedAt <= REOPEN_DAYS * 86400000;
    if (b.action === "add_details") {
      if (["CLOSED", "REJECTED", "RESOLVED"].includes(old)) fail(409, "Details cannot be added in this status");
      const note = str(b.note, "Details", { min: 3, max: 2000 });
      if (old === "AWAITING_CITIZEN") c.status = "UNDER_REVIEW";
      c.increment();
      await save(note);
      await notifyOfficers(c, "citizen added details");
    } else if (b.action === "feedback") {
      if (old !== "RESOLVED") fail(409, "Feedback is available once the complaint is resolved");
      const rating = b.rating;
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, "Rating must be 1 to 5");
      c.feedback = { rating, comment: str(b.note, "Comment", { max: 1000 }), at: new Date() };
      c.status = "CLOSED";
      await save(`Citizen accepted the resolution (rating ${rating}/5)`);
    } else if (b.action === "reopen") {
      const appeal = old === "REJECTED";
      if (!appeal && !["RESOLVED", "CLOSED"].includes(old)) fail(409, "This complaint cannot be reopened");
      if (appeal && c.appealUsed) fail(409, "The appeal for this complaint has already been used");
      if (!appeal && !within) fail(409, `Reopening is only possible within ${REOPEN_DAYS} days of resolution`);
      const note = str(b.note, "Reason", { min: 10, max: 2000 });
      if (appeal) c.appealUsed = true;
      c.status = "REOPENED";
      c.feedback = undefined;
      await save(`${appeal ? "Appeal" : "Reopen request"}: ${note}`);
      await notifyOfficers(c, appeal ? "citizen appealed the rejection" : "reopened by citizen");
    } else fail(400, "Unknown action");
    return { ok: true };
  }

  if (b.action === "status") {
    const next = b.status;
    if (!STAFF_TRANSITIONS[old].includes(next)) fail(409, "That status change is not allowed");
    if (next === "CLOSED" && user.role !== "admin") fail(403, "Only an admin can close without citizen feedback");
    if (next === "ASSIGNED" && !c.departmentId) fail(409, "Assign a department first");
    const note = str(b.note, "Note", { min: NOTE_REQUIRED.includes(next) ? 5 : 0, max: 2000 });
    if (next === "RESOLVED") {
      // Proof of work is required: 1 to 4 photos uploaded by this staff member and not yet used.
      const ids = Array.isArray(b.images) ? [...new Set(b.images.map((i) => objectId(i, "image id")))] : [];
      if (ids.length < 1 || ids.length > MAX_IMAGES) fail(400, `Upload 1 to ${MAX_IMAGES} photos of the completed work`);
      if ((await Upload.countDocuments({ _id: { $in: ids }, ownerId: user.id, complaintId: null })) !== ids.length) fail(400, "One or more photos are invalid");
      await Upload.updateMany({ _id: { $in: ids } }, { complaintId: c._id });
      c.resolutionImages = ids;
      c.resolvedAt = new Date();
    }
    c.status = next;
    if (user.role === "officer" && !c.officerId) c.officerId = user.id;
    return save(note);
  }
  if (["CLOSED", "REJECTED", "RESOLVED"].includes(old)) fail(409, "This complaint is no longer open for changes");
  if (b.action === "progress") {
    const ids = Array.isArray(b.images) ? [...new Set(b.images.map((i) => objectId(i, "image id")))] : [];
    if (ids.length < 1 || ids.length > MAX_IMAGES) fail(400, `Upload 1 to ${MAX_IMAGES} progress photos`);
    if ((await Upload.countDocuments({ _id: { $in: ids }, ownerId: user.id, complaintId: null })) !== ids.length) fail(400, "One or more photos are invalid");
    await Upload.updateMany({ _id: { $in: ids } }, { complaintId: c._id });
    c.progressImages.push(...ids);
    return save(str(b.note, "Note", { max: 2000 }) || `${ids.length} progress photo(s) added`);
  }
  if (b.action === "comment") {
    c.increment();
    return save(str(b.note, "Update", { min: 3, max: 2000 }));
  }
  if (b.action === "claim" && user.role === "officer") {
    if (c.officerId) fail(409, "Already assigned to an officer");
    c.officerId = user.id;
    return save("Officer took up the case");
  }
  if (b.action === "category") {
    const code = str(b.category, "Category", { min: 1, max: 40 });
    if (!(await Category.exists({ code, active: true }))) fail(400, "Unknown category");
    const r = await routeComplaint(code, c.location?.coordinates);
    const moved = String(r.departmentId) !== String(c.departmentId);
    Object.assign(c, { category: code, categorySource: "STAFF", routingNote: r.reason, departmentId: r.departmentId });
    if (moved) { c.officerId = null; c.status = r.departmentId ? "ASSIGNED" : "UNDER_REVIEW"; }
    await save(`Category corrected to ${code}. ${r.reason}`);
    if (moved) await notifyOfficers(c, "complaint moved to your department queue");
    return { ok: true, moved };
  }
  if (b.action === "triage") {
    const note = str(b.note, "Reason", { min: 5, max: 1000 });
    Object.assign(c, { departmentId: null, officerId: null, status: "UNDER_REVIEW", routingNote: `Manual triage: ${note}` });
    await save(`Returned to central triage: ${note}`);
    return { ok: true, moved: true };
  }
  fail(400, "Unknown action");
});
