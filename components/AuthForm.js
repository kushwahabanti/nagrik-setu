"use client";
import Link from "next/link";
import { useState } from "react";
import { api, ErrorText } from "./client";

export default function AuthForm({ mode }) {
  const reg = mode === "register";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const { role } = await api(`/api/auth/${mode}`, { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
      window.location.assign(`/${role}/dashboard`);
    } catch (err) { setError(err.message); setBusy(false); }
  }
  const field = (name, text, props) => <label className="lbl">{text}<input name={name} className="input" {...props} /></label>;
  return (
    <form onSubmit={submit} method="post" className="card mx-auto max-w-sm space-y-4">
      <h1 className="h1">{reg ? "Create citizen account" : "Sign in"}</h1>
      <ErrorText>{error}</ErrorText>
      {reg && field("name", "Full name", { required: true, minLength: 2, autoComplete: "name" })}
      {field("email", "Email", { type: "email", required: true, autoComplete: "email" })}
      {reg && field("mobile", "Mobile (optional)", { type: "tel", autoComplete: "tel" })}
      {field("password", reg ? "Password (at least 8 characters)" : "Password", { type: "password", required: true, minLength: reg ? 8 : 1, autoComplete: reg ? "new-password" : "current-password" })}
      <button className="btn w-full" disabled={busy}>{busy ? "Please wait…" : reg ? "Register" : "Sign in"}</button>
      <p className="text-sm">{reg ? <>Have an account? <Link className="text-blue-700 underline" href="/login">Sign in</Link></> : <>New here? <Link className="text-blue-700 underline" href="/register">Register</Link></>}</p>
    </form>
  );
}
