"use client";
import { useState } from "react";
import { api, ErrorText } from "./client";
import { REOPEN_DAYS } from "@/lib/constants";

export default function CitizenActions({ complaint: c, reload }) {
  const [note, setNote] = useState("");
  const [rating, setRating] = useState(5);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canAdd = !["CLOSED", "REJECTED", "RESOLVED"].includes(c.status);
  const expired = c.resolvedAt && Date.now() - new Date(c.resolvedAt) > REOPEN_DAYS * 86400000;
  const canReopen = (["RESOLVED", "CLOSED"].includes(c.status) && !expired) || (c.status === "REJECTED" && !c.appealUsed);
  if (!canAdd && !canReopen && c.status !== "RESOLVED") return null;
  async function act(action) {
    setBusy(true); setError("");
    try { await api(`/api/complaints/${c._id}`, { method: "PATCH", body: { action, note, rating: Number(rating) } }); setNote(""); await reload(); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }
  return (
    <section className="card space-y-3">
      <h2 className="h2">{c.status === "AWAITING_CITIZEN" ? "The officer needs more information" : "Your actions"}</h2>
      <label className="lbl">{canAdd ? "Add details" : c.status === "REJECTED" ? "Reason for appeal" : "Comment or reason for reopening"}<textarea className="input" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {c.status === "RESOLVED" && <label className="lbl">Rating<select className="input" value={rating} onChange={(e) => setRating(e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}</select></label>}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-2">
        {canAdd && <button className="btn" disabled={busy} onClick={() => act("add_details")}>Send details</button>}
        {c.status === "RESOLVED" && <button className="btn" disabled={busy} onClick={() => act("feedback")}>Accept and close</button>}
        {canReopen && <button className="btn-alt" disabled={busy} onClick={() => act("reopen")}>{c.status === "REJECTED" ? "Appeal rejection" : "Request reopening"}</button>}
      </div>
    </section>
  );
}
