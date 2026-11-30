# Nagrik Setu: Smart Government Grievance Redressal Portal

Next.js (App Router, JavaScript, Tailwind), MongoDB/Mongoose, Cloudinary, Gemini, Leaflet.

## Run locally (Node 20.9+; tested on Node 22)
1. `npm install`
2. `cp .env.example .env.local`, then set `MONGODB_URI` (Atlas free cluster), `AUTH_SECRET` and `SEED_PASSWORD`.
3. `npm run seed`
4. `npm run dev`, then open http://localhost:3000

Demo logins (password = `SEED_PASSWORD`): `admin@demo.local`, `roads@demo.local`, `sanitation@demo.local`, `citizen@demo.local`.

Cloudinary and Gemini keys are optional locally: images go to `.uploads/`, and AI shows "unavailable".

The demo service area is a 12 km circle around Phagwara. Complaints outside it go to **manual triage**. Change areas under Admin > Departments.

## Deploy (Vercel)
1. Push to GitHub and import the repo in Vercel.
2. Add `MONGODB_URI`, `AUTH_SECRET`, the three `CLOUDINARY_*` values, `GEMINI_API_KEY` and `GEMINI_MODEL`. Cloudinary is required in production. Leave `GEMINI_BASE_URL` unset.
3. In Atlas > Network Access, allow connections from your deployment.
4. For sample data, run `npm run seed` locally against the same database. Use a strong `SEED_PASSWORD`; do not seed a real deployment.

## Test
`npm run build`, then `TEST_MONGODB_URI=mongodb://127.0.0.1:27017/ns-test npm run test:e2e` (needs a local MongoDB; the database is wiped).

## Design choices
- Auth: bcrypt password hashes and a signed HTTP-only cookie (`jose`) instead of Auth.js, so routes are under `/api/auth/{register,login,logout,me}`. Role is read from the database on every request.
- Officers are created by an admin: the person registers, then the admin changes the role.
- Images are private and served only through `/api/images/[id]` after a permission check. Max 4 images, 4 MB each.
- AI fills only a missing category (confidence >= 0.7). It never rejects, deletes or overrides a citizen or staff choice.
- AI analysis runs after the response (`after()`). Staff can re-run it.
- Routing: a matching service area wins over citywide fallback; zero or several matches go to triage. Areas are circles.
- Duplicates: within 200 m and 30 days, scored on word overlap, image hash and category. Word overlap does not match across languages or paraphrases; tune thresholds with real data.
- Citizens can reopen within 30 days of resolution and appeal a rejection once.

## Not included (needed before real-world use)
- Email/SMS notifications (in-app only), email verification, password reset.
- Data retention/deletion rules; cleanup of uploaded but unsubmitted images.
- Image forensic model. Original photos keep their EXIF metadata.
- Pagination for the admin user list (first 500 shown).
