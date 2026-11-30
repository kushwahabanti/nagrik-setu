import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { dbConnect } from "./mongodb.js";
import { getUser } from "./auth.js";
import { RateLimit } from "../models/misc.js";

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new ApiError(status, message); };

// Wraps a Route Handler: DB, CSRF origin check, auth/role check and safe errors.
export function route({ roles, public: isPublic = false } = {}, fn) {
  return async (req, ctx) => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) {
        const origin = req.headers.get("origin");
        if (origin && new URL(origin).host !== req.headers.get("host")) fail(403, "Cross-site request blocked");
      }
      await dbConnect();
      const user = await getUser();
      if (!isPublic && !user) fail(401, "Please sign in");
      if (roles && !roles.includes(user?.role)) fail(403, "You do not have access to this");
      const params = ctx?.params ? await ctx.params : {};
      const out = await fn({ req, user, params });
      return out instanceof Response ? out : NextResponse.json(out);
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e?.code === 11000) return NextResponse.json({ error: "That value already exists" }, { status: 409 });
      if (e?.name === "VersionError") return NextResponse.json({ error: "This record changed meanwhile. Reload and try again." }, { status: 409 });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

export async function readJson(req) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) fail(400, "Invalid request body");
  return body;
}
export function str(v, name, { min = 0, max = 500 } = {}) {
  if (v == null) v = "";
  if (typeof v !== "string") fail(400, `${name} must be text`);
  v = v.trim();
  if (v.length < min) fail(400, `${name} must be at least ${min} characters`);
  if (v.length > max) fail(400, `${name} must be at most ${max} characters`);
  return v;
}
export function objectId(v, name = "id") {
  if (typeof v !== "string" || !mongoose.isValidObjectId(v) || v.length !== 24) fail(400, `Invalid ${name}`);
  return v;
}
export const clientIp = (req) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

// Fixed-window limiter stored in MongoDB, so it also works across serverless instances.
export async function rateLimit(key, max, windowSec) {
  if (process.env.DISABLE_RATE_LIMIT === "1" && process.env.NODE_ENV !== "production") return;
  const slot = Math.floor(Date.now() / (windowSec * 1000));
  const doc = await RateLimit.findOneAndUpdate(
    { _id: `${key}:${slot}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((slot + 1) * windowSec * 1000) } },
    { upsert: true, returnDocument: "after" },
  );
  if (doc.count > max) fail(429, "Too many requests. Please wait and try again.");
}
