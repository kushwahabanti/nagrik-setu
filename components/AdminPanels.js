"use client";
import { useState } from "react";
import { ROLES, label } from "@/lib/constants";
import { api, useApi, useCategories, ErrorText } from "./client";
import ComplaintList from "./ComplaintList";

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="card"><h2 className="h2">{title}</h2>
      {rows.length === 0 && <p className="text-sm text-slate-600">No data.</p>}
      <ul className="space-y-2 text-sm">{rows.map((r) => <li key={r.name}><div className="flex justify-between gap-2"><span>{r.name}</span><span>{r.count}</span></div><div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-blue-600" style={{ width: `${(r.count / max) * 100}%` }} /></div></li>)}</ul>
    </div>
  );
}
function Overview() {
  const { data, error } = useApi("/api/admin/analytics");
  const categories = useCategories();
  if (!data) return error ? <ErrorText>{error}</ErrorText> : <p>Loading…</p>;
  const max = Math.max(1, ...data.daily.map((d) => d.count));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2">Overview</h2>
        <a className="btn" href="/api/admin/export">Download CSV</a>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-6">{[["Complaints", data.total], ["Open", data.open], ["Overdue", data.overdue], ["In triage", data.triage], ["Avg days to resolve", data.avgResolutionDays ?? "-"], ["Users", data.users]].map(([k, v]) => <div key={k} className="card"><dt className="text-sm text-slate-600">{k}</dt><dd className="text-2xl font-bold">{v}</dd></div>)}</dl>
      <div className="card">
        <h2 className="h2">Complaints per day (last 14 days)</h2>
        <div className="flex h-40 items-end gap-1" role="img" aria-label="Complaints per day, last 14 days">
          {data.daily.map((d) => (
            <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1">
              <span className="text-center text-xs text-slate-600">{d.count || ""}</span>
              <div className="w-full rounded-t bg-blue-600" style={{ height: `${(d.count / max) * 100}%` }} />
              <span className="text-center text-[10px] text-slate-500">{d.day.slice(8)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Bars title="Open by department" rows={data.workload} />
        <Bars title="By status" rows={data.byStatus.map((s) => ({ name: label(s._id), count: s.count }))} />
        <Bars title="By category" rows={data.byCategory.map((s) => ({ name: categories.name(s._id), count: s.count }))} />
      </div>
      <div className="card overflow-x-auto">
        <h2 className="h2">Department performance</h2>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b text-slate-600"><th className="py-2">Department</th><th>Open</th><th>Resolved</th><th>Avg days</th></tr></thead>
          <tbody>{data.perDepartment.map((d) => <tr key={d.name} className="border-b last:border-0"><td className="py-2">{d.name}</td><td>{d.open}</td><td>{d.resolved}</td><td>{d.avgDays ?? "-"}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
const areasToText = (a) => a.map((x) => `${x.name}, ${x.lat}, ${x.lng}, ${x.radiusKm}`).join("\n");
const textToAreas = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
  const p = l.split(",").map((s) => s.trim());
  const [lat, lng, radiusKm] = p.slice(-3).map((v) => (v === "" ? NaN : Number(v)));
  return { name: p.slice(0, -3).join(", "), lat, lng, radiusKm };
});
const EMPTY = { name: "", categories: [], coversAll: false, active: true, areas: "" };

function Departments() {
  const { data, error, reload } = useApi("/api/admin/departments");
  const { data: cats } = useApi("/api/admin/categories");
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState("");
  async function save(e) {
    e.preventDefault(); setErr("");
    try {
      const { areas, ...rest } = f;
      await api("/api/admin/departments", { method: f.id ? "PATCH" : "POST", body: { ...rest, serviceAreas: textToAreas(areas) } });
      setF(EMPTY); reload();
    } catch (e2) { setErr(e2.message); }
  }
  return (
    <div className="space-y-4">
      <ErrorText>{error}</ErrorText>
      <ul className="space-y-2">{data?.departments.map((d) => (
        <li key={d._id} className="card flex flex-wrap items-center justify-between gap-2 text-sm">
          <span><strong>{d.name}</strong>{!d.active && " (inactive)"}<br />{d.categories.join(", ") || "no categories"} · {d.coversAll ? "citywide fallback" : "areas only"} · {d.serviceAreas.length} area(s)</span>
          <button className="btn-alt" onClick={() => setF({ id: d._id, name: d.name, categories: d.categories, coversAll: d.coversAll, active: d.active, areas: areasToText(d.serviceAreas) })}>Edit</button>
        </li>))}</ul>
      <form onSubmit={save} className="card space-y-3">
        <h2 className="h2">{f.id ? "Edit department and routing" : "Add department"}</h2>
        <label className="lbl">Name<input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <fieldset><legend className="lbl">Handles categories</legend><div className="flex flex-wrap gap-3">{cats?.categories.map((c) => <label key={c.code} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={f.categories.includes(c.code)} onChange={(e) => setF({ ...f, categories: e.target.checked ? [...f.categories, c.code] : f.categories.filter((x) => x !== c.code) })} />{c.label}</label>)}</div></fieldset>
        <label className="lbl">Service areas, one per line: name, latitude, longitude, radius in km<textarea className="input font-mono" rows={3} placeholder="Ward 1, 31.2536, 75.7036, 5" value={f.areas} onChange={(e) => setF({ ...f, areas: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.coversAll} onChange={(e) => setF({ ...f, coversAll: e.target.checked })} />Citywide fallback when no area-specific department matches</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Active</label>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2"><button className="btn">Save</button>{f.id && <button type="button" className="btn-alt" onClick={() => setF(EMPTY)}>Cancel</button>}</div>
      </form>
    </div>
  );
}

function Categories() {
  const { data, error, reload } = useApi("/api/admin/categories");
  const [err, setErr] = useState("");
  const send = async (method, body, form) => { setErr(""); try { await api("/api/admin/categories", { method, body }); form?.reset(); reload(); } catch (e) { setErr(e.message); } };
  return (
    <div className="space-y-4">
      <ErrorText>{error || err}</ErrorText>
      <ul className="card divide-y">{data?.categories.map((c) => <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{c.label} <code className="text-slate-500">{c.code}</code></span>{c.code !== "OTHER" && <button className="btn-alt" onClick={() => send("PATCH", { code: c.code, active: !c.active })}>{c.active ? "Disable" : "Enable"}</button>}</li>)}</ul>
      <form className="card flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); send("POST", Object.fromEntries(new FormData(e.target)), e.target); }}>
        <label className="lbl">Code<input name="code" className="input" required placeholder="PARKS" /></label>
        <label className="lbl">Label<input name="label" className="input" required placeholder="Parks and trees" /></label>
        <button className="btn">Add category</button>
      </form>
    </div>
  );
}

function UserRow({ u, departments, onSaved, onError }) {
  const [f, setF] = useState({ role: u.role, departmentId: u.departmentId || "", active: u.active });
  async function save() {
    onError("");
    try { await api("/api/admin/users", { method: "PATCH", body: { id: u._id, ...f, departmentId: f.departmentId || null } }); onSaved(); } catch (e) { onError(e.message); }
  }
  return (
    <li className="card flex flex-wrap items-end gap-2 text-sm">
      <span className="w-full break-all"><strong>{u.name}</strong> · {u.email}</span>
      <label className="lbl">Role<select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
      {f.role === "officer" && <label className="lbl">Department<select className="input" value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })}><option value="">Choose…</option>{departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}</select></label>}
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Active</label>
      <button className="btn-alt" onClick={save}>Save</button>
    </li>
  );
}
function Users() {
  const { data, error, reload } = useApi("/api/admin/users");
  const departments = useApi("/api/admin/departments").data?.departments || [];
  const [err, setErr] = useState("");
  return (<div className="space-y-2"><ErrorText>{error || err}</ErrorText><p className="text-sm text-slate-600">To add an officer, ask them to register, then change their role here.</p><ul className="space-y-2">{data?.users.map((u) => <UserRow key={u._id} u={u} departments={departments} onSaved={reload} onError={setErr} />)}</ul></div>);
}

const TABS = {
  Overview,
  "Triage queue": () => <ComplaintList base="/admin/complaints" fixed="triage=1" />,
  "All complaints": () => <ComplaintList base="/admin/complaints" staff="admin" />,
  Departments, Categories, Users,
};
export default function AdminPanels() {
  const [tab, setTab] = useState("Overview");
  const Panel = TABS[tab];
  return (
    <div className="space-y-4">
      <h1 className="h1">Admin dashboard</h1>
      <div className="flex flex-wrap gap-2">{Object.keys(TABS).map((t) => <button key={t} aria-pressed={t === tab} className={t === tab ? "btn" : "btn-alt"} onClick={() => setTab(t)}>{t}</button>)}</div>
      <Panel />
    </div>
  );
}
