import mongoose from "mongoose";
const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema({
  ownerId: { type: ObjectId, ref: "User", required: true },
  complaintId: { type: ObjectId, ref: "Complaint", default: null },
  storage: { type: String, enum: ["cloudinary", "local"], required: true },
  key: { type: String, required: true },
  format: String, mime: String, bytes: Number, width: Number, height: Number,
  sha256: { type: String, index: true },
  dhash: String,
  meta: { hasExif: Boolean, software: String, takenAt: Date, gps: { lat: Number, lng: Number } },
}, { timestamps: true });
export default mongoose.models.Upload || mongoose.model("Upload", schema);
