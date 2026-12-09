"use client";
import { useState } from "react";
import { api, ErrorText, StatusBadge, when } from "@/components/client";
import { label } from "@/lib/constants";

export default function TrackPage() {
  const [ref, setRef] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(e) {
    e.preventDefault();
    setBusy(true); setError(""); setData(null);
    try { setData(await api(`/api/track?ref=${encodeURIComponent(ref.trim())}`)); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="h1">Track your complaint</h1>
      <p className="text-sm text-slate-600">Enter the reference number from your complaint, for example GRV-2026-000123. No sign-in needed.</p>
      <form onSubmit={search} className="card flex flex-wrap items-end gap-2">
        <label className="lbl flex-1">Reference number<input className="input" required maxLength={30} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="GRV-2026-000123" /></label>
        <button className="btn" disabled={busy}>{busy ? "Searching…" : "Track"}</button>
      </form>
      <ErrorText>{error}</ErrorText>
      {data && (
        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-sm">{data.referenceNo}</span><StatusBadge status={data.status} /></div>
          <h2 className="h2 break-words">{data.title}</h2>
          <p className="text-sm text-slate-600">{data.category} · {data.department} · Submitted {when(data.createdAt)}</p>
          {data.resolvedAt && <p className="text-sm">Resolved on {when(data.resolvedAt)}</p>}
          <ol className="space-y-2 border-l-2 border-blue-200 pl-4">
            {data.timeline.map((t, i) => <li key={i} className="text-sm"><span className="font-semibold">{label(t.status)}</span> · {when(t.at)}</li>)}
          </ol>
        </section>
      )}
    </div>
  );
}
