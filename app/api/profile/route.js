import bcrypt from "bcryptjs";
import { route, readJson, str, fail, rateLimit } from "@/lib/api";
import User from "@/models/User";
import "@/models/Department";

// Any signed-in user (citizen, officer, admin) can view and edit their own profile.
export const GET = route({}, async ({ user }) => {
  const u = await User.findById(user.id, "name email mobile role departmentId createdAt").populate("departmentId", "name").lean();
  return {
    name: u.name, email: u.email, mobile: u.mobile || "", role: u.role,
    department: u.departmentId?.name || null, createdAt: u.createdAt,
  };
});

export const PATCH = route({}, async ({ req, user }) => {
  await rateLimit(`profile:${user.id}`, 30, 3600);
  const b = await readJson(req);

  // Role, email and department are not editable here; they are managed by the admin.
  if (b.action === "details") {
    const name = str(b.name, "Name", { min: 2, max: 80 });
    const mobile = str(b.mobile, "Mobile", { max: 15 });
    if (mobile && !/^\+?\d{10,14}$/.test(mobile)) fail(400, "Enter a valid mobile number");
    await User.updateOne({ _id: user.id }, { name, mobile });
    return { ok: true };
  }

  if (b.action === "password") {
    await rateLimit(`password:${user.id}`, 5, 900);
    if (typeof b.current !== "string" || typeof b.password !== "string") fail(400, "Fill in all password fields");
    if (b.password.length < 8 || Buffer.byteLength(b.password) > 72) fail(400, "Password must be 8-72 characters");
    const u = await User.findById(user.id, "+passwordHash");
    if (!u || !(await bcrypt.compare(b.current, u.passwordHash))) fail(400, "Current password is wrong");
    u.passwordHash = await bcrypt.hash(b.password, 12);
    await u.save();
    return { ok: true };
  }

  fail(400, "Unknown action");
});