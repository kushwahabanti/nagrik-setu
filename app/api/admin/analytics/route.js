import { route } from "@/lib/api";
import Complaint from "@/models/Complaint";
import Department from "@/models/Department";
import User from "@/models/User";

export const GET = route({ roles: ["admin"] }, async () => {
  const group = (f) => Complaint.aggregate([{ $group: { _id: `$${f}`, count: { $sum: 1 } } }, { $sort: { count: -1 } }]);
  const open = { status: { $nin: ["RESOLVED", "CLOSED", "REJECTED"] } };
  const [total, openCount, triage, users, byStatus, byCategory, workload, departments] = await Promise.all([
    Complaint.countDocuments(), Complaint.countDocuments(open), Complaint.countDocuments({ ...open, departmentId: null }), User.countDocuments(),
    group("status"), group("category"),
    Complaint.aggregate([{ $match: open }, { $group: { _id: "$departmentId", count: { $sum: 1 } } }]),
    Department.find({}, "name").lean(),
  ]);
  return {
    total, open: openCount, triage, users, byStatus, byCategory,
    workload: departments.map((d) => ({ name: d.name, count: workload.find((w) => String(w._id) === String(d._id))?.count || 0 })),
  };
});
