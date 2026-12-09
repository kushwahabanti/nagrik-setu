# Nagrik Setu: Smart Government Grievance Redressal Portal

Citizens report public issues (potholes, garbage, water leakage, streetlights, drainage) with photos and a map location. The portal stores each complaint, suggests a category with AI, routes it to the right department, and lets citizens and staff track it until it is resolved.

**Stack:** Next.js 16 (App Router, JavaScript) · Tailwind CSS 4 · MongoDB Atlas + Mongoose · Cloudinary · Google Gemini API · Leaflet + OpenStreetMap

---

## Table of contents
1. [Features](#features)
2. [Complaint lifecycle](#complaint-lifecycle)
3. [AI and smart checks](#ai-and-smart-checks)
4. [Department routing](#department-routing)
5. [Tech stack](#tech-stack)
6. [Project structure](#project-structure)
7. [Getting started (local)](#getting-started-local)
8. [Environment variables](#environment-variables)
9. [Demo accounts](#demo-accounts)
10. [Pages](#pages)
11. [API reference](#api-reference)
12. [Limits and rules](#limits-and-rules)
13. [Security](#security)
14. [Testing](#testing)
15. [Deployment (Vercel)](#deployment-vercel)
16. [Known limitations](#known-limitations)

---

## Features

### Citizen
- Register and sign in (citizen accounts only; staff accounts are created by an admin).
- Submit a complaint with title, description, optional category, up to 4 photos, and a GPS location or a map pin.
- Get a unique reference number (`GRV-2026-000001`) and see all own complaints.
- Track status and timeline, add details when staff asks, rate and accept a resolution, request reopening within 30 days, and appeal a rejection once.
- Track any complaint without signing in, using its reference number (`/track`). The public view shows only status and dates.
- See photos of work in progress and of the completed work (uploaded by the officer). Citizens and admins can see both.
- Download the complaint history as CSV, or open a printable page and save it as PDF.
- Forgot password: a reset link is sent by email and expires in 30 minutes.
- Profile page: update name and mobile, and change password. Email, role and department are managed by the admin.

### Officer
- Department queue with filters: status, category, possible duplicates, and "my cases only".
- Take a case, update status with a note, post updates, correct the category (which re-routes the case), or return it to central triage.
- See AI suggestions, duplicate candidates, and evidence review flags.
- Upload progress photos (1 to 4) while work is in progress.
- Resolving a complaint requires 1 to 4 photos of the completed work.
- "Overdue only" filter, and an overdue badge on cases past their SLA.
- Profile page (same as citizens).

### Admin
- Overview statistics, triage queue, and all complaints.
- Assign a complaint to a department and an officer.
- Manage departments (categories, service areas, citywide fallback), categories (add, enable, disable), and users (roles, department, active status).
- Overview: total, open, overdue and triage counts, average days to resolve, complaints per day (last 14 days), and department performance.
- Download all complaints as CSV (up to 5,000 rows, newest first).
- Profile page (same as citizens).

### System
- AI category suggestion with Gemini. It only suggests; it never rejects or deletes.
- Duplicate detection by distance, text, and image similarity.
- Evidence review signals (for example, the same photo in two complaints). These are never treated as proof of a fake complaint.
- Automatic routing by category and service area, with manual triage as the fallback.
- Full status history (who changed what, and when) and in-app notifications.
- SLA deadlines per category (for example, garbage 2 days, roads 7 days). Open complaints past their deadline are flagged as overdue.
- Role-based access on every API, private photos, and rate limiting.

---

## Complaint lifecycle

Main path: `SUBMITTED → UNDER_REVIEW → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED`

Other statuses: `AWAITING_CITIZEN` (staff needs more information), `REOPENED`, `REJECTED`.

**Staff status changes** (from `lib/constants.js`):

| From | Allowed next status |
|---|---|
| SUBMITTED | UNDER_REVIEW, REJECTED |
| UNDER_REVIEW | ASSIGNED, IN_PROGRESS, AWAITING_CITIZEN, REJECTED |
| ASSIGNED | UNDER_REVIEW, IN_PROGRESS, AWAITING_CITIZEN, REJECTED |
| IN_PROGRESS | AWAITING_CITIZEN, RESOLVED, REJECTED |
| AWAITING_CITIZEN | UNDER_REVIEW, IN_PROGRESS, REJECTED |
| REOPENED | UNDER_REVIEW, ASSIGNED, IN_PROGRESS, REJECTED |
| RESOLVED | IN_PROGRESS, CLOSED (admin only) |
| CLOSED, REJECTED | none |

- A note (at least 5 characters) is required for REJECTED, AWAITING_CITIZEN, and RESOLVED. Return-to-triage also needs a reason.
- Only an admin can close a complaint without citizen feedback.

**Citizen actions:**
- Add details (not allowed for RESOLVED, CLOSED, or REJECTED).
- Accept and close a RESOLVED complaint with a 1–5 rating.
- Request reopening of a RESOLVED or CLOSED complaint within 30 days of resolution.
- Appeal a REJECTED complaint, once.

Every change is saved in `StatusHistory` with the actor, role, note, and time.

---

## AI and smart checks

1. **Save first.** The complaint is saved before any AI runs, so a slow or failed AI never blocks submission.
2. **Category suggestion (Gemini).** The photo and text go to Gemini. The answer must be one code from the fixed category list. Confidence and an evidence description are stored.
3. **Automatic category only when safe.** A category is filled in automatically only if the citizen did not choose one, the confidence is 70% or more, the photo is clear, and the category is not `OTHER`.
4. **Duplicate check.** Looks at complaints within 200 m and 30 days. A match needs matching text or a matching or similar photo; nearby alone is not enough. The top 5 are shown to staff.
5. **Evidence review flags.** Same photo in another complaint, editing software in the photo metadata, a photo date older than 90 days, or a photo GPS more than 2 km from the complaint location.
6. **Fallback.** If AI is down, the complaint is still saved and goes to manual triage. Staff can run the analysis again.

Gemini model order: `GEMINI_MODEL` first, then `gemini-3.6-flash` and `gemini-3.5-flash-lite`. The next model is tried only for 404, 429, or 5xx errors, within a 50-second total limit.

> Complaint text and photos are sent to Google Gemini. Tell users this on the site (the home page already does).

---

## Department routing

Rules are in `services/routing.js`:

1. No category, `OTHER`, or no location → **manual triage**.
2. Departments with a matching category and a service area containing the location (circle with a radius in km) are preferred.
3. If none match, departments marked **citywide fallback** (`coversAll`) are used.
4. Exactly one match → assigned. Zero or several matches → **manual triage**, so a human decides.

Default categories: `ROAD_DAMAGE`, `GARBAGE`, `WATER_LEAKAGE`, `STREETLIGHT`, `DRAINAGE`, `OTHER`. Admins can add more under **Admin → Categories**.

The seed script creates five demo departments: Municipal Roads, Sanitation, Water Supply, Electrical Maintenance, and Drainage and Sewerage. Each has a demo service area around Phagwara, Punjab. Replace these with real wards under **Admin → Departments**.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend and backend | Next.js 16 App Router (pages and Route Handlers in one project) |
| UI | React 19, Tailwind CSS 4 |
| Database | MongoDB Atlas with Mongoose |
| Auth | bcrypt password hashes and a signed HTTP-only session cookie (`jose`) |
| Images | Cloudinary (private, authenticated delivery); local folder in development |
| Image checks | sharp (decode and resize), exifr (metadata), SHA-256 and difference hash |
| AI | Google Gemini API (vision) |
| Maps | Leaflet with OpenStreetMap tiles |
| Hosting | Vercel |

---

## Project structure

```
nagrik-setu/
├── app/                      Pages (App Router) and API routes
│   ├── page.js               Home page
│   ├── login/ register/      Auth pages
│   ├── citizen/              dashboard, submit, complaints/[id]
│   ├── officer/              dashboard, complaints/[id]
│   ├── admin/                dashboard, complaints/[id]
│   └── api/                  Route Handlers (see API reference)
├── components/               Reusable UI (forms, lists, map, panels)
├── lib/                      Core helpers: db, auth, api wrapper, AI, storage, images, constants
├── models/                   Mongoose schemas
├── services/                 Business logic: routing, analysis, duplicates, workflow
├── scripts/                  seed.mjs (demo data), e2e.mjs (tests)
├── .env.example              Template for environment variables
└── next.config.mjs
```

---

## Getting started (local)

**Requirements:** Node.js 20.9 or newer (tested on Node 22), a MongoDB Atlas cluster (free tier is enough). Cloudinary and Gemini keys are optional locally.

```bash
git clone https://github.com/kushwahabanti/nagrik-setu.git
cd nagrik-setu
npm install
cp .env.example .env.local     # Windows: copy .env.example .env.local
```

1. Edit `.env.local` and set `MONGODB_URI`, `AUTH_SECRET` (32+ characters), and `SEED_PASSWORD` (10+ characters). See [Environment variables](#environment-variables).
2. Create the demo data:
   ```bash
   npm run seed
   ```
3. Start the app:
   ```bash
   npm run dev
   ```
4. Open http://localhost:3000 and sign in with a [demo account](#demo-accounts).

Generate `AUTH_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Local behaviour without Cloudinary or Gemini:**
- Photos are saved in `.uploads/` (git-ignored).
- AI shows "unavailable" and complaints go to manual triage.

**Available scripts:**

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run seed` | Create demo departments, accounts, and sample complaints (safe to run again) |
| `npm run test:e2e` | End-to-end tests (see [Testing](#testing)) |

---

## Environment variables

Put these in `.env.local` locally and in Vercel's Environment Variables in production. Never commit real values.

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string (include the database name `nagrik-setu`) |
| `AUTH_SECRET` | Yes | Signs session tokens. 32+ random characters |
| `CLOUDINARY_CLOUD_NAME` | Production | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Production | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Production | Cloudinary API secret |
| `GEMINI_API_KEY` | Optional | Enables AI suggestions. Without it, AI is off |
| `GEMINI_MODEL` | Optional | Default `gemini-3.8-flash` |
| `APP_URL` | Production | Public site address, used in password reset links (for example `https://your-app.vercel.app`) |
| `SMTP_HOST` | Production | Mail server for password reset emails. Without it, local dev prints the link in the terminal |
| `SMTP_PORT` | Optional | Default `587` (use `465` for SSL) |
| `SMTP_USER` | Production | Mail account user name |
| `SMTP_PASS` | Production | Mail account password or app password |
| `EMAIL_FROM` | Optional | Sender address shown in reset emails. Defaults to `SMTP_USER` |
| `SEED_PASSWORD` | Local only | Password for demo accounts created by `npm run seed`. Remove it in production |
| `TEST_MONGODB_URI` | Tests only | Local test database (name must contain `test`; it is wiped) |
| `GEMINI_BASE_URL` | Tests only | Points AI to a fake server |
| `ALLOW_LOCAL_UPLOADS` | Tests only | Allows local photo storage in production mode |

---

## Demo accounts

Created by `npm run seed`. Password: the `SEED_PASSWORD` value.

| Email | Role | Department |
|---|---|---|
| `admin@demo.local` | Admin | — |
| `roads@demo.local` | Officer | Municipal Roads |
| `sanitation@demo.local` | Officer | Sanitation |
| `citizen@demo.local` | Citizen | — |

Seed also creates two sample complaints for the citizen account.

Drainage and Sewerage has no demo officer. Create one: register an account, sign in as admin, and set the role to `officer` with that department under **Admin → Users**.

> Seed does not change the role or password of accounts that already exist. Remove `@demo.local` users before seeding again if you need to reset them.

**Before going live:** deactivate or delete demo accounts, and create a real admin with a strong password.

---

## Pages

| URL | Who | Purpose |
|---|---|---|
| `/` | Everyone | Introduction, privacy notice, and start button |
| `/login`, `/register` | Everyone | Sign in and citizen registration |
| `/citizen/dashboard` | Citizen | Own complaints with filters |
| `/citizen/submit` | Citizen | New complaint (details, photos, location, preview) |
| `/citizen/complaints/[id]` | Citizen (owner) | Status, timeline, photos, actions, feedback, reopen, history download |
| `/track` | Everyone | Track a complaint by reference number |
| `/profile` | Signed in (all roles) | View and edit name and mobile, change password |
| `/forgot-password` | Everyone | Request a password reset email |
| `/reset-password?token=...` | Everyone (with link) | Set a new password from the emailed link |
| `/officer/dashboard` | Officer | Department queue |
| `/officer/complaints/[id]` | Officer (department) | AI result, duplicates, status controls, assignment |
| `/admin/dashboard` | Admin | Overview, triage, all complaints, departments, categories, users |
| `/admin/complaints/[id]` | Admin | Same as officer detail, for any complaint |

Wrong role visiting a page is redirected to their own dashboard.

---

## API reference

All routes are under `/api`. Non-GET requests must come from the same origin. Errors return `{ "error": "message" }`.

| Route | Method | Who | Purpose |
|---|---|---|---|
| `/auth/register` | POST | Public | Create a citizen account |
| `/auth/login` | POST | Public | Sign in (sets session cookie) |
| `/auth/logout` | POST | Signed in | Sign out |
| `/auth/me` | GET | Public | Current user or `null` |
| `/auth/forgot` | POST | Public | Send a password reset email. Always returns the same answer |
| `/auth/reset` | POST | Public (with token) | Set a new password using the emailed token |
| `/track` | GET | Public | Complaint status by reference number (`?ref=`). No personal data |
| `/profile` | GET, PATCH | Signed in | Read own profile. PATCH actions: `details` (name, mobile), `password` |
| `/categories` | GET | Public | Active categories |
| `/upload` | POST | Citizen | Upload and verify one photo (multipart `file`) |
| `/images/[id]` | GET | Owner or department staff or admin | Private photo |
| `/complaints` | GET | Any signed-in role | List, scoped by role. Query: `status`, `category`, `duplicate=1`, `mine=1`, `triage=1`, `page` |
| `/complaints` | POST | Citizen | Create complaint |
| `/complaints/[id]` | GET | Owner or department staff or admin | Detail, history, and (staff only) AI analysis |
| `/complaints/[id]` | PATCH | Role-dependent | Actions: `add_details`, `feedback`, `reopen`, `status`, `progress`, `comment`, `claim`, `category`, `triage` |
| `/complaints/[id]/export` | GET | Citizen (owner) | History as CSV. Add `?format=html` for a printable page (save as PDF) |
| `/ai/analyze` | POST | Officer, admin | Run AI analysis again |
| `/officer/assign` | PATCH | Admin | Assign department and optional officer |
| `/notifications` | GET | Signed in | Latest 20 notifications and unread count |
| `/notifications` | PATCH | Signed in | Mark all as read |
| `/admin/analytics` | GET | Admin | Totals, overdue, average days, daily counts, department performance |
| `/admin/export` | GET | Admin | All complaints as CSV (up to 5,000 rows) |
| `/admin/departments` | GET, POST, PATCH | Admin | Manage departments and service areas |
| `/admin/categories` | GET, POST, PATCH | Admin | Add, enable, or disable categories |
| `/admin/users` | GET, PATCH | Admin | Change role, department, or active status |

Lists return `{ complaints, total, page, pages }`, with 20 items per page.

---

## Limits and rules

| Item | Value |
|---|---|
| Photos per complaint | 4 |
| Photo size | 4 MB |
| Photo types | JPEG, PNG, WebP (checked by decoding the file, not by name) |
| Complaint title | 5–120 characters |
| Description | 10–3000 characters |
| Complaints per citizen | 10 per hour |
| Uploads per user | 30 per hour |
| Login | 8 failed tries per email and IP, and 30 per IP, per 15 minutes |
| Password reset request | 3 per email per hour, and 10 per IP per hour |
| Password reset link | Valid 30 minutes, works once |
| Password change (profile) | 5 tries per 15 minutes |
| Public tracking | 30 lookups per IP per 15 minutes |
| Resolving a complaint | Needs 1 to 4 photos of the completed work |
| Progress photos | 1 to 4 per upload |
| SLA days | Roads 7, Garbage 2, Water leakage 2, Streetlight 5, Drainage 7, Other 14 |
| Registration | 10 per IP per hour |
| Duplicate search | 200 m, 30 days |
| Reopening window | 30 days after resolution |
| Appeal | Once per rejected complaint |
| AI time limit | 50 seconds total across models |
| AI auto-fill confidence | 70% or more |
| Session | 7 days |

Rate limits are stored in MongoDB, so they also work on serverless hosting.

---

## Security

- Passwords are hashed with bcrypt (12 rounds). They are never stored or returned in plain text.
- Session cookie is HTTP-only, `SameSite=Lax`, and `Secure` in production.
- Role and department are read from the database on every request. The browser cannot set them.
- Every complaint read or update checks the user's role and ownership on the server. Users without access get `404`, so they cannot tell that the complaint exists.
- Photos are private. They are served only after a permission check.
- Uploads are verified by decoding them. Fake or corrupt files are rejected with `415`.
- Input is validated on every route. Unexpected errors return a generic message; details go to the server log.
- Cross-origin POST, PATCH, and DELETE requests are blocked.
- Rate limits protect login, registration, uploads, complaints, and AI.
- Only server-side code uses the database and AI keys. Keys never use the `NEXT_PUBLIC_` prefix.
- Citizen phone numbers and email addresses are shown only to staff on the detail page.

---

## Testing

End-to-end tests cover the checklist for this project:

```bash
npm run build
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/nagrik-setu-test npm run test:e2e
```

- Needs a **local** MongoDB. The test database is wiped on each run, so its name must contain `test`.
- Starts the production build on port 3111 and uses a fake AI server. No real keys are needed.
- Current result: **15 passed, 0 failed**.

What is covered:
- Registration cannot set a role; login and role access on pages and APIs
- Upload rejects unsupported, fake, and oversized files
- Complaint creation, reference number, and server-side routing (department in the request is ignored)
- Citizen cannot see or change another citizen's complaint or photo
- Officer sees only their department
- Status flow, history, notifications, reopen, feedback, and single appeal
- Duplicates are flagged but never delete or reject a complaint
- AI fills a missing category; AI outage and uncertain AI still submit complaints to triage
- Admin assignment, departments, categories, users, and analytics
- Bad input, cross-site requests, and login brute-force are blocked

**Manual checks** (not automated): mobile layout, GPS denied, map display, and real Gemini and Cloudinary behaviour.

---

## Deployment (Vercel)

1. Push the repository to GitHub (never push `.env.local`).
2. In Vercel, click **Add New → Project** and import the repository. Keep the Next.js preset.
3. In **Environment Variables**, add `MONGODB_URI`, `AUTH_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GEMINI_API_KEY`, and `GEMINI_MODEL`. Do **not** add `SEED_PASSWORD`.
4. In MongoDB Atlas, under **Network Access**, allow connections from anywhere (`0.0.0.0/0`), since Vercel's IP addresses change. Use a strong database password.
5. Click **Deploy**. Then check: register, sign in, submit a photo complaint, see AI suggestion, and update status as an officer.
6. After changing environment variables, click **Redeploy**.

To create staff accounts in production, register them as citizens, then change the role under **Admin → Users**.

---

## Known limitations

- In-app notifications only. Email is used only for password reset.
- No email verification at sign-up.
- No data retention or deletion policy. Define one before real use.
- Uploaded photos that are never attached to a complaint are not cleaned up.
- No image forensic model; signals are basic metadata and hash checks.
- Duplicate text matching is word-based, so it misses paraphrases and other languages.
- Routing uses circular service areas, not real ward boundaries.
- Admin user list shows the first 500 users.
- Local photo storage is for development only.

---

## Authors

Student project, INT257 (Lovely Professional University).