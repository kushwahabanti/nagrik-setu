import { route } from "@/lib/api";
export const GET = route({ public: true }, async ({ user }) => ({ user }));
