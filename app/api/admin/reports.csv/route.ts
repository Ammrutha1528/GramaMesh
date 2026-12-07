import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { escapeCsvCell } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-reports-csv");
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  let query = auth.supabase
    .from("service_requests")
    .select("id, status, priority, summary, created_at, updated_at, service_categories(slug, type)")
    .eq("village_id", auth.profile.village_id)
    .order("created_at", { ascending: false })
    .limit(5000);

  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);

  const { data: rows } = await query;

  const header = ["request_id", "category_slug", "category_type", "status", "priority", "summary", "created_at", "updated_at"];
  const lines = [header.join(",")];

  for (const r of rows ?? []) {
    const cat = r.service_categories as unknown as { slug?: string; type?: string } | null;
    lines.push(
      [
        escapeCsvCell(r.id),
        escapeCsvCell(cat?.slug ?? ""),
        escapeCsvCell(cat?.type ?? ""),
        escapeCsvCell(r.status),
        escapeCsvCell(r.priority),
        escapeCsvCell(r.summary),
        escapeCsvCell(r.created_at),
        escapeCsvCell(r.updated_at),
      ].join(",")
    );
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gramaconnect-report.csv"`,
    },
  });
}
