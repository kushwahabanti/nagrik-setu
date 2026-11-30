import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { redirect } from "next/navigation";
import { dbConnect } from "./mongodb.js";
import User from "../models/User.js";

const COOKIE = "session";
function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return new TextEncoder().encode(s);
}
export async function createSession(userId) {
  const token = await new SignJWT({ uid: String(userId) }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 86400 });
}
export async function destroySession() { (await cookies()).delete(COOKIE); }

// Role and department are always read from the database, never trusted from the browser or token.
export async function getUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let uid;
  try { uid = (await jwtVerify(token, secret(), { algorithms: ["HS256"] })).payload.uid; } catch { return null; }
  await dbConnect();
  const u = await User.findById(uid).lean();
  if (!u || !u.active) return null;
  return { id: String(u._id), name: u.name, email: u.email, role: u.role, departmentId: u.departmentId ? String(u.departmentId) : null };
}
export async function requirePage(role) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect(`/${user.role}/dashboard`);
  return user;
}
