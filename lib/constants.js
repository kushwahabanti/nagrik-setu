export const STATUSES = ["SUBMITTED","UNDER_REVIEW","ASSIGNED","IN_PROGRESS","AWAITING_CITIZEN","RESOLVED","REOPENED","CLOSED","REJECTED"];
export const label = (s) => (s || "").toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export const ROLES = ["citizen", "officer", "admin"];

// Status changes staff may make. CLOSED is admin-only (citizens close by giving feedback).
export const STAFF_TRANSITIONS = {
  SUBMITTED: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["ASSIGNED", "IN_PROGRESS", "AWAITING_CITIZEN", "REJECTED"],
  ASSIGNED: ["UNDER_REVIEW", "IN_PROGRESS", "AWAITING_CITIZEN", "REJECTED"],
  IN_PROGRESS: ["AWAITING_CITIZEN", "RESOLVED", "REJECTED"],
  AWAITING_CITIZEN: ["UNDER_REVIEW", "IN_PROGRESS", "REJECTED"],
  REOPENED: ["UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS", "REJECTED"],
  RESOLVED: ["IN_PROGRESS", "CLOSED"],
  CLOSED: [],
  REJECTED: [],
};
export const NOTE_REQUIRED = ["REJECTED", "AWAITING_CITIZEN", "RESOLVED"];
export const REOPEN_DAYS = 30;
export const MAX_IMAGES = 4;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // stays under Vercel's request body limit

export const DEFAULT_CATEGORIES = [
  ["ROAD_DAMAGE", "Road damage / pothole"],
  ["GARBAGE", "Garbage / sanitation"],
  ["WATER_LEAKAGE", "Water leakage"],
  ["STREETLIGHT", "Streetlight"],
  ["DRAINAGE", "Drainage / sewer"],
  ["OTHER", "Other"],
];

// SLA: days allowed to resolve a complaint. Custom categories use OTHER's limit.
export const SLA_DAYS = { ROAD_DAMAGE: 7, GARBAGE: 2, WATER_LEAKAGE: 2, STREETLIGHT: 5, DRAINAGE: 7, OTHER: 14 };
export const CLOSED_STATUSES = ["RESOLVED", "CLOSED", "REJECTED"];
export const slaDueAt = (createdAt, code) => new Date(new Date(createdAt).getTime() + (SLA_DAYS[code] ?? SLA_DAYS.OTHER) * 86400000);
// Mongo query for open complaints past their SLA (works for missing or custom categories too).
export const overdueQuery = () => {
  const now = Date.now(), cutoff = (d) => new Date(now - d * 86400000);
  const known = Object.keys(SLA_DAYS).filter((c) => c !== "OTHER");
  return {
    status: { $nin: CLOSED_STATUSES },
    $or: [
      ...known.map((code) => ({ category: code, createdAt: { $lt: cutoff(SLA_DAYS[code]) } })),
      { category: { $nin: known }, createdAt: { $lt: cutoff(SLA_DAYS.OTHER) } },
    ],
  };
};
