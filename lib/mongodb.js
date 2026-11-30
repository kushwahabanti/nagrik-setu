import mongoose from "mongoose";

export async function dbConnect() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
  globalThis._db ??= mongoose.connect(process.env.MONGODB_URI).catch((e) => {
    globalThis._db = undefined;
    throw e;
  });
  return globalThis._db;
}
