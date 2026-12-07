import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { adminAssignRequestSchema, uuidSchema } from "@/lib/validation/schemas";
import { notifyWorkerById } from "@/lib/notifications/dispatch-alerts";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["admin"], "admin-assign");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = adminAssignRequestSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid assignment payload");
  }

  const { data, error } = await auth.supabase.rpc("admin_assign_or_reassign_request", {
    p_request_id: id,
    p_worker_id: parsed.data.workerId,
    p_reason: parsed.data.reason,
  });

  if (error) return mapRpcError(error);

  if (parsed.data.workerId) {
    void notifyWorkerById({
      workerId: parsed.data.workerId,
      subject: "GramaMesh: New Job Assigned to You",
      message: `A village administrator assigned a service request (${id.slice(0, 8)}) to you. Note: ${parsed.data.reason}. Open your Worker Dashboard to view details.`,
    });
  }

  return ok(data);
}
