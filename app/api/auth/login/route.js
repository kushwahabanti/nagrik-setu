import bcrypt from "bcryptjs";
import { route, readJson, str, fail, rateLimit, clientIp } from "@/lib/api";
import { createSession } from "@/lib/auth";
import User from "@/models/User";

const DUMMY = bcrypt.hashSync("not-a-real-password", 12); // keeps timing equal for unknown emails

export const POST = route({ public: true }, async ({ req }) => {
  const b = await readJson(req);
  const email = str(b.email, "Email", { min: 3, max: 200 }).toLowerCase();
  await rateLimit(`login-ip:${clientIp(req)}`, 30, 900);
  await rateLimit(`login:${clientIp(req)}:${email}`, 8, 900);
  const user = await User.findOne({ email }).select("+passwordHash");
  const ok = await bcrypt.compare(String(b.password || ""), user?.passwordHash || DUMMY);
  if (!user || !ok || !user.active) fail(401, "Wrong email or password");
  await createSession(user._id);
  return { role: user.role };
});
