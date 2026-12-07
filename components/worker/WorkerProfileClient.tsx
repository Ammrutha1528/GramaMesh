"use client";

import { UnifiedProfileCard } from "@/components/shared/UnifiedProfileCard";

export function WorkerProfileClient({
  initialDisplayName,
  initialPhone,
  initialPhoneVerifiedAt,
}: {
  initialDisplayName: string;
  initialPhone: string | null;
  initialPhoneVerifiedAt: string | null;
}) {
  return (
    <UnifiedProfileCard
      roleTitle="Personal & Contact Verification"
      initial={{
        display_name: initialDisplayName,
        phone: initialPhone ?? "",
        phone_verified_at: initialPhoneVerifiedAt,
      }}
    />
  );
}
