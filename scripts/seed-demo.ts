/**
 * GramaConnect V1.0 — Demo Account & Pilot Seed Script
 * Run AFTER applying supabase/migrations/*.sql and supabase/seed.sql
 * Usage: npx tsx scripts/seed-demo.ts (requires SUPABASE_SERVICE_ROLE_KEY in .env.local)
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PILOT_VILLAGE_ID = "11111111-1111-4111-8111-111111111111";

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureUser(params: {
  email: string;
  password: string;
  displayName: string;
  role: "resident" | "worker" | "admin";
  phone?: string;
}) {
  const { data: list } = await supabase.auth.admin.listUsers({ perPage: 200 });
  const existing = list?.users.find((u) => u.email === params.email);
  let userId = existing?.id;

  if (!userId) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: params.email,
      password: params.password,
      phone: params.phone,
      email_confirm: true,
      phone_confirm: Boolean(params.phone),
      user_metadata: {
        display_name: params.displayName,
        requested_role: params.role === "worker" ? "worker" : "resident",
        village_id: PILOT_VILLAGE_ID,
      },
    });
    if (error || !data.user) throw error ?? new Error(`Failed creating ${params.email}`);
    userId = data.user.id;
  }

  // Explicitly promote admin or set demo profile fields via service role
  await supabase.from("profiles").upsert({
    id: userId,
    village_id: PILOT_VILLAGE_ID,
    display_name: params.displayName,
    phone: params.phone ?? null,
    role: params.role,
    active: true,
  });

  return userId;
}

async function main() {
  console.log("Seeding GramaConnect demo accounts (labeled as DEMO)...");

  const adminId = await ensureUser({
    email: "demo.admin@gramaconnect.local",
    password: "DemoPassword123!",
    displayName: "Demo Village Admin",
    role: "admin",
  });

  await ensureUser({
    email: "demo.resident@gramaconnect.local",
    password: "DemoPassword123!",
    displayName: "Demo Resident (Ananya)",
    role: "resident",
    phone: "+919000000001",
  });

  const workerAId = await ensureUser({
    email: "demo.worker.a@gramaconnect.local",
    password: "DemoPassword123!",
    displayName: "Demo Electrician A (Ravi)",
    role: "worker",
    phone: "+919000000002",
  });

  const workerBId = await ensureUser({
    email: "demo.worker.b@gramaconnect.local",
    password: "DemoPassword123!",
    displayName: "Demo Electrician B (Suresh)",
    role: "worker",
    phone: "+919000000003",
  });

  // Approve both demo workers and assign Electrician + Plumber skills
  const { data: cats } = await supabase
    .from("service_categories")
    .select("id, slug")
    .eq("village_id", PILOT_VILLAGE_ID)
    .in("slug", ["electrician", "plumber"]);

  for (const wId of [workerAId, workerBId]) {
    await supabase.from("worker_profiles").upsert({
      user_id: wId,
      approval: "approved",
      availability: true,
      capacity: 1,
    });
    for (const c of cats ?? []) {
      await supabase.from("worker_skills").upsert({ worker_id: wId, category_id: c.id });
    }
  }

  // Seed demo announcement
  await supabase.from("announcements").insert({
    village_id: PILOT_VILLAGE_ID,
    author_id: adminId,
    title: "[DEMO] Pilot Launch — Peddapalli Village",
    body: "Welcome to the GramaConnect V1.0 pilot demonstration. All seeded records are fictional demo data.",
  });

  console.log("Demo seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
