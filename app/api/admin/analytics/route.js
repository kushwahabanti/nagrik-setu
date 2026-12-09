import { route } from "@/lib/api";
import Complaint from "@/models/Complaint";
import Department from "@/models/Department";
import User from "@/models/User";
import { CLOSED_STATUSES, overdueQuery } from "@/lib/constants";

const DAY = 86400000;
const dayKey = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
const toDays = (ms) => (ms == null ? null : Math.round((ms / DAY) * 10) / 10);

export const GET = route({ roles: ["admin"] }, async () => {
  const group = (f) => Complaint.aggregate([{ $group: { _id: `$${f}`, count: { $sum: 1 } } }, { $sort: { count: -1 } }]);
  const open = { status: { $nin: CLOSED_STATUSES } };
  const since = new Date(Date.now() - 13 * DAY);
  const [total, openCount, triage, overdue, users, byStatus, byCategory, perDept, departments, daily, avg] = await Promise.all([
    Complaint.countDocuments(),
    Complaint.countDocuments(open),
    Complaint.countDocuments({ ...open, departmentId: null }),
    Complaint.countDocuments(overdueQuery()),
    User.countDocuments(),
    group("status"),
    group("category"),
    Complaint.aggregate([
      { $match: { departmentId: { $ne: null } } },
      { $group: {
        _id: "$departmentId",
        open: { $sum: { $cond: [{ $in: ["$status", CLOSED_STATUSES] }, 0, 1] } },
        resolved: { $sum: { $cond: [{ $in: ["$status", ["RESOLVED", "CLOSED"]] }, 1, 0] } },
        avgMs: { $avg: { $cond: [{ $ne: ["$resolvedAt", null] }, { $subtract: ["$resolvedAt", "$createdAt"] }, null] } },
      } },
    ]),
    Department.find({}, "name").lean(),
    Complaint.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } }, count: { $sum: 1 } } },
    ]),
    Complaint.aggregate([{ $match: { resolvedAt: { $ne: null } } }, { $group: { _id: null, avgMs: { $avg: { $subtract: ["$resolvedAt", "$createdAt"] } } } }]),
  ]);

  const perDepartment = departments.map((d) => {
    const s = perDept.find((x) => String(x._id) === String(d._id));
    return { name: d.name, open: s?.open || 0, resolved: s?.resolved || 0, avgDays: toDays(s?.avgMs) };
  });
  const byDay = new Map(daily.map((x) => [x._id, x.count]));
  const dailyList = Array.from({ length: 14 }, (_, i) => {
    const day = dayKey(new Date(Date.now() - (13 - i) * DAY));
    return { day, count: byDay.get(day) || 0 };
  });
  return {
    total, open: openCount, triage, overdue, users, byStatus, byCategory,
    workload: perDepartment.map((d) => ({ name: d.name, count: d.open })),
    perDepartment, daily: dailyList, avgResolutionDays: toDays(avg[0]?.avgMs),
  };
});
