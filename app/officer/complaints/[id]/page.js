"use client";
import ComplaintDetail from "@/components/ComplaintDetail";
import StaffPanel from "@/components/StaffPanel";

export default function OfficerComplaintPage() {
  return <ComplaintDetail>{(data, reload, categories) => <StaffPanel data={data} reload={reload} categories={categories} role="officer" />}</ComplaintDetail>;
}
