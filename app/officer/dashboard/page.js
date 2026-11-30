import ComplaintList from "@/components/ComplaintList";
import { requirePage } from "@/lib/auth";

export default async function OfficerDashboard() {
  const user = await requirePage("officer");
  return (
    <div className="space-y-4">
      <h1 className="h1">Department queue</h1>
      {!user.departmentId && <p className="card">You have no department yet. Ask an admin to assign one.</p>}
      <ComplaintList base="/officer/complaints" staff="officer" />
    </div>
  );
}
