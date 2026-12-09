import ComplaintList from "@/components/ComplaintList";
import { requirePage } from "@/lib/auth";
import Department from "@/models/Department";

export default async function OfficerDashboard() {
  const user = await requirePage("officer");
  const dept = user.departmentId ? await Department.findById(user.departmentId, "name").lean() : null;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="h1">{dept ? `${dept.name} queue` : "Department queue"}</h1>
        {dept && <p className="text-sm text-slate-600">Complaints assigned to your department.</p>}
      </div>
      {!user.departmentId && <p className="card">You have no department yet. Ask an admin to assign one.</p>}
      <ComplaintList base="/officer/complaints" staff="officer" />
    </div>
  );
}