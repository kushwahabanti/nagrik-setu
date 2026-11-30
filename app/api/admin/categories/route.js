import { route, readJson, str, fail } from "@/lib/api";
import { Category } from "@/models/misc";
import { listCategories } from "@/services/categories";

export const GET = route({ roles: ["admin"] }, async () => ({ categories: await listCategories(true) }));
export const POST = route({ roles: ["admin"] }, async ({ req }) => {
  await listCategories();
  const b = await readJson(req);
  const code = str(b.code, "Code", { min: 2, max: 40 }).toUpperCase();
  if (!/^[A-Z0-9_]+$/.test(code)) fail(400, "Code may use A-Z, 0-9 and _ only");
  return { category: await Category.create({ code, label: str(b.label, "Label", { min: 2, max: 80 }) }) };
});
export const PATCH = route({ roles: ["admin"] }, async ({ req }) => {
  const b = await readJson(req);
  if (b.code === "OTHER") fail(400, "OTHER is required for triage and cannot be changed");
  if (typeof b.active !== "boolean") fail(400, "active must be true or false");
  const category = await Category.findOneAndUpdate({ code: str(b.code, "Code", { max: 40 }) }, { active: b.active }, { returnDocument: "after" });
  if (!category) fail(404, "Category not found");
  return { category };
});
