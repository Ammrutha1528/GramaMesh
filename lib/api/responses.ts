import { NextResponse } from "next/server";
import type { ApiErrorResponse, ApiSuccessResponse } from "@/types/api";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json<ApiSuccessResponse<T>>({ data }, { status });
}

export function fail(
  status: number,
  code: string,
  message: string,
  field?: string
) {
  const body: ApiErrorResponse = {
    error: field ? { code, message, field } : { code, message },
  };
  return NextResponse.json<ApiErrorResponse>(body, { status });
}

export function mapRpcError(err: { code?: string; message?: string } | null | undefined) {
  const msg = err?.message ?? "Operation failed";
  if (msg.includes("UNAUTHENTICATED") || err?.code === "28000") {
    return fail(401, "UNAUTHENTICATED", "Authentication required");
  }
  if (msg.includes("FORBIDDEN") || err?.code === "42501") {
    return fail(403, "FORBIDDEN", "You are not authorized to perform this action");
  }
  if (msg.includes("NOT_FOUND") || err?.code === "P0002") {
    return fail(404, "NOT_FOUND", "Requested resource was not found");
  }
  if (msg.includes("CONFLICT_") || msg.includes("INVALID_TRANSITION") || msg.includes("QUOTE_UNAVAILABLE") || msg.includes("WORKER_INELIGIBLE") || err?.code === "P0001") {
    return fail(409, "CONFLICT", "Request state changed or action is no longer eligible");
  }
  if (err?.code === "22023" || msg.includes("INVALID_")) {
    return fail(400, "VALIDATION_ERROR", "Invalid request parameters");
  }
  return fail(500, "INTERNAL_ERROR", "An unexpected server error occurred");
}
