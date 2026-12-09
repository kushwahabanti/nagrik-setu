// End-to-end test of the PDF testing checklist.
// Needs `npm run build` and a throwaway LOCAL MongoDB:  TEST_MONGODB_URI=mongodb://127.0.0.1:27017/ns-test npm run test:e2e
// Uses local image storage and a fake Gemini server, so no external accounts are needed.
import { spawn, execFileSync } from "node:child_process";
import http from "node:http";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import sharp from "sharp";

const uri = process.env.TEST_MONGODB_URI;
if (!uri || !/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[\w-]*test/.test(uri)) throw new Error("TEST_MONGODB_URI must be a local database whose name contains 'test' (it gets wiped)");
await mongoose.connect(uri);
await mongoose.connection.dropDatabase();

let aiMode = "ok";
const fakeAI = http.createServer((req, res) => {
  req.resume();
  if (aiMode === "down") { res.writeHead(503); return res.end(); }
  res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ category: "ROAD_DAMAGE", confidence: aiMode === "unsure" ? 0.3 : 0.93, evidence: "Test evidence", imageUnclear: false }) }] } }] }));
}).listen(4111);

const env = { ...process.env, MONGODB_URI: uri, AUTH_SECRET: "test-secret-test-secret-test-secret-123", SEED_PASSWORD: "TestPass-12345", ALLOW_LOCAL_UPLOADS: "1", GEMINI_API_KEY: "test", GEMINI_BASE_URL: "http://127.0.0.1:4111", CLOUDINARY_CLOUD_NAME: "" };
execFileSync("node", ["scripts/seed.mjs"], { env, stdio: "inherit" });
const app = spawn("node_modules/.bin/next", ["start", "-p", "3111"], { env, stdio: ["ignore", "ignore", "inherit"] });
const BASE = "http://localhost:3111";
for (let i = 0; i < 60; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }

function client(ip) {
  let cookie = "";
  return async function call(path, { method = "GET", body, form, headers = {} } = {}) {
    const res = await fetch(BASE + path, { method, redirect: "manual", headers: { cookie, "x-forwarded-for": ip, ...(body && { "content-type": "application/json" }), ...headers }, body: form || (body && JSON.stringify(body)) });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const type = res.headers.get("content-type") || "";
    return { status: res.status, headers: res.headers, data: type.includes("json") ? await res.json() : null };
  };
}
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("PASS", name); }
  catch (e) { failed++; console.log("FAIL", name, "\n ", e.message); }
}
const eq = (r, s) => assert.equal(r.status, s, `expected ${s}, got ${r.status} ${JSON.stringify(r.data)}`);
const login = async (c, email) => eq(await c("/api/auth/login", { method: "POST", body: { email, password: env.SEED_PASSWORD } }), 200);
const [cit, other, roads, san, admin, anon] = ["1", "2", "3", "4", "5", "6"].map((n) => client(`10.0.0.${n}`));

const png = (seed) => {
  const raw = Buffer.alloc(64 * 64 * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (Math.floor(i / 3 / 8) * seed * 37) % 255;
  return sharp(raw, { raw: { width: 64, height: 64, channels: 3 } }).png().toBuffer();
};
const upload = (c, buf, name = "a.png", type = "image/png") => { const f = new FormData(); f.append("file", new Blob([buf], { type }), name); return c("/api/upload", { method: "POST", form: f }); };
const spot = { lat: 31.23, lng: 75.78 };
const create = (c, extra = {}) => c("/api/complaints", { method: "POST", body: { title: "Deep pothole on station road", description: "A deep pothole beside the station road crossing is damaging vehicles", location: spot, images: [], ...extra } });
const detail = async (c, id) => (await c(`/api/complaints/${id}`)).data;
async function analyzed(id) {
  for (let i = 0; i < 40; i++) { const d = await detail(admin, id); if (d.analysis && d.complaint.aiState !== "PENDING") return d; await new Promise((r) => setTimeout(r, 250)); }
  throw new Error("analysis did not finish");
}
const patch = (c, id, body) => c(`/api/complaints/${id}`, { method: "PATCH", body });

let first, image;
await test("register, login and role cannot be chosen by the browser", async () => {
  const r = await other("/api/auth/register", { method: "POST", body: { name: "Other Citizen", email: "other@demo.local", password: "password-123", role: "admin" } });
  eq(r, 200); assert.equal(r.data.role, "citizen");
  await login(cit, "citizen@demo.local"); await login(roads, "roads@demo.local"); await login(san, "sanitation@demo.local"); await login(admin, "admin@demo.local");
  eq(await anon("/api/complaints"), 401);
  eq(await cit("/api/admin/users"), 403);
});
await test("protected pages redirect by role", async () => {
  assert.ok([302, 303, 307].includes((await anon("/citizen/dashboard")).status));
  assert.ok([302, 303, 307].includes((await cit("/admin/dashboard")).status));
  eq(await cit("/citizen/dashboard"), 200);
});
await test("unsupported, fake and large uploads are rejected", async () => {
  eq(await upload(cit, Buffer.from("hello"), "x.txt", "text/plain"), 415);
  eq(await upload(cit, Buffer.from("<svg/>"), "x.png"), 415);
  eq(await upload(cit, Buffer.alloc(4 * 1024 * 1024 + 10)), 413);
});
await test("submit with image and location: reference number, routing, server ignores departmentId", async () => {
  image = (await upload(cit, await png(1))).data.id;
  const r = await create(cit, { category: "ROAD_DAMAGE", images: [image], departmentId: "000000000000000000000000", status: "CLOSED" });
  eq(r, 200); assert.match(r.data.referenceNo, /^GRV-\d{4}-\d{6}$/); first = r.data.id;
  const d = await analyzed(first);
  assert.equal(d.complaint.status, "ASSIGNED"); assert.equal(d.complaint.departmentId.name, "Municipal Roads");
  assert.equal(d.analysis.suggestedCategory, "ROAD_DAMAGE");
});
await test("another citizen cannot view or change the complaint or image", async () => {
  eq(await other(`/api/complaints/${first}`), 404);
  eq(await patch(other, first, { action: "add_details", note: "intrusion" }), 404);
  eq(await other(`/api/images/${image}`), 404);
  eq(await anon(`/api/images/${image}`), 401);
  eq(await cit(`/api/images/${image}`), 200);
  assert.equal((await other("/api/complaints")).data.total, 0);
  eq(await create(other, { images: [image] }), 400);
});
await test("officer sees only their department", async () => {
  eq(await san(`/api/complaints/${first}`), 404);
  eq(await san(`/api/images/${image}`), 404);
  eq(await patch(san, first, { action: "status", status: "IN_PROGRESS" }), 404);
  eq(await roads(`/api/complaints/${first}`), 200);
  assert.ok((await roads("/api/complaints")).data.complaints.every((c) => c.departmentId.name === "Municipal Roads"));
});
await test("citizen never receives AI/integrity data", async () => {
  const d = await detail(cit, first);
  assert.equal(d.analysis, null); assert.equal(d.complaint.needsReview, undefined);
});
await test("officer flow, citizen updates, history actor/time, notifications, reopen and close", async () => {
  eq(await patch(cit, first, { action: "status", status: "RESOLVED" }), 400);
  eq(await patch(roads, first, { action: "status", status: "CLOSED" }), 409);
  eq(await patch(roads, first, { action: "status", status: "IN_PROGRESS" }), 200);
  eq(await patch(roads, first, { action: "status", status: "AWAITING_CITIZEN", note: "Which side of the road?" }), 200);
  eq(await patch(cit, first, { action: "add_details", note: "North side" }), 200);
  assert.equal((await detail(cit, first)).complaint.status, "UNDER_REVIEW");
  eq(await patch(roads, first, { action: "status", status: "IN_PROGRESS" }), 200);
  eq(await patch(roads, first, { action: "status", status: "RESOLVED" }), 400);
  eq(await patch(roads, first, { action: "status", status: "RESOLVED", note: "Pothole filled" }), 400); // proof photo required
  eq(await patch(roads, first, { action: "status", status: "RESOLVED", note: "Pothole filled", images: [image] }), 400); // citizen's photo is not allowed
  const fixed = (await upload(roads, await png(7))).data.id;
  eq(await patch(roads, first, { action: "status", status: "RESOLVED", note: "Pothole filled", images: [fixed] }), 200);
  eq(await cit(`/api/images/${fixed}`), 200);
  eq(await other(`/api/images/${fixed}`), 404);
  eq(await san(`/api/images/${fixed}`), 404);
  eq(await admin(`/api/images/${fixed}`), 200); // admin can see work-done photos
  assert.ok((await admin(`/api/complaints/${first}`)).data.complaint.resolutionImages.length === 1);
  eq(await patch(cit, first, { action: "reopen", note: "The patch has already broken" }), 200);
  eq(await patch(roads, first, { action: "status", status: "IN_PROGRESS" }), 200);
  eq(await patch(roads, first, { action: "status", status: "RESOLVED", note: "Repaired again", images: [(await upload(roads, await png(8))).data.id] }), 200);
  eq(await patch(cit, first, { action: "feedback", rating: 4 }), 200);
  const d = await detail(cit, first);
  assert.equal(d.complaint.status, "CLOSED");
  assert.ok(d.history.length >= 10 && d.history.every((h) => h.timestamp && h.actorRole));
  assert.ok((await cit("/api/notifications")).data.unread > 0);
});
await test("rejection allows exactly one appeal", async () => {
  const id = (await create(cit, { category: "ROAD_DAMAGE", location: { lat: 31.2, lng: 75.75 } })).data.id;
  await analyzed(id);
  for (const n of [1, 2]) {
    eq(await patch(roads, id, { action: "status", status: "REJECTED", note: "Private road" }), 200);
    eq(await patch(cit, id, { action: "reopen", note: "This is a public road" }), n === 1 ? 200 : 409);
    if (n === 2) break;
  }
});
await test("duplicates are flagged for staff and nothing is deleted or rejected", async () => {
  const before = (await admin("/api/complaints")).data.total;
  const img2 = (await upload(cit, await png(1))).data.id;
  const id = (await create(cit, { category: "ROAD_DAMAGE", images: [img2] })).data.id;
  const d = await analyzed(id);
  const match = d.analysis.duplicateCandidates.find((x) => String(x.complaintId) === first);
  assert.ok(match && match.reasons.includes("identical image file"));
  assert.ok(d.analysis.integrityFlags.some((f) => f.startsWith("Needs evidence review")));
  assert.equal(d.complaint.status, "ASSIGNED");
  assert.equal((await admin("/api/complaints")).data.total, before + 1);
  assert.equal((await detail(admin, first)).complaint.status, "CLOSED");
});
await test("AI fills a missing category and routes it", async () => {
  const d = await analyzed((await create(cit)).data.id);
  assert.equal(d.complaint.categorySource, "AI"); assert.equal(d.complaint.departmentId.name, "Municipal Roads");
});
await test("AI outage: submission works and goes to manual triage", async () => {
  aiMode = "down";
  const r = await create(cit); eq(r, 200);
  const d = await analyzed(r.data.id);
  assert.equal(d.complaint.aiState, "UNAVAILABLE"); assert.equal(d.complaint.departmentId, null); assert.equal(d.complaint.status, "SUBMITTED");
});
await test("uncertain AI, no location and out-of-area all go to triage", async () => {
  aiMode = "unsure";
  assert.equal((await analyzed((await create(cit)).data.id)).complaint.departmentId, null);
  aiMode = "ok";
  for (const extra of [{ category: "ROAD_DAMAGE", location: null }, { category: "ROAD_DAMAGE", location: { lat: 19.07, lng: 72.87 } }]) {
    const r = await create(cit, extra); eq(r, 200);
    assert.equal((await analyzed(r.data.id)).complaint.departmentId, null);
  }
  assert.ok((await admin("/api/complaints?triage=1")).data.total >= 3);
});
await test("admin assigns, manages departments/categories/users, analytics", async () => {
  const id = (await admin("/api/complaints?triage=1")).data.complaints[0]._id;
  const deps = (await admin("/api/admin/departments")).data.departments;
  const departmentId = deps.find((d) => d.name === "Sanitation")._id;
  eq(await roads("/api/officer/assign", { method: "PATCH", body: { complaintId: id, departmentId } }), 403);
  eq(await admin("/api/officer/assign", { method: "PATCH", body: { complaintId: id, departmentId } }), 200);
  eq(await san(`/api/complaints/${id}`), 200);
  eq(await admin("/api/admin/categories", { method: "POST", body: { code: "parks", label: "Parks" } }), 200);
  eq(await admin("/api/admin/departments", { method: "POST", body: { name: "Parks Dept", categories: ["PARKS"], coversAll: true, serviceAreas: [] } }), 200);
  const u = (await admin("/api/admin/users")).data.users.find((x) => x.email === "other@demo.local");
  eq(await admin("/api/admin/users", { method: "PATCH", body: { id: u._id, role: "officer", departmentId, active: true } }), 200);
  eq(await other(`/api/complaints/${id}`), 200);
  assert.ok((await admin("/api/admin/analytics")).data.total > 0);
});
await test("bad input, cross-site requests and login brute force are blocked", async () => {
  eq(await create(cit, { location: { lat: 200, lng: 0 } }), 400);
  eq(await cit("/api/complaints/not-an-id"), 400);
  eq(await patch(cit, first, { action: "nope" }), 400);
  eq(await cit("/api/auth/logout", { method: "POST", headers: { origin: "https://evil.example" } }), 403);
  const attacker = client("10.9.9.9");
  let last;
  for (let i = 0; i < 10; i++) last = await attacker("/api/auth/login", { method: "POST", body: { email: "citizen@demo.local", password: "wrong" } });
  eq(last, 429);
});

await test("reference tracking works without login and hides personal data", async () => {
  const ref = (await detail(cit, first)).complaint.referenceNo;
  const r = await anon(`/api/track?ref=${ref.toLowerCase()}`);
  eq(r, 200);
  assert.equal(r.data.referenceNo, ref);
  assert.ok(!JSON.stringify(r.data).includes("citizen@demo.local"));
  assert.ok(!("citizenId" in r.data) && !("location" in r.data) && !("images" in r.data));
  eq(await anon("/api/track?ref=GRV-2099-999999"), 404);
});
await test("SLA overdue: flag, filter and analytics", async () => {
  const id = (await roads("/api/complaints?status=ASSIGNED")).data.complaints[0]._id;
  await mongoose.connection.collection("complaints").updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { createdAt: new Date(Date.now() - 20 * 864e5) } });
  assert.ok((await admin("/api/complaints?overdue=1")).data.complaints.map((c) => String(c._id)).includes(id));
  assert.equal((await admin("/api/complaints?overdue=1&status=RESOLVED")).data.complaints.length, 0);
  const stats = (await admin("/api/admin/analytics")).data;
  assert.ok(stats.overdue >= 1 && stats.daily.length === 14 && Array.isArray(stats.perDepartment));
});
await test("officer adds progress photos; CSV export is admin only", async () => {
  const id = (await roads("/api/complaints?status=ASSIGNED")).data.complaints[0]._id;
  const pid = (await upload(roads, await png(9))).data.id;
  eq(await patch(roads, id, { action: "progress", note: "Work started on site", images: [pid] }), 200);
  eq(await patch(roads, id, { action: "progress", images: [] }), 400);
  assert.equal((await detail(roads, id)).complaint.progressImages.length, 1);
  eq(await roads(`/api/images/${pid}`), 200);
  eq(await other(`/api/images/${pid}`), 404);
  eq(await admin("/api/admin/export"), 200);
  eq(await cit("/api/admin/export"), 403);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (process.env.KEEP_RUNNING) console.log("App left running on", BASE);
else { app.kill(); fakeAI.close(); await mongoose.disconnect(); process.exit(failed ? 1 : 0); }
