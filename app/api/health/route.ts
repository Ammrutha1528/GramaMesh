import { ok } from "@/lib/api/responses";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  return ok({
    status: "ok",
    version: "1.0.0",
    supabaseConfigured: isSupabaseConfigured(),
    timestamp: new Date().toISOString(),
  });
}
