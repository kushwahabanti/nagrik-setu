import mongoose from "mongoose";
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: { type: String, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["citizen", "officer", "admin"], default: "citizen" },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
  active: { type: Boolean, default: true },
}, { timestamps: true });
export default mongoose.models.User || mongoose.model("User", schema);
