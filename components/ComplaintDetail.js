"use client";
import { useParams } from "next/navigation";
import { slaDueAt } from "@/lib/constants";
import { useApi, useCategories, ErrorText, StatusBadge, when } from "./client";
import MapPicker from "./MapPicker";
import StatusTimeline from "./StatusTimeline";

// Shared layout; the role-specific panel is passed in as children(data, reload).
export default function ComplaintDetail({ children }) {
  const { id } = useParams();
  const { data, error, reload } = useApi(`/api/complaints/${id}`);
  const categories = useCategories();
  if (!data) return error ? <ErrorText>{error}</ErrorText> : <p>Loading…</p>;
  const c = data.complaint;
  const point = c.location?.coordinates ? { lat: c.location.coordinates[1], lng: c.location.coordinates[0] } : null;
  return (
    <div className="space-y-4">
      <ErrorText>{error}</ErrorText>
      <section className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-sm">{c.referenceNo}</span><StatusBadge status={c.status} /></div>
        <h1 className="h1 break-words">{c.title}</h1>
        <p className="whitespace-pre-wrap break-words">{c.description}</p>
        <p className="text-sm text-slate-600">{categories.name(c.category)} · {c.departmentId?.name || "Awaiting triage"} · Officer: {c.officerId?.name || "not yet assigned"} · Submitted {when(c.createdAt)}</p>
        {c.citizenId?.name && <p className="text-sm">Citizen: {c.citizenId.name} · {c.citizenId.email} {c.citizenId.mobile && `· ${c.citizenId.mobile}`}</p>}
        {!["RESOLVED", "CLOSED", "REJECTED"].includes(c.status) && (
          <p className={`text-sm font-semibold ${new Date() > slaDueAt(c.createdAt, c.category) ? "text-red-700" : ""}`}>
            {new Date() > slaDueAt(c.createdAt, c.category) ? "Overdue since: " : "Due by: "}{when(slaDueAt(c.createdAt, c.category))}
          </p>
        )}
        {c.feedback?.rating && <p className="text-sm">Citizen feedback: {c.feedback.rating}/5 {c.feedback.comment}</p>}
        {c.images.length > 0 && <div className="flex flex-wrap gap-3">{c.images.map((img, i) => <a key={img} href={`/api/images/${img}`} target="_blank" rel="noreferrer"><img src={`/api/images/${img}`} alt={`Evidence photo ${i + 1}`} className="h-36 rounded-lg border object-cover" /></a>)}</div>}
        {c.progressImages?.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Progress photos</p>
            <div className="flex flex-wrap gap-3">{c.progressImages.map((img, i) => <a key={img} href={`/api/images/${img}`} target="_blank" rel="noreferrer"><img src={`/api/images/${img}`} alt={`Progress photo ${i + 1}`} className="h-36 rounded-lg border object-cover" /></a>)}</div>
          </div>
        )}
        {c.resolutionImages?.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Work done photos</p>
            <div className="flex flex-wrap gap-3">{c.resolutionImages.map((img, i) => <a key={img} href={`/api/images/${img}`} target="_blank" rel="noreferrer"><img src={`/api/images/${img}`} alt={`Work done photo ${i + 1}`} className="h-36 rounded-lg border object-cover" /></a>)}</div>
          </div>
        )}
        {c.address && <p className="text-sm break-words">Address: {c.address}</p>}
        {point ? <MapPicker value={point} /> : <p className="text-sm text-slate-600">No map location provided.</p>}
      </section>
      {children(data, reload, categories)}
      <section className="card"><h2 className="h2">Timeline</h2><StatusTimeline history={data.history} /></section>
    </div>
  );
}
