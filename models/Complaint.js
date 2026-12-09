import mongoose from "mongoose";
import { STATUSES } from "../lib/constants.js";
const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema({
  referenceNo: { type: String, required: true, unique: true },
  citizenId: { type: ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true },
  description: { type: String, required: true }, // citizen's original text, never edited
  citizenCategory: { type: String, default: null },
  category: { type: String, default: null },
  categorySource: { type: String, enum: ["CITIZEN", "AI", "STAFF", null], default: null },
  images: [{ type: ObjectId, ref: "Upload" }],
  resolutionImages: [{ type: ObjectId, ref: "Upload" }], // photos of the completed work
  progressImages: [{ type: ObjectId, ref: "Upload" }], // photos taken while work is in progress
  // GeoJSON [longitude, latitude]; left undefined when the citizen gives no location
  location: { type: { type: String, enum: ["Point"] }, coordinates: { type: [Number], default: undefined } },
  address: String,
  status: { type: String, enum: STATUSES, default: "SUBMITTED", index: true },
  departmentId: { type: ObjectId, ref: "Department", default: null, index: true },
  officerId: { type: ObjectId, ref: "User", default: null },
  routingNote: String,
  aiState: { type: String, enum: ["PENDING", "DONE", "UNAVAILABLE"], default: "PENDING" },
  possibleDuplicate: { type: Boolean, default: false },
  needsReview: { type: Boolean, default: false },
  resolvedAt: Date,
  appealUsed: { type: Boolean, default: false },
  feedback: { rating: Number, comment: String, at: Date },
}, { timestamps: true, optimisticConcurrency: true });
schema.index({ location: "2dsphere" });
export default mongoose.models.Complaint || mongoose.model("Complaint", schema);
