import Department from "../models/Department.js";
import { distanceKm } from "./geo.js";

// Pure rule: category + jurisdiction -> exactly one department, otherwise manual triage.
export function chooseDepartment(departments, category, coords) {
  const triage = (reason) => ({ departmentId: null, reason: `Manual triage: ${reason}` });
  if (!category || category === "OTHER") return triage("category is missing or uncertain");
  if (!coords) return triage("no location");
  const [lng, lat] = coords;
  const candidates = departments.filter((d) => d.active && d.categories.includes(category));
  const local = candidates.filter((d) => d.serviceAreas.some((a) => distanceKm(lat, lng, a.lat, a.lng) <= a.radiusKm));
  const matches = local.length ? local : candidates.filter((d) => d.coversAll);
  if (!matches.length) return triage("no department covers this category and area");
  if (matches.length > 1) return triage(`several departments match (${matches.map((d) => d.name).join(", ")})`);
  return { departmentId: matches[0]._id, reason: `Routed to ${matches[0].name} by category and ${local.length ? "service area" : "citywide coverage"}` };
}
export async function routeComplaint(category, coords) {
  return chooseDepartment(await Department.find({ active: true }).lean(), category, coords);
}
