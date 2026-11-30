import Sidebar from "@/components/Sidebar";
import { requirePage } from "@/lib/auth";

export default async function AdminLayout({ children }) {
  await requirePage("admin");
  return (
    <div className="gap-6 md:flex">
      <Sidebar role="admin" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
