import StatusHistory from "../models/StatusHistory.js";
import User from "../models/User.js";
import { Notification } from "../models/misc.js";
import { label } from "../lib/constants.js";

// Every status change records who changed it and when, and notifies the citizen.
export async function recordHistory(complaint, oldStatus, actor, note) {
  await StatusHistory.create({ complaintId: complaint._id, oldStatus, newStatus: complaint.status, actorId: actor?.id || null, actorRole: actor?.role || "system", note });
  if (actor?.id !== String(complaint.citizenId) && oldStatus) {
    await Notification.create({ userId: complaint.citizenId, complaintId: complaint._id, message: `${complaint.referenceNo}: ${oldStatus === complaint.status ? "new update" : `status is now ${label(complaint.status)}`}` });
  }
}
export async function notifyOfficers(complaint, message) {
  if (!complaint.departmentId) return;
  const filter = complaint.officerId ? { _id: complaint.officerId } : { role: "officer", departmentId: complaint.departmentId };
  const officers = await User.find({ ...filter, active: true }, "_id").lean();
  await Notification.insertMany(officers.map((o) => ({ userId: o._id, complaintId: complaint._id, message: `${complaint.referenceNo}: ${message}` })));
}
