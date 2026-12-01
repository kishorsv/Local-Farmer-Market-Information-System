# Local Farmer Market Information System

**Tagline:** *Empowering Farmers. Connecting Markets. Delivering Freshness.*

A full-stack agricultural marketplace platform connecting local farmers directly with consumers through real-time crop availability, transparent farm-gate pricing, location-based discovery, and direct quantity enquiries.

---

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios, Lucide React
- **Backend:** Express.js REST API (`server.ts`) with Vite middleware in development and static SPA serving in production
- **Database:** SQLite (`node:sqlite` / `market.db` with WAL mode & foreign key constraints)
- **Authentication & Security:** `crypto.scryptSync` password hashing with per-user salts, HMAC-SHA256 Bearer tokens held in React memory, role-based access control (`farmer`, `consumer`, `admin`), first-run Administrator bootstrap / `ADMIN_PASSCODE` override, and magic-byte validated image uploads (`multer`).

---

## Database Schema

1. **`users`** — Stores Farmers, Consumers, and Administrators (`id`, `full_name`, `email`, `phone`, `password_hash`, `role`, `farm_name`, `address`, `village`, `district`, `state`, `pincode`, `avatar_url`, `is_active`, `created_at`).
2. **`crops`** — Stores farmer-listed crops (`id`, `farmer_id`, `crop_name`, `category`, `description`, `image_path`, `price`, `price_unit`, `quantity`, `quantity_unit`, `harvest_date`, `quality`, `village`, `district`, `state`, `availability_status`, `created_at`, `updated_at`).
3. **`enquiries`** — Tracks direct buyer-to-farmer quantity requests and responses (`id`, `consumer_id`, `farmer_id`, `crop_id`, `requested_quantity`, `quantity_unit`, `message`, `farmer_reply`, `status`, `created_at`, `updated_at`).
4. **`contact_messages`** — Persists Contact Us submissions (`id`, `name`, `email`, `subject`, `message`, `status`, `created_at`).

---

## Key REST API Endpoints

- **Auth & Admin Setup:**
  - `POST /api/auth/register` — Register a Farmer or Consumer account
  - `POST /api/auth/login` — Sign in with email/mobile + password
  - `POST /api/auth/logout` — Revoke active Bearer token
  - `GET /api/auth/profile`, `PUT /api/auth/profile`
  - `GET /api/admin/bootstrap-status`, `POST /api/admin/bootstrap`
- **Crops & Uploads:**
  - `GET /api/crops` — Search, category, district, state, price range, availability, sorting & pagination
  - `GET /api/crops/:id` — Crop details + grower contact info
  - `POST /api/crops`, `PUT /api/crops/:id`, `DELETE /api/crops/:id` — Ownership-verified farmer CRUD
  - `POST /api/upload` — Authenticated JPEG/PNG/WebP crop image upload
- **Farmers & Consumers:**
  - `GET /api/farmers`, `GET /api/farmers/:id`, `GET /api/farmers/my-crops`
  - `GET /api/consumers/profile`, `PUT /api/consumers/profile`
- **Enquiries & Contact:**
  - `POST /api/enquiries`, `GET /api/enquiries`, `GET /api/enquiries/:id`, `PUT /api/enquiries/:id`
  - `POST /api/contact`
- **Admin Governance:**
  - `GET /api/admin/dashboard`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`
  - `GET /api/admin/crops`, `DELETE /api/admin/crops/:id`
  - `GET /api/admin/enquiries`, `GET /api/admin/contacts`

---

## Local Setup & Running

```bash
npm install
npm run dev
```

The application serves on port `3000`.

### Production Build & Start

```bash
npm run build
NODE_ENV=production npm start
```

Configure optional server secrets in your environment:
- `ADMIN_PASSCODE` — Server-side administrator passcode (if left unset, visit `/admin` to complete the one-time First-Run Administrator Setup).
- `DATABASE_PATH` — Custom path to the SQLite `.db` file (defaults to `./market.db`).
- `JWT_SECRET` — Signing secret for session Bearer tokens (falls back to a random 256-bit in-memory key when omitted).
