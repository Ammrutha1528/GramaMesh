import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/domain";

export interface AuthContext {
  userId: string;
  email: string | null;
  profile: Profile;
}

export async function getServerAuthContext(): Promise<AuthContext | null> {
  await connection();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, village_id, display_name, phone, phone_verified_at, role, active, created_at")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.active) return null;

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: profile as Profile,
  };
}

export async function requireRole(allowedRoles: UserRole[]): Promise<AuthContext> {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  if (!allowedRoles.includes(ctx.profile.role)) {
    const fallback =
      ctx.profile.role === "admin"
        ? "/admin"
        : ctx.profile.role === "worker"
          ? "/worker"
          : "/resident";
    redirect(fallback);
  }
  return ctx;
}
