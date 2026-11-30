import Sidebar from "@/components/Sidebar";
import { requirePage } from "@/lib/auth";

export default async function OfficerLayout({ children }) {
  await requirePage("officer");
  return (
    <div className="gap-6 md:flex">
      <Sidebar role="officer" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
