"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = {
  citizen: [["/citizen/dashboard", "My complaints"], ["/citizen/submit", "New complaint"]],
  officer: [["/officer/dashboard", "Department queue"]],
  admin: [["/admin/dashboard", "Admin dashboard"]],
};
export default function Sidebar({ role }) {
  const path = usePathname();
  return (
    <nav aria-label="Section" className="mb-4 flex gap-2 overflow-x-auto md:w-48 md:flex-none md:flex-col">
      {LINKS[role].map(([href, text]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${path === href ? "bg-blue-100 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}>{text}</Link>
      ))}
    </nav>
  );
}
