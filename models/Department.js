import mongoose from "mongoose";
const schema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  categories: [String],
  coversAll: { type: Boolean, default: false },
  serviceAreas: [{ _id: false, name: String, lat: Number, lng: Number, radiusKm: Number }],
  active: { type: Boolean, default: true },
}, { timestamps: true });
export default mongoose.models.Department || mongoose.model("Department", schema);
