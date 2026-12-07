import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "./rate-limit";
import { fail } from "./responses";
import type { Profile, UserRole } from "@/types/domain";

export async function requireApiAuth(
  allowedRoles?: UserRole[],
  rateLimitKeyPrefix = "api"
) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: fail(503, "SERVICE_UNAVAILABLE", "Supabase credentials not configured yet") };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: fail(401, "UNAUTHENTICATED", "Authentication required") };
  }

  if (!checkRateLimit(`${rateLimitKeyPrefix}:${user.id}`, 120, 60_000)) {
    return { error: fail(429, "RATE_LIMITED", "Too many requests; please slow down") };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, village_id, display_name, phone, phone_verified_at, role, active, created_at")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.active) {
    return { error: fail(403, "FORBIDDEN", "Account inactive or missing profile") };
  }

  if (allowedRoles && !allowedRoles.includes(profile.role as UserRole)) {
    return { error: fail(403, "FORBIDDEN", "Insufficient role permissions") };
  }

  return {
    supabase,
    userId: user.id,
    profile: profile as Profile,
  };
}
