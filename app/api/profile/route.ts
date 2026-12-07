import { NextRequest } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { sendWorkerEmail } from "@/lib/notifications/dispatch-alerts";

const extendedProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{7,14}$/, "Enter a valid phone number with country code (e.g. +919876543210)")
    .optional(),
  email: z.string().trim().email("Enter a valid email address").optional(),
  address: z.string().trim().max(240).optional(),
  bio: z.string().trim().max(300).optional(),
  avatarUrl: z
    .string()
    .max(450_000, "Profile photo is too large (max ~300 KB)")
    .refine(
      (v) => v === "" || v.startsWith("data:image/") || v.startsWith("https://"),
      "Invalid image format"
    )
    .optional(),
});

export async function GET() {
  const auth = await requireApiAuth(undefined, "profile-read");
  if ("error" in auth) return auth.error;

  const { data: userData } = await auth.supabase.auth.getUser();
  const user = userData?.user;
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;

  return ok({
    ...auth.profile,
    email: user?.email ?? null,
    email_verified: Boolean(user?.email_confirmed_at || meta.custom_email_verified_at),
    avatar_url: typeof meta.avatar_url === "string" ? meta.avatar_url : null,
    address: typeof meta.address === "string" ? meta.address : "",
    bio: typeof meta.bio === "string" ? meta.bio : "",
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(undefined, "profile-write");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = extendedProfileSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(
      400,
      "VALIDATION_ERROR",
      issue?.message ?? "Invalid profile payload",
      String(issue?.path?.[0] ?? "")
    );
  }

  const d = parsed.data;
  const db = createServiceRoleClient() ?? auth.supabase;

  const profileUpdates: Record<string, unknown> = {};
  if (d.displayName !== undefined) profileUpdates.display_name = d.displayName;
  if (d.phone !== undefined) {
    profileUpdates.phone = d.phone;
  }

  let updatedProfile = auth.profile;
  if (Object.keys(profileUpdates).length > 0) {
    const { data, error } = await db
      .from("profiles")
      .update(profileUpdates)
      .eq("id", auth.userId)
      .select("id, village_id, display_name, phone, phone_verified_at, role, active, created_at")
      .single();

    if (error || !data) {
      return fail(500, "UPDATE_FAILED", "Could not update profile");
    }
    updatedProfile = data;
  }

  const { data: userData } = await auth.supabase.auth.getUser();
  const existingMeta = (userData?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const nextMeta: Record<string, unknown> = { ...existingMeta };
  if (d.displayName !== undefined) nextMeta.display_name = d.displayName;
  if (d.address !== undefined) nextMeta.address = d.address;
  if (d.bio !== undefined) nextMeta.bio = d.bio;
  if (d.avatarUrl !== undefined) nextMeta.avatar_url = d.avatarUrl;

  const adminClient = createServiceRoleClient();
  if (adminClient) {
    await adminClient.auth.admin
      .updateUserById(auth.userId, { user_metadata: nextMeta })
      .catch(() => undefined);
  } else {
    await auth.supabase.auth.updateUser({ data: nextMeta }).catch(() => undefined);
  }

  let emailMessage: string | null = null;
  if (d.email && d.email !== userData?.user?.email) {
    const { error: emailErr } = await auth.supabase.auth.updateUser({ email: d.email });
    if (emailErr) {
      return fail(400, "EMAIL_UPDATE_FAILED", emailErr.message);
    }
    await sendWorkerEmail({
      to: d.email,
      subject: "GramaMesh: Confirm your updated email address",
      text: `Hello ${updatedProfile.display_name},\n\nYour GramaMesh account email update to ${d.email} was requested. Please check your inbox for the confirmation link.\n\n— GramaMesh`,
    }).catch(() => false);
    emailMessage = "Email update requested. Please check your inbox to confirm.";
  }

  return ok({
    ...updatedProfile,
    email: d.email ?? userData?.user?.email ?? null,
    email_verified: Boolean(
      userData?.user?.email_confirmed_at || existingMeta.custom_email_verified_at
    ),
    avatar_url: typeof nextMeta.avatar_url === "string" ? nextMeta.avatar_url : null,
    address: typeof nextMeta.address === "string" ? nextMeta.address : "",
    bio: typeof nextMeta.bio === "string" ? nextMeta.bio : "",
    emailMessage,
  });
}
