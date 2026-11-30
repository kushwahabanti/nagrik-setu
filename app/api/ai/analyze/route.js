import { route, readJson, objectId, fail, rateLimit } from "@/lib/api";
import { canAccess } from "@/lib/access";
import Complaint from "@/models/Complaint";
import { analyzeComplaint } from "@/services/analysis";

export const maxDuration = 60;
export const POST = route({ roles: ["officer", "admin"] }, async ({ req, user }) => {
  await rateLimit(`ai:${user.id}`, 30, 3600);
  const id = objectId((await readJson(req)).complaintId, "complaintId");
  const c = await Complaint.findById(id, "departmentId citizenId");
  if (!c || !canAccess(user, c)) fail(404, "Complaint not found");
  await analyzeComplaint(id);
  return { ok: true };
});
