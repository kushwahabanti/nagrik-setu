import { route, str, rateLimit, clientIp, fail } from "@/lib/api";
import Complaint from "@/models/Complaint";
import StatusHistory from "@/models/StatusHistory";
import "@/models/Department";
import { Category } from "@/models/misc";
import { label } from "@/lib/constants";

// Public tracking by reference number. Shares only status and dates: no names, notes, photos or location.
export const GET = route({ public: true }, async ({ req }) => {
  await rateLimit(`track:${clientIp(req)}`, 30, 900);
  const ref = str(req.nextUrl.searchParams.get("ref"), "Reference number", { min: 5, max: 30 }).toUpperCase();
  const c = await Complaint.findOne({ referenceNo: ref }, "referenceNo title status category departmentId createdAt resolvedAt").populate("departmentId", "name").lean();
  if (!c) fail(404, "No complaint found with this reference number");
  const [history, cat] = await Promise.all([
    StatusHistory.find({ complaintId: c._id }, "oldStatus newStatus timestamp").sort({ timestamp: 1, _id: 1 }).lean(),
    Category.findOne({ code: c.category }, "label").lean(),
  ]);
  return {
    referenceNo: c.referenceNo,
    title: c.title,
    status: c.status,
    category: cat?.label || (c.category ? label(c.category) : "Not set"),
    department: c.departmentId?.name || "Awaiting triage",
    createdAt: c.createdAt,
    resolvedAt: c.resolvedAt,
    timeline: history.map((h) => ({ status: h.newStatus, at: h.timestamp })),
  };
});
