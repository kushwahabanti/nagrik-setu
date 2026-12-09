import Link from "next/link";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getUser().catch(() => null);
  const submit = !user ? "/register" : user.role === "citizen" ? "/citizen/submit" : `/${user.role}/dashboard`;
  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-blue-900 px-6 py-12 text-white">
        <h1 className="max-w-2xl text-3xl font-bold sm:text-4xl">Report a public issue and follow it until it is resolved</h1>
        <p className="mt-3 max-w-xl text-blue-100">Add photos and a map location. Your complaint goes to the responsible department, and you can track every update.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={submit} className="btn-alt">{user && user.role !== "citizen" ? "Open dashboard" : "Submit a complaint"}</Link>
          <Link href="/track" className="btn-alt">Track a complaint</Link>
          {!user && <Link href="/login" className="btn">Sign in</Link>}
        </div>
      </section>
      <ol className="grid gap-4 sm:grid-cols-3">
        {[["1. Report", "Describe the issue, add photos and mark the place."], ["2. Review", "Department staff check it. AI suggestions help them but never decide."], ["3. Resolve", "Get updates, give feedback, or ask to reopen."]].map(([t, d]) => (
          <li key={t} className="card"><h2 className="h2">{t}</h2><p className="text-sm text-slate-600">{d}</p></li>
        ))}
      </ol>
      <section className="card text-sm text-slate-600">
        <h2 className="h2 text-slate-900">Why we collect photos and location</h2>
        <p>They help staff find the problem and send it to the right department. Only you, the assigned department and portal administrators can see your complaint, photos, precise location and contact details. Photos may contain hidden location data, so avoid uploading anything you do not want staff to see. Photos and text may be sent to an AI service (Google Gemini) to suggest a category. This is a student project: retention and deletion rules must be defined before real-world use.</p>
      </section>
    </div>
  );
}
