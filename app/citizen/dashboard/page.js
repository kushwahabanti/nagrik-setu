import Link from "next/link";
import ComplaintList from "@/components/ComplaintList";

export default function CitizenDashboard() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="h1">My complaints</h1><Link href="/citizen/submit" className="btn">New complaint</Link></div>
      <ComplaintList base="/citizen/complaints" />
    </div>
  );
}
