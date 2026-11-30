import mongoose from "mongoose";
const schema = new mongoose.Schema({
  complaintId: { type: mongoose.Schema.Types.ObjectId, ref: "Complaint", required: true, index: true },
  suggestedCategory: String,
  confidence: Number,
  evidence: String,
  imageUnclear: Boolean,
  error: String,
  duplicateCandidates: [{ _id: false, complaintId: mongoose.Schema.Types.ObjectId, referenceNo: String, score: Number, distanceM: Number, reasons: [String] }],
  integrityFlags: [String],
  model: String,
}, { timestamps: true });
export default mongoose.models.AIAnalysis || mongoose.model("AIAnalysis", schema);
