// Demo data: departments, one account per role and sample complaints. Safe to run twice.
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { dbConnect } from "../lib/mongodb.js";
import User from "../models/User.js";
import Department from "../models/Department.js";
import Complaint from "../models/Complaint.js";
import StatusHistory from "../models/StatusHistory.js";
import { Counter } from "../models/misc.js";
import { listCategories } from "../services/categories.js";

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 10) throw new Error("Set SEED_PASSWORD (10+ characters) in .env.local");
await dbConnect();
await Promise.all([User.init(), Complaint.init(), Department.init()]);
await listCategories();

// Demo service area around Phagwara, Punjab. Replace with real wards in the admin dashboard.
const area = [{ name: "Phagwara demo zone", lat: 31.224, lng: 75.7708, radiusKm: 12 }];
const departments = {};
for (const [name, category] of [["Municipal Roads", "ROAD_DAMAGE"], ["Sanitation", "GARBAGE"], ["Water Supply", "WATER_LEAKAGE"], ["Electrical Maintenance", "STREETLIGHT"], ["Drainage and Sewerage", "DRAINAGE"]]) {
  departments[category] = await Department.findOneAndUpdate({ name }, { $setOnInsert: { name, categories: [category], serviceAreas: area, active: true } }, { upsert: true, returnDocument: "after" });
}
const passwordHash = await bcrypt.hash(password, 12);
const user = (email, name, role, departmentId = null) => User.findOneAndUpdate({ email }, { $setOnInsert: { email, name, role, departmentId, passwordHash } }, { upsert: true, returnDocument: "after" });
await user("admin@demo.local", "Demo Admin", "admin");
await user("roads@demo.local", "Roads Officer", "officer", departments.ROAD_DAMAGE._id);
await user("sanitation@demo.local", "Sanitation Officer", "officer", departments.GARBAGE._id);
const citizen = await user("citizen@demo.local", "Demo Citizen", "citizen");

if (!(await Complaint.exists({ citizenId: citizen._id }))) {
  const year = new Date().getFullYear();
  for (const [title, description, category, lat, lng] of [
    ["Pothole near market road", "Large pothole near the bus stop on market road.", "ROAD_DAMAGE", 31.2245, 75.7712],
    ["Garbage not collected", "Garbage has been piling up beside the park gate for four days.", "GARBAGE", 31.2261, 75.7689],
  ]) {
    const { seq } = await Counter.findOneAndUpdate({ _id: `complaint-${year}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
    const c = await Complaint.create({ referenceNo: `GRV-${year}-${String(seq).padStart(6, "0")}`, citizenId: citizen._id, title, description, category, citizenCategory: category, categorySource: "CITIZEN", location: { type: "Point", coordinates: [lng, lat] }, departmentId: departments[category]._id, status: "ASSIGNED", routingNote: "Seeded sample", aiState: "UNAVAILABLE" });
    await StatusHistory.create({ complaintId: c._id, newStatus: "ASSIGNED", actorId: citizen._id, actorRole: "citizen", note: "Sample complaint" });
  }
}
console.log("Seeded. Accounts: admin@, roads@, sanitation@, citizen@demo.local (password = SEED_PASSWORD)");
await mongoose.disconnect();
