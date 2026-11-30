import { route, readJson, str, objectId, fail } from "@/lib/api";
import Department from "@/models/Department";
import { listCategories } from "@/services/categories";

async function parse(b) {
  const codes = (await listCategories(true)).map((c) => c.code);
  const out = { name: str(b.name, "Name", { min: 3, max: 100 }), coversAll: b.coversAll === true, active: b.active !== false };
  if (!Array.isArray(b.categories) || !b.categories.every((c) => codes.includes(c))) fail(400, "Choose valid categories");
  out.categories = [...new Set(b.categories)];
  if (!Array.isArray(b.serviceAreas) || b.serviceAreas.length > 50) fail(400, "Invalid service areas");
  out.serviceAreas = b.serviceAreas.map((a) => {
    const lat = a?.lat, lng = a?.lng, radiusKm = a?.radiusKm;
    if (![lat, lng, radiusKm].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || radiusKm <= 0 || radiusKm > 500) fail(400, "Each area needs a valid latitude, longitude and radius (up to 500 km)");
    return { name: str(a.name, "Area name", { min: 1, max: 80 }), lat, lng, radiusKm };
  });
  return out;
}
export const GET = route({ roles: ["admin"] }, async () => ({ departments: await Department.find().sort({ name: 1 }).lean() }));
export const POST = route({ roles: ["admin"] }, async ({ req }) => ({ department: await Department.create(await parse(await readJson(req))) }));
export const PATCH = route({ roles: ["admin"] }, async ({ req }) => {
  const b = await readJson(req);
  const department = await Department.findByIdAndUpdate(objectId(b.id), await parse(b), { returnDocument: "after" });
  if (!department) fail(404, "Department not found");
  return { department };
});
