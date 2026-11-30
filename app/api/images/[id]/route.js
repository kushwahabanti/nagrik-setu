import { route, objectId, fail } from "@/lib/api";
import { canAccess } from "@/lib/access";
import { loadImage } from "@/lib/storage";
import Upload from "@/models/Upload";
import Complaint from "@/models/Complaint";

export const GET = route({}, async ({ user, params }) => {
  const u = await Upload.findById(objectId(params.id));
  if (!u) fail(404, "Not found");
  const c = u.complaintId && (await Complaint.findById(u.complaintId, "citizenId departmentId"));
  if (c ? !canAccess(user, c) : String(u.ownerId) !== user.id) fail(404, "Not found");
  return new Response(await loadImage(u), { headers: { "content-type": u.mime, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
});
