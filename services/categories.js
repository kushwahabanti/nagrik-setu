import { Category } from "../models/misc.js";
import { DEFAULT_CATEGORIES } from "../lib/constants.js";

export async function listCategories(all = false) {
  if (!(await Category.exists({}))) {
    await Category.bulkWrite(DEFAULT_CATEGORIES.map(([code, label]) => ({ updateOne: { filter: { code }, update: { $setOnInsert: { code, label, active: true } }, upsert: true } })));
  }
  return Category.find(all ? {} : { active: true }).sort({ createdAt: 1, code: 1 }).lean();
}
