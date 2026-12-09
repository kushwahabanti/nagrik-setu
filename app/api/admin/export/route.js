import { route } from "@/lib/api";
import Complaint from "@/models/Complaint";
import "@/models/Department";
import "@/models/User";

// Quote a CSV cell. Cells starting with = + - @ get a ' prefix so spreadsheets do not run them as formulas.
const esc = (v) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const GET = route({ roles: ["admin"] }, async () => {
  const rows = await Complaint.find({}, "referenceNo title category status departmentId officerId address location createdAt resolvedAt possibleDuplicate")
    .sort({ createdAt: -1 }).limit(5000).populate("departmentId", "name").populate("officerId", "name").lean();
  const head = ["Reference", "Created (UTC)", "Title", "Category", "Status", "Department", "Officer", "Address", "Latitude", "Longitude", "Resolved (UTC)", "Possible duplicate"];
  const lines = rows.map((c) => [
    c.referenceNo, c.createdAt, c.title, c.category, c.status, c.departmentId?.name, c.officerId?.name, c.address,
    c.location?.coordinates?.[1], c.location?.coordinates?.[0], c.resolvedAt, c.possibleDuplicate ? "yes" : "no",
  ].map(esc).join(","));
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + [head.join(","), ...lines].join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="complaints-${date}.csv"`, "cache-control": "no-store" },
  });
});
