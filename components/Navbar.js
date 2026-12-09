"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { api, when } from "./client";

export default function Navbar({ user }) {
  const [n, setN] = useState({ notifications: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => {
    setOpen(false);
    if (!user) return;
    const load = () => api("/api/notifications").then(setN).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [user?.id, path]);

  async function toggle() {
    setOpen(!open);
    if (!open && n.unread) { await api("/api/notifications", { method: "PATCH" }).catch(() => {}); setN((x) => ({ ...x, unread: 0 })); }
  }
  async function logout() { await api("/api/auth/logout", { method: "POST" }); window.location.assign("/"); }

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-lg font-bold text-blue-900">Nagrik Setu</Link>
        {user ? (
          <div className="flex items-center gap-2">
            <Link href={`/${user.role}/dashboard`} className="btn-alt">Dashboard</Link>
            <Link href="/profile" className="btn-alt">Profile</Link>
            <button onClick={toggle} className="btn-alt" aria-expanded={open} aria-label={`Notifications, ${n.unread} unread`}>🔔{n.unread > 0 && <span className="ml-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{n.unread}</span>}</button>
            <button onClick={logout} className="btn-alt">Sign out</button>
          </div>
        ) : (
          <div className="flex gap-2"><Link href="/login" className="btn-alt">Sign in</Link><Link href="/register" className="btn">Register</Link></div>
        )}
        {open && user && (
          <ul className="card absolute right-4 top-full z-50 max-h-96 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto">
            {n.notifications.length === 0 && <li className="text-sm text-slate-600">No notifications yet.</li>}
            {n.notifications.map((x) => (
              <li key={x._id} className="border-b border-slate-100 py-2 text-sm last:border-0">
                <Link href={`/${user.role}/${user.role === "admin" ? "dashboard" : `complaints/${x.complaintId}`}`}>{x.message}<span className="block text-xs text-slate-500">{when(x.createdAt)}</span></Link>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </header>
  );
}
