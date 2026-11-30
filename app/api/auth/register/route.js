import bcrypt from "bcryptjs";
import { route, readJson, str, fail, rateLimit, clientIp } from "@/lib/api";
import { createSession } from "@/lib/auth";
import User from "@/models/User";

export const POST = route({ public: true }, async ({ req }) => {
  await rateLimit(`register:${clientIp(req)}`, 10, 3600);
  const b = await readJson(req);
  const name = str(b.name, "Name", { min: 2, max: 80 });
  const email = str(b.email, "Email", { max: 200 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Enter a valid email");
  const mobile = str(b.mobile, "Mobile", { max: 15 });
  if (mobile && !/^\+?\d{10,14}$/.test(mobile)) fail(400, "Enter a valid mobile number");
  if (typeof b.password !== "string" || b.password.length < 8 || Buffer.byteLength(b.password) > 72) fail(400, "Password must be 8-72 characters");
  if (await User.exists({ email })) fail(409, "An account with this email already exists");
  // Role is never taken from the request: public sign-up always creates a citizen.
  const user = await User.create({ name, email, mobile, passwordHash: await bcrypt.hash(b.password, 12), role: "citizen" });
  await createSession(user._id);
  return { role: user.role };
});
