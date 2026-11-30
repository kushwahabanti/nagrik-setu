import { route, readJson, str, objectId, fail } from "@/lib/api";
import Complaint from "@/models/Complaint";
import Department from "@/models/Department";
import User from "@/models/User";
import { recordHistory, notifyOfficers } from "@/services/workflow";

export const PATCH = route({ roles: ["admin"] }, async ({ req, user }) => {
  const b = await readJson(req);
  const c = await Complaint.findById(objectId(b.complaintId, "complaintId"));
  if (!c) fail(404, "Complaint not found");
  if (["CLOSED", "REJECTED", "RESOLVED"].includes(c.status)) fail(409, "This complaint is no longer open for assignment");
  const dept = await Department.findOne({ _id: objectId(b.departmentId, "departmentId"), active: true });
  if (!dept) fail(400, "Choose an active department");
  let officer = null;
  if (b.officerId) {
    officer = await User.findOne({ _id: objectId(b.officerId, "officerId"), role: "officer", active: true, departmentId: dept._id });
    if (!officer) fail(400, "Officer must be active and belong to that department");
  }
  const old = c.status;
  Object.assign(c, { departmentId: dept._id, officerId: officer?._id || null, status: "ASSIGNED", routingNote: "Assigned by admin" });
  await c.save();
  const note = str(b.note, "Note", { max: 1000 });
  await recordHistory(c, old, user, `Assigned to ${dept.name}${officer ? ` (${officer.name})` : ""}${note ? `. ${note}` : ""}`);
  await notifyOfficers(c, "complaint assigned to you");
  return { ok: true };
});
