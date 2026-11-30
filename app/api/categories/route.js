import { route } from "@/lib/api";
import { listCategories } from "@/services/categories";
export const GET = route({}, async () => ({ categories: (await listCategories()).map(({ code, label }) => ({ code, label })) }));
