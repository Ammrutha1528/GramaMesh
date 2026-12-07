import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { sendWorkerEmail, sendWorkerSms } from "@/lib/notifications/dispatch-alerts";

const COOKIE_NAME = "gm_contact_verify";

const sendCodeSchema = z.object({
  channel: z.enum(["email", "sms"]),
  target: z.string().trim().min(5).max(160),
});

const confirmCodeSchema = z.object({
  channel: z.enum(["email", "sms"]),
  target: z.string().trim().min(5).max(160),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});

function getSecret(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.DISPATCH_SECRET || "gramamesh-local-secret";
}

function signToken(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): {
  userId: string;
  channel: "email" | "sms";
  target: string;
  code: string;
  exp: number;
} | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(undefined, "profile-verify-send");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = sendCodeSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "Valid channel (email/sms) and target are required.");
  }

  const { channel, target } = parsed.data;
  const code = String(crypto.randomInt(100000, 999999));

  let sent = false;
  if (channel === "email") {
    sent = await sendWorkerEmail({
      to: target,
      subject: "GramaMesh Verification Code",
      text: `Hello ${auth.profile.display_name},\n\nYour GramaMesh email verification code is: ${code}\n\nThis code expires in 10 minutes.\n\n— GramaMesh`,
    });
  } else {
    const formatted = /^\d{10}$/.test(target) ? `+91${target}` : target;
    sent = await sendWorkerSms({
      to: formatted,
      text: `GramaMesh verification code: ${code}. Valid for 10 minutes.`,
    });
  }

  if (!sent) {
    return fail(
      503,
      "DELIVERY_UNAVAILABLE",
      channel === "email"
        ? "Could not send email via Brevo SMTP. Check SMTP settings or try again."
        : "Could not send SMS via Vonage. Check phone format (+91...) or SMS balance."
    );
  }

  const token = signToken({
    userId: auth.userId,
    channel,
    target,
    code,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const res = ok({ sent: true, channel, target });
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(undefined, "profile-verify-confirm");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = confirmCodeSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid verification code");
  }

  const rawCookie = req.cookies.get(COOKIE_NAME)?.value;
  if (!rawCookie) {
    return fail(400, "CODE_EXPIRED", "No active verification request. Please request a new code.");
  }

  const payload = verifyToken(rawCookie);
  if (!payload || payload.exp < Date.now()) {
    return fail(400, "CODE_EXPIRED", "Verification code expired. Please request a new code.");
  }
  if (
    payload.userId !== auth.userId ||
    payload.channel !== parsed.data.channel ||
    payload.target !== parsed.data.target ||
    payload.code !== parsed.data.code
  ) {
    return fail(400, "INVALID_CODE", "Incorrect verification code.");
  }

  const nowIso = new Date().toISOString();
  const db = createServiceRoleClient() ?? auth.supabase;

  if (parsed.data.channel === "sms") {
    const formatted = /^\d{10}$/.test(parsed.data.target)
      ? `+91${parsed.data.target}`
      : parsed.data.target;
    await db
      .from("profiles")
      .update({ phone: formatted, phone_verified_at: nowIso })
      .eq("id", auth.userId);
  } else {
    const { data: userData } = await auth.supabase.auth.getUser();
    const existingMeta = (userData?.user?.user_metadata ?? {}) as Record<string, unknown>;
    const nextMeta = { ...existingMeta, custom_email_verified_at: nowIso };
    const adminClient = createServiceRoleClient();
    if (adminClient) {
      await adminClient.auth.admin.updateUserById(auth.userId, {
        email_confirm: true,
        user_metadata: nextMeta,
      });
    } else {
      await auth.supabase.auth.updateUser({ data: nextMeta });
    }
  }

  const res = ok({ verified: true, channel: parsed.data.channel, verifiedAt: nowIso });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
