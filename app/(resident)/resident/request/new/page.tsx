"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { LocationPickerMap, type LocationValue } from "@/components/maps/LocationPickerMap";
import type { RequestPriority, ServiceCategory } from "@/types/domain";

export default function NewRequestPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "";
  const initialType = searchParams.get("type") === "civic" ? "civic" : "private";

  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [typeFilter, setTypeFilter] = useState<"private" | "civic">(initialType);
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<RequestPriority>("normal");
  const [location, setLocation] = useState<LocationValue>({
    lat: null,
    lng: null,
    address: "",
    source: "pin",
    accuracyM: null,
  });
  const [clientRequestId] = useState(() => crypto.randomUUID());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  useEffect(() => {
    async function loadCategories() {
      const supabase = createClient();
      if (!supabase) return;
      const { data } = await supabase
        .from("service_categories")
        .select("id, village_id, slug, title, type, icon_key, active")
        .eq("active", true)
        .order("title", { ascending: true });
      if (data) {
        setCategories(data as ServiceCategory[]);
        if (initialCategory) {
          const found = data.find((c) => c.id === initialCategory);
          if (found) setTypeFilter(found.type as "private" | "civic");
        }
      }
    }
    loadCategories();
  }, [initialCategory]);

  const filteredCategories = categories.filter((c) => c.type === typeFilter);
  const selectedCategory = categories.find((c) => c.id === categoryId);

  async function handleSubmit() {
    setError(null);
    if (!categoryId) {
      setError("Please select a service category.");
      setStep(1);
      return;
    }
    if (summary.trim().length < 5 || description.trim().length < 10) {
      setError("Please provide a clear summary (min 5 chars) and description (min 10 chars).");
      setStep(2);
      return;
    }
    if (location.address.trim().length < 3) {
      setError("Please enter a street, landmark, or house address.");
      setStep(3);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId,
          summary: summary.trim(),
          description: description.trim(),
          priority,
          location,
          clientRequestId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to submit request.");
        setSubmitting(false);
        return;
      }
      setCreatedId(json.data.id);
    } catch {
      setError("Network error while submitting request. Your input has been preserved.");
    } finally {
      setSubmitting(false);
    }
  }

  if (createdId) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardContent className="flex flex-col items-center py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#064E3B]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">Request Submitted</h1>
          <p className="mt-2 text-sm text-slate-600">
            Reference ID: <span className="font-mono font-semibold">{createdId.slice(0, 8)}</span>
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {selectedCategory?.type === "civic"
              ? "Your civic report is pending admin review and assignment."
              : "Nearby verified workers in your village are being notified."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => router.push(`/resident/requests/${createdId}`)}>
              Track Request
            </Button>
            <Button variant="outline" onClick={() => router.push("/resident")}>
              Back to Home
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Service Request</h1>
        <p className="text-sm text-slate-600">Step {step} of 4</p>
      </div>

      {/* Progress indicator */}
      <div className="grid grid-cols-4 gap-2" aria-label="Wizard progress">
        {[1, 2, 3, 4].map((s) => (
          <div
            key={s}
            className={`h-2 rounded-full ${s <= step ? "bg-[#064E3B]" : "bg-slate-200"}`}
          />
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {step === 1 && "Step 1: Choose Service Category"}
            {step === 2 && "Step 2: Describe the Issue & Urgency"}
            {step === 3 && "Step 3: Service Location"}
            {step === 4 && "Step 4: Review & Submit"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {step === 1 && (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setTypeFilter("private")}
                  className={`min-h-[44px] rounded-lg text-sm font-medium cursor-pointer ${
                    typeFilter === "private" ? "bg-white text-[#064E3B] shadow-xs" : "text-slate-600"
                  }`}
                >
                  Household Service
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter("civic")}
                  className={`min-h-[44px] rounded-lg text-sm font-medium cursor-pointer ${
                    typeFilter === "civic" ? "bg-white text-[#064E3B] shadow-xs" : "text-slate-600"
                  }`}
                >
                  Civic / Public Issue
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {filteredCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex min-h-[56px] items-center gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      categoryId === cat.id
                        ? "border-[#064E3B] bg-emerald-50 text-[#064E3B]"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <CategoryIcon iconKey={cat.icon_key} className="h-5 w-5 shrink-0" />
                    <span className="text-sm font-medium">{cat.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="req-summary" className="block text-sm font-medium mb-1">
                  Short Summary <span className="text-red-600">*</span>
                </label>
                <Input
                  id="req-summary"
                  required
                  maxLength={140}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="e.g., Main switchboard sparking in kitchen"
                />
              </div>

              <div>
                <label htmlFor="req-desc" className="block text-sm font-medium mb-1">
                  Detailed Description <span className="text-red-600">*</span>
                </label>
                <Textarea
                  id="req-desc"
                  required
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue, access notes, or landmarks."
                />
              </div>

              <div>
                <label htmlFor="req-priority" className="block text-sm font-medium mb-1">
                  Urgency
                </label>
                <select
                  id="req-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as RequestPriority)}
                  className="flex min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="low">Low — Flexible timing</option>
                  <option value="normal">Normal — Standard service</option>
                  <option value="high">High — Needs prompt attention</option>
                  <option value="urgent">Urgent — Immediate non-emergency repair</option>
                </select>
              </div>
            </div>
          )}

          {step === 3 && (
            <LocationPickerMap
              value={location}
              onChange={setLocation}
              categoryId={categoryId}
            />
          )}

          {step === 4 && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div>
                <span className="text-slate-500">Category:</span>{" "}
                <span className="font-semibold">
                  {selectedCategory?.title ?? "Selected"} ({selectedCategory?.type})
                </span>
              </div>
              <div>
                <span className="text-slate-500">Summary:</span>{" "}
                <span className="font-semibold">{summary}</span>
              </div>
              <div>
                <span className="text-slate-500">Description:</span>{" "}
                <p className="mt-1 text-slate-700">{description}</p>
              </div>
              <div>
                <span className="text-slate-500">Urgency:</span>{" "}
                <span className="capitalize font-medium">{priority}</span>
              </div>
              <div>
                <span className="text-slate-500">Location ({location.source}):</span>{" "}
                <span className="font-medium">{location.address}</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={step === 1 || submitting}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            {step < 4 ? (
              <Button
                type="button"
                onClick={() => {
                  setError(null);
                  if (step === 1 && !categoryId) {
                    setError("Please select a category to continue.");
                    return;
                  }
                  if (step === 2 && (summary.trim().length < 5 || description.trim().length < 10)) {
                    setError("Enter a summary (5+ chars) and description (10+ chars).");
                    return;
                  }
                  if (step === 3 && location.address.trim().length < 3) {
                    setError("Enter a street or landmark address.");
                    return;
                  }
                  setStep((s) => Math.min(4, s + 1));
                }}
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" onClick={handleSubmit} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Request
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
