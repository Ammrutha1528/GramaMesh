import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { UnifiedProfileCard } from "@/components/shared/UnifiedProfileCard";

async function AdminProfileInner() {
  const ctx = await requireRole(["admin"]);
  return (
    <div className="max-w-3xl">
      <UnifiedProfileCard
        roleTitle="Admin Profile & Verification"
        initial={{
          display_name: ctx.profile.display_name,
          phone: ctx.profile.phone,
          phone_verified_at: ctx.profile.phone_verified_at,
        }}
      />
    </div>
  );
}

export default function AdminProfilePage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-slate-200" />}>
      <AdminProfileInner />
    </Suspense>
  );
}
