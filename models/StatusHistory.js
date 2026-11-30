import mongoose from "mongoose";
const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema({
  complaintId: { type: ObjectId, ref: "Complaint", required: true, index: true },
  oldStatus: String,
  newStatus: { type: String, required: true },
  actorId: { type: ObjectId, ref: "User", default: null }, // null = system
  actorRole: { type: String, required: true },
  note: String,
  timestamp: { type: Date, default: Date.now },
});
export default mongoose.models.StatusHistory || mongoose.model("StatusHistory", schema);
