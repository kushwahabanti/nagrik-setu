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
