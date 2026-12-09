import { after } from "next/server";
import { route, readJson, str, objectId, fail, rateLimit } from "@/lib/api";
import { complaintScope } from "@/lib/access";
import { STATUSES, MAX_IMAGES, overdueQuery } from "@/lib/constants";
import Complaint from "@/models/Complaint";
import Upload from "@/models/Upload";
import "@/models/Department";
import { Category, Counter } from "@/models/misc";
import { listCategories } from "@/services/categories";
import { routeComplaint } from "@/services/routing";
import { analyzeComplaint } from "@/services/analysis";
import { recordHistory, notifyOfficers } from "@/services/workflow";

export const maxDuration = 60;

export const GET = route({}, async ({ req, user }) => {
  const q = req.nextUrl.searchParams;
  const filter = { ...complaintScope(user) };
  if (STATUSES.includes(q.get("status"))) filter.status = q.get("status");
  if (q.get("category")) filter.category = String(q.get("category"));
  if (q.get("duplicate") === "1" && user.role !== "citizen") filter.possibleDuplicate = true;
  if (q.get("mine") === "1" && user.role === "officer") filter.officerId = user.id;
  if (q.get("triage") === "1" && user.role === "admin") Object.assign(filter, { departmentId: null, status: { $nin: ["CLOSED", "REJECTED"] } });
  if (q.get("overdue") === "1") {
    const od = overdueQuery();
    filter.$or = od.$or;
    if (!filter.status) filter.status = od.status;
  }
  const page = Math.max(1, parseInt(q.get("page")) || 1), size = 20;
  const fields = "referenceNo title category status departmentId address location createdAt" + (user.role === "citizen" ? "" : " possibleDuplicate needsReview");
  const [items, total] = await Promise.all([
    Complaint.find(filter, fields).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * size).limit(size).populate("departmentId", "name").lean(),
    Complaint.countDocuments(filter),
  ]);
  return { complaints: items, total, page, pages: Math.max(1, Math.ceil(total / size)) };
});

export const POST = route({ roles: ["citizen"] }, async ({ req, user }) => {
  await rateLimit(`complaint:${user.id}`, 10, 3600);
  const b = await readJson(req);
  const title = str(b.title, "Title", { min: 5, max: 120 });
  const description = str(b.description, "Description", { min: 10, max: 3000 });
  const address = str(b.address, "Address", { max: 300 });
  await listCategories();
  let category = null;
  if (b.category) {
    category = str(b.category, "Category", { max: 40 });
    if (!(await Category.exists({ code: category, active: true }))) fail(400, "Unknown category");
  }
  let location;
  if (b.location != null) {
    const { lat, lng } = b.location;
    if (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) fail(400, "Invalid map location");
    location = { type: "Point", coordinates: [lng, lat] };
  }
  const ids = b.images ?? [];
  if (!Array.isArray(ids) || ids.length > MAX_IMAGES) fail(400, `Attach at most ${MAX_IMAGES} images`);
  const images = [...new Set(ids.map((i) => objectId(i, "image id")))];
  if ((await Upload.countDocuments({ _id: { $in: images }, ownerId: user.id, complaintId: null })) !== images.length) fail(400, "One or more images are invalid");

  const year = new Date().getFullYear();
  const { seq } = await Counter.findOneAndUpdate({ _id: `complaint-${year}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  // Department comes only from server-side routing rules; any departmentId sent by the browser is ignored.
  const r = await routeComplaint(category, location?.coordinates).catch(() => ({ departmentId: null, reason: "Manual triage: routing unavailable" }));
  const c = await Complaint.create({
    referenceNo: `GRV-${year}-${String(seq).padStart(6, "0")}`, citizenId: user.id, title, description, address,
    citizenCategory: category, category, categorySource: category ? "CITIZEN" : null, images, location,
    departmentId: r.departmentId, routingNote: r.reason,
  });
  await Upload.updateMany({ _id: { $in: images }, ownerId: user.id, complaintId: null }, { complaintId: c._id });
  await recordHistory(c, null, user, "Complaint submitted");
  if (c.departmentId) {
    c.status = "ASSIGNED";
    await c.save();
    await recordHistory(c, "SUBMITTED", null, r.reason);
    await notifyOfficers(c, "new complaint in your department queue");
  }
  after(() => analyzeComplaint(c._id).catch((e) => console.error("analysis failed", e)));
  return { id: String(c._id), referenceNo: c.referenceNo };
});
