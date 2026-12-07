# GramaConnect V1.0 — Village Services & Civic Management Pilot

> **Your village. Your services. One platform.**

GramaConnect is a GPS-enabled village services and civic issue resolution platform built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Supabase (Auth + PostgreSQL + Realtime + private Storage)**, **Leaflet**, and **Recharts**.

---

## 1. Quick Start & Credentials Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```bash
   cp .env.example .env.local
   ```
   Required variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; used for signed upload URLs, dispatch cron, and demo seed)
   - `APP_URL`
   - `DISPATCH_SECRET`

3. **Apply Database Migrations & Seed**:
   Run in order in the Supabase SQL Editor (or via Supabase CLI):
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_rls.sql`
   3. `supabase/migrations/0003_rpcs.sql`
   4. `supabase/migrations/0004_quotes_reviews_and_resolve.sql`
   5. `supabase/seed.sql` (creates `Peddapalli Pilot Village` + 16 canonical service categories)

4. **Enable Mobile OTP Verification in Supabase**:
   - In **Supabase Dashboard → Authentication → Providers → Phone**, enable Phone auth and configure your SMS provider credentials (e.g., Twilio / MessageBird).
   - Both `/login` and `/register` support **Email + Password** and **Mobile OTP** (`+91` / E.164).

5. **Seed Fictional Demo Accounts (Optional)**:
   ```bash
   npx tsx scripts/seed-demo.ts
   ```
   Creates labeled `[DEMO]` accounts for Resident, Worker A, Worker B, and Admin.

6. **Run Development Server**:
   ```bash
   npm run dev
   ```

---

## 2. Verification Commands
- `npm run typecheck` — TypeScript strict check
- `npm run lint` — ESLint check
- `npm test` — Vitest unit test suite (Haversine, GeoSmart matcher, validation, CSV escaping)
- `npm run build` — Production Next.js build

---

## 3. Scheduled Dispatch Endpoint
Configure a cron job (every 15–30 seconds in pilot) to call:
```http
POST /api/dispatch/tick
Authorization: Bearer <DISPATCH_SECRET>
```
If no external scheduler is active, Round 1 dispatches synchronously on request creation and stalled requests escalate cleanly to the Admin queue (`/admin/requests`).
