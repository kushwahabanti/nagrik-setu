"use client";
import { useCallback, useEffect, useState } from "react";
import { label } from "@/lib/constants";

export async function api(url, { method = "GET", body } = {}) {
  const res = await fetch(url, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
export function useApi(url) {
  const [state, setState] = useState({ data: null, error: "" });
  const reload = useCallback(() => api(url).then((data) => setState({ data, error: "" })).catch((e) => setState((s) => ({ ...s, error: e.message }))), [url]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}
export function ErrorText({ children }) {
  return children ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{children}</p> : null;
}
const COLORS = { SUBMITTED: "bg-slate-200 text-slate-800", UNDER_REVIEW: "bg-violet-100 text-violet-900", ASSIGNED: "bg-sky-100 text-sky-900", IN_PROGRESS: "bg-blue-100 text-blue-900", AWAITING_CITIZEN: "bg-amber-100 text-amber-900", RESOLVED: "bg-green-100 text-green-900", REOPENED: "bg-orange-100 text-orange-900", CLOSED: "bg-slate-700 text-white", REJECTED: "bg-red-100 text-red-900" };
export function StatusBadge({ status }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORS[status] || ""}`}>{label(status)}</span>;
}
export const when = (d) => new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
export function useCategories() {
  const { data } = useApi("/api/categories");
  const list = data?.categories || [];
  return { list, name: (code) => list.find((c) => c.code === code)?.label || (code ? label(code) : "Not set") };
}
