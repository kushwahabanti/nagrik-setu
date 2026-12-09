"use client";
import { useState } from "react";
import { STATUSES, label } from "@/lib/constants";
import { useApi, useCategories, ErrorText } from "./client";
import ComplaintCard from "./ComplaintCard";

export default function ComplaintList({ base, staff, fixed = "" }) {
  const [f, setF] = useState({ status: "", category: "", duplicate: "", mine: "", overdue: "" });
  const [page, setPage] = useState(1);
  const categories = useCategories();
  const query = new URLSearchParams([...Object.entries(f).filter(([, v]) => v), ["page", page]]);
  const { data, error } = useApi(`/api/complaints?${query}&${fixed}`);
  const set = (k, v) => { setF({ ...f, [k]: v }); setPage(1); };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="lbl">Status<select className="input" value={f.status} onChange={(e) => set("status", e.target.value)}><option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
        {staff && <>
          <label className="lbl">Category<select className="input" value={f.category} onChange={(e) => set("category", e.target.value)}><option value="">All</option>{categories.list.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select></label>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={!!f.duplicate} onChange={(e) => set("duplicate", e.target.checked ? "1" : "")} />Possible duplicates</label>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={!!f.overdue} onChange={(e) => set("overdue", e.target.checked ? "1" : "")} />Overdue only</label>
          {staff === "officer" && <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={!!f.mine} onChange={(e) => set("mine", e.target.checked ? "1" : "")} />My cases only</label>}
        </>}
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <p>Loading…</p>}
      {data?.complaints.length === 0 && <p className="card text-slate-600">No complaints found.</p>}
      <ul className="space-y-3">{data?.complaints.map((c) => <ComplaintCard key={c._id} c={c} href={`${base}/${c._id}`} categoryName={categories.name(c.category)} />)}</ul>
      {data && data.pages > 1 && (
        <div className="flex items-center gap-3 text-sm"><button className="btn-alt" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>Page {data.page} of {data.pages}<button className="btn-alt" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div>
      )}
    </div>
  );
}
