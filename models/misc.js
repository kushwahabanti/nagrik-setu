import mongoose from "mongoose";
const make = (name, def, extra) => {
  if (mongoose.models[name]) return mongoose.models[name];
  const s = new mongoose.Schema(def, { timestamps: true });
  extra?.(s);
  return mongoose.model(name, s);
};
export const Category = make("Category", {
  code: { type: String, required: true, unique: true },
  label: { type: String, required: true },
  active: { type: Boolean, default: true },
});
export const Notification = make("Notification", {
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  complaintId: mongoose.Schema.Types.ObjectId,
  message: String,
  read: { type: Boolean, default: false },
});
export const Counter = make("Counter", { _id: String, seq: Number });
export const RateLimit = make("RateLimit", { _id: String, count: Number, expiresAt: Date },
  (s) => s.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }));
