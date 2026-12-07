import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { ok } from "@/lib/api/responses";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-workers");
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const approval = searchParams.get("approval");
  const villageId = auth.profile.village_id;

  const [{ data: profiles }, { data: workerProfiles }, { data: skills }, { data: categories }] =
    await Promise.all([
      auth.supabase
        .from("profiles")
        .select("id, display_name, phone")
        .eq("village_id", villageId)
        .eq("role", "worker"),
      auth.supabase.from("worker_profiles").select("user_id, approval, availability"),
      auth.supabase.from("worker_skills").select("worker_id, category_id"),
      auth.supabase
        .from("service_categories")
        .select("*")
        .eq("village_id", villageId)
        .eq("active", true)
        .order("title", { ascending: true }),
    ]);

  const wpMap = new Map((workerProfiles ?? []).map((w) => [w.user_id, w]));
  const skillMap = new Map<string, string[]>();
  for (const s of skills ?? []) {
    const arr = skillMap.get(s.worker_id) ?? [];
    arr.push(s.category_id);
    skillMap.set(s.worker_id, arr);
  }

  let workers = (profiles ?? []).map((p) => {
    const wp = wpMap.get(p.id);
    return {
      user_id: p.id,
      display_name: p.display_name,
      phone: p.phone,
      approval: wp?.approval ?? "pending",
      availability: wp?.availability ?? false,
      skillIds: skillMap.get(p.id) ?? [],
    };
  });

  if (approval) {
    workers = workers.filter((w) => w.approval === approval);
  }

  return ok({ workers, categories: categories ?? [] });
}
