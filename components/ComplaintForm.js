"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ErrorText, useCategories } from "./client";
import ImageUploader from "./ImageUploader";
import MapPicker from "./MapPicker";

export default function ComplaintForm() {
  const router = useRouter();
  const categories = useCategories();
  const [f, setF] = useState({ title: "", description: "", category: "", address: "" });
  const [images, setImages] = useState([]);
  const [location, setLocation] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit() {
    setBusy(true); setError("");
    try {
      const r = await api("/api/complaints", { method: "POST", body: { ...f, location, images: images.map((i) => i.id) } });
      router.push(`/citizen/complaints/${r.id}?created=${r.referenceNo}`);
    } catch (e) { setError(e.message); setBusy(false); }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); setPreview(true); }} className="space-y-4">
      <fieldset disabled={preview} hidden={preview} className="card space-y-4">
        <label className="lbl">Title<input className="input" required minLength={5} maxLength={120} value={f.title} onChange={set("title")} /></label>
        <label className="lbl">Description<textarea className="input" rows={4} required minLength={10} maxLength={3000} value={f.description} onChange={set("description")} /></label>
        <label className="lbl">Category (optional)
          <select className="input" value={f.category} onChange={set("category")}>
            <option value="">Not sure</option>
            {categories.list.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>
        </label>
        <ImageUploader images={images} setImages={setImages} setBusy={setUploading} />
      </fieldset>
      <section className="card space-y-3" hidden={preview}>
        <h2 className="h2">Location</h2>
        <p className="text-sm text-slate-600">Used to find the issue and choose the department. Only you and authorised staff can see it.</p>
        <MapPicker value={location} onChange={setLocation} />
        <label className="lbl">Address or landmark (optional)<input className="input" maxLength={300} value={f.address} onChange={set("address")} /></label>
      </section>
      {preview && (
        <section className="card space-y-2">
          <h2 className="h2">Check before submitting</h2>
          <p className="font-semibold break-words">{f.title}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{f.description}</p>
          <p className="text-sm">Category: {f.category ? categories.name(f.category) : "Not sure"}</p>
          <p className="text-sm">Location: {location ? `${location.lat}, ${location.lng}` : "None (will go to manual triage)"} {f.address}</p>
          <div className="flex flex-wrap gap-2">{images.map((i) => <img key={i.id} src={i.preview} alt={i.name} className="h-24 rounded-lg" />)}</div>
        </section>
      )}
      <ErrorText>{error}</ErrorText>
      {preview ? (
        <div className="flex gap-2"><button type="button" className="btn" onClick={submit} disabled={busy}>{busy ? "Submitting…" : "Confirm and submit"}</button><button type="button" className="btn-alt" onClick={() => setPreview(false)} disabled={busy}>Edit</button></div>
      ) : <button className="btn" disabled={uploading}>{uploading ? "Uploading photos…" : "Preview"}</button>}
    </form>
  );
}
