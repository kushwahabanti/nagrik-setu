import Sidebar from "@/components/Sidebar";
import { requirePage } from "@/lib/auth";

export default async function CitizenLayout({ children }) {
  await requirePage("citizen");
  return (
    <div className="gap-6 md:flex">
      <Sidebar role="citizen" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
