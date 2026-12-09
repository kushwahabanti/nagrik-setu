"use client";
import { useState } from "react";
import { api, useApi, ErrorText, when } from "./client";
import { label } from "@/lib/constants";

function Info({ k, v }) {
  return <div><dt className="text-slate-600">{k}</dt><dd className="break-all font-semibold">{v}</dd></div>;
}

function DetailsForm({ initial, onSaved }) {
  const [f, setF] = useState({ name: initial.name, mobile: initial.mobile });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setErr(""); setOk(""); setBusy(true);
    try { await api("/api/profile", { method: "PATCH", body: { action: "details", ...f } }); setOk("Profile updated."); onSaved(); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <form onSubmit={save} className="card space-y-3">
      <h2 className="h2">Personal details</h2>
      <label className="lbl">Name<input className="input" required minLength={2} maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="lbl">Mobile (optional)<input className="input" maxLength={15} placeholder="+919876543210" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></label>
      <ErrorText>{err}</ErrorText>
      {ok && <p className="text-sm text-green-800">{ok}</p>}
      <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save details"}</button>
    </form>
  );
}

function PasswordForm() {
  const empty = { current: "", password: "", confirm: "" };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setErr(""); setOk("");
    if (f.password !== f.confirm) return setErr("New passwords do not match");
    setBusy(true);
    try {
      await api("/api/profile", { method: "PATCH", body: { action: "password", current: f.current, password: f.password } });
      setF(empty); setOk("Password changed.");
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <form onSubmit={save} className="card space-y-3">
      <h2 className="h2">Change password</h2>
      <label className="lbl">Current password<input type="password" className="input" required autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></label>
      <label className="lbl">New password (8 to 72 characters)<input type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
      <label className="lbl">Confirm new password<input type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></label>
      <ErrorText>{err}</ErrorText>
      {ok && <p className="text-sm text-green-800">{ok}</p>}
      <button className="btn" disabled={busy}>{busy ? "Changing…" : "Change password"}</button>
    </form>
  );
}

export default function ProfileForm() {
  const { data, error, reload } = useApi("/api/profile");
  if (!data) return error ? <ErrorText>{error}</ErrorText> : <p>Loading…</p>;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="h1">My profile</h1>
      <dl className="card grid gap-3 text-sm sm:grid-cols-2">
        <Info k="Role" v={label(data.role)} />
        <Info k="Email" v={data.email} />
        {data.role !== "citizen" && <Info k="Department" v={data.department || "Not assigned"} />}
        <Info k="Member since" v={when(data.createdAt)} />
      </dl>
      <DetailsForm key={data.name + data.mobile} initial={data} onSaved={reload} />
      <PasswordForm />
    </div>
  );
}
