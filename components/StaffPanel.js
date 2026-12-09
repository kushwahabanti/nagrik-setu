"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { label } from "@/lib/constants";
import { api, useApi, ErrorText, when } from "./client";
import ImageUploader from "./ImageUploader";

export default function StaffPanel({ data, reload, categories, role }) {
  const { complaint: c, analysis: a, allowed } = data;
  const router = useRouter();
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [proof, setProof] = useState([]); // photos of completed work
  const [progress, setProgress] = useState([]); // photos taken during work
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const closed = ["CLOSED", "REJECTED", "RESOLVED"].includes(c.status);

  async function run(fn) {
    setBusy(true); setError("");
    try {
      const r = await fn();
      // An officer loses access once a case leaves their department.
      if (r?.moved && role === "officer") return router.push("/officer/dashboard");
      setNote(""); setStatus(""); setCategory(""); setProof([]); setProgress([]); await reload();
    } catch (e) { setError(e.message); }
    setBusy(false);
  }
  const patch = (body) => run(() => api(`/api/complaints/${c._id}`, { method: "PATCH", body: { ...body, note } }));

  return (
    <>
      <section className="card space-y-2">
        <h2 className="h2">AI suggestion <span className="text-sm font-normal text-slate-600">(may be wrong; you decide)</span></h2>
        {!a && <p className="text-sm">{c.aiState === "PENDING" ? "Analysis pending. Reload in a moment, or run it again." : "No analysis yet."}</p>}
        {a?.error && <p className="text-sm">AI unavailable: {a.error}. Review manually.</p>}
        {a?.suggestedCategory && <p className="text-sm">Suggested: <strong>{categories.name(a.suggestedCategory)}</strong> · confidence {Math.round(a.confidence * 100)}%{(a.confidence < 0.7 || a.imageUnclear) && " · uncertain, please verify"}<br />{a.evidence}<br /><span className="text-slate-500">{a.model} · {when(a.createdAt)}</span></p>}
        <p className="text-sm">Routing: {c.routingNote}</p>
        {a?.integrityFlags.length > 0 && <ul className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{a.integrityFlags.map((f) => <li key={f}>{f}</li>)}<li className="mt-1 text-xs">These signals can be wrong and do not show a complaint is false.</li></ul>}
        <h3 className="font-semibold">Possible duplicates</h3>
        {!a?.duplicateCandidates.length && <p className="text-sm">None found.</p>}
        <ul className="space-y-1 text-sm">
          {a?.duplicateCandidates.map((d) => (
            <li key={d.referenceNo} className="break-words">
              {d.accessible ? <Link className="text-blue-700 underline" href={`/${role}/complaints/${d.complaintId}`}>{d.referenceNo}: {d.title}</Link> : <span>{d.referenceNo} (another department)</span>}
              {" "}· {label(d.status)} · score {Math.round(d.score * 100)}% · {d.reasons.join(", ")}
            </li>
          ))}
        </ul>
        <button className="btn-alt" disabled={busy} onClick={() => run(() => api("/api/ai/analyze", { method: "POST", body: { complaintId: c._id } }))}>Run analysis again</button>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Actions</h2>
        <ErrorText>{error}</ErrorText>
        <label className="lbl">Note (visible to the citizen; required to reject, resolve, request information or return to triage)<textarea className="input" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {!closed && (
          <div className="space-y-2 rounded-lg bg-sky-50 p-3">
            <p className="text-sm font-semibold text-sky-900">Progress photos (optional, 1 to 4)</p>
            <ImageUploader images={progress} setImages={setProgress} setBusy={setBusy} />
            <button type="button" className="btn-alt" disabled={busy || progress.length === 0} onClick={() => run(() => api(`/api/complaints/${c._id}`, { method: "PATCH", body: { action: "progress", note, images: progress.map((i) => i.id) } }))}>Add progress photos</button>
          </div>
        )}
        {status === "RESOLVED" && (
          <div className="space-y-2 rounded-lg bg-green-50 p-3">
            <p className="text-sm font-semibold text-green-900">Photos of the completed work (required, 1 to 4)</p>
            <ImageUploader images={proof} setImages={setProof} setBusy={setBusy} />
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2">
          {allowed.length > 0 && <>
            <label className="lbl">New status<select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Choose…</option>{allowed.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
            <button className="btn" disabled={busy || !status || (status === "RESOLVED" && proof.length === 0)} onClick={() => patch({ action: "status", status, ...(status === "RESOLVED" && { images: proof.map((i) => i.id) }) })}>Update status</button>
          </>}
          {!closed && <button className="btn-alt" disabled={busy} onClick={() => patch({ action: "comment" })}>Post update only</button>}
          {!closed && role === "officer" && !c.officerId && <button className="btn-alt" disabled={busy} onClick={() => patch({ action: "claim" })}>Take this case</button>}
          {!closed && c.departmentId && <button className="btn-alt" disabled={busy} onClick={() => patch({ action: "triage" })}>Return to triage</button>}
        </div>
        {!closed && (
          <div className="flex flex-wrap items-end gap-2">
            <label className="lbl">Correct category (re-routes the case)<select className="input" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Choose…</option>{categories.list.map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}</select></label>
            <button className="btn-alt" disabled={busy || !category} onClick={() => patch({ action: "category", category })}>Apply</button>
          </div>
        )}
      </section>
      {role === "admin" && !closed && <AssignBox complaint={c} run={run} busy={busy} />}
    </>
  );
}

function AssignBox({ complaint, run, busy }) {
  const deps = useApi("/api/admin/departments").data?.departments || [];
  const users = useApi("/api/admin/users").data?.users || [];
  const [departmentId, setDep] = useState("");
  const [officerId, setOfficer] = useState("");
  return (
    <section className="card flex flex-wrap items-end gap-2">
      <h2 className="h2 w-full">Assign or reassign</h2>
      <label className="lbl">Department<select className="input" value={departmentId} onChange={(e) => { setDep(e.target.value); setOfficer(""); }}><option value="">Choose…</option>{deps.filter((d) => d.active).map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}</select></label>
      <label className="lbl">Officer (optional)<select className="input" value={officerId} onChange={(e) => setOfficer(e.target.value)}><option value="">Any officer</option>{users.filter((u) => u.role === "officer" && u.active && u.departmentId === departmentId).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></label>
      <button className="btn" disabled={busy || !departmentId} onClick={() => run(() => api("/api/officer/assign", { method: "PATCH", body: { complaintId: complaint._id, departmentId, officerId: officerId || null } }))}>Assign</button>
    </section>
  );
}
