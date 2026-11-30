"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ComplaintDetail from "@/components/ComplaintDetail";
import CitizenActions from "@/components/CitizenActions";

function Created() {
  const ref = useSearchParams().get("created");
  return ref ? <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-green-900">Complaint submitted. Your reference number is <strong>{ref}</strong>.</p> : null;
}
export default function CitizenComplaintPage() {
  return (
    <>
      <Suspense><Created /></Suspense>
      <ComplaintDetail>{(data, reload) => <CitizenActions complaint={data.complaint} reload={reload} />}</ComplaintDetail>
    </>
  );
}
