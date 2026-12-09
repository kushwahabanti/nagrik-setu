

import Link from "next/link";
import { StatusBadge, when } from "./client";
import { slaDueAt } from "@/lib/constants";

export default function ComplaintCard({ c, href, categoryName }) {
  const open = !["RESOLVED", "CLOSED", "REJECTED"].includes(c.status);
  const overdue = open && new Date() > slaDueAt(c.createdAt, c.category);
  return (
    <li>
      <Link href={href} className="card block hover:border-blue-500">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs text-slate-600">{c.referenceNo}</span><StatusBadge status={c.status} /></div>
        <h2 className="mt-1 font-semibold break-words">{c.title}</h2>
        <p className="text-sm text-slate-600">{categoryName} · {c.departmentId?.name || "Awaiting triage"} · {when(c.createdAt)}</p>
        <p className="text-sm text-slate-600 break-words">{c.address || (c.location?.coordinates ? `${c.location.coordinates[1]}, ${c.location.coordinates[0]}` : "No location")}</p>
        {(overdue || c.possibleDuplicate || c.needsReview) && (
          <p className="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
            {overdue && <span className="rounded bg-red-100 px-2 py-0.5 text-red-900">Overdue</span>}
            {c.possibleDuplicate && <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900">Possible duplicate</span>}
            {c.needsReview && <span className="rounded bg-slate-100 px-2 py-0.5">Needs review</span>}
          </p>
        )}
      </Link>
    </li>
  );
}
