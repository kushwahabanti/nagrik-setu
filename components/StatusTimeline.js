import { label } from "@/lib/constants";
import { when } from "./client";

export default function StatusTimeline({ history }) {
  return (
    <ol className="space-y-3 border-l-2 border-blue-200 pl-4">
      {history.map((h) => (
        <li key={h._id}>
          <p className="text-sm font-semibold">{h.oldStatus === h.newStatus ? "Update" : label(h.newStatus)}</p>
          {h.note && <p className="whitespace-pre-wrap break-words text-sm">{h.note}</p>}
          <p className="text-xs text-slate-500">{h.actorId ? `${h.actorId.name} (${h.actorRole})` : "System"} · {when(h.timestamp)}</p>
        </li>
      ))}
    </ol>
  );
}
