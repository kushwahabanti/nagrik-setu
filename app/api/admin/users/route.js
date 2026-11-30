import { route, readJson, objectId, fail } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import User from "@/models/User";
import Department from "@/models/Department";
import Complaint from "@/models/Complaint";

export const GET = route({ roles: ["admin"] }, async () => ({ users: await User.find({}, "name email role departmentId active").sort({ role: 1, name: 1 }).limit(500).lean() }));
export const PATCH = route({ roles: ["admin"] }, async ({ req, user }) => {
  const b = await readJson(req);
  const target = await User.findById(objectId(b.id));
  if (!target) fail(404, "User not found");
  if (String(target._id) === user.id) fail(400, "You cannot change your own admin account");
  if (!ROLES.includes(b.role) || typeof b.active !== "boolean") fail(400, "Invalid role or state");
  let departmentId = null;
  if (b.role === "officer") {
    if (!b.departmentId || !(await Department.exists({ _id: objectId(b.departmentId, "departmentId") }))) fail(400, "An officer needs a department");
    departmentId = b.departmentId;
  }
  Object.assign(target, { role: b.role, active: b.active, departmentId });
  await target.save();
  // Release cases the user can no longer work on.
  await Complaint.updateMany({ officerId: target._id, ...(b.role === "officer" && b.active && { departmentId: { $ne: departmentId } }) }, { officerId: null });
  return { ok: true };
});
