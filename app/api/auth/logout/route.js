import { route } from "@/lib/api";
import { destroySession } from "@/lib/auth";
export const POST = route({ public: true }, async () => { await destroySession(); return { ok: true }; });
