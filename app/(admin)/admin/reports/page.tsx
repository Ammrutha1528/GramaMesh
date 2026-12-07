"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function AdminReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const downloadHref = `/api/admin/reports.csv?${params.toString()}`;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Reports &amp; CSV Export</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Export Village Service Records</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-slate-600">
            Exports restricted operational fields (ID, status, priority, category, timestamps) with formula-injection protection. Exact household coordinates and personal phone numbers are excluded.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">From date</label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">To date</label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <a
            href={downloadHref}
            download="gramaconnect-report.csv"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-medium text-white hover:bg-[#053D2E]"
          >
            <Download className="h-4 w-4" />
            Download CSV Report
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
