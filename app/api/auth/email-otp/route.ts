import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { sendWorkerEmail } from "@/lib/notifications/dispatch-alerts";

const COOKIE_NAME = "gm_email_otp";

const sendSchema = z.object({
  purpose: z.enum(["register", "login"]),
  email: z.string().trim().email("Enter a valid email address"),
});

const verifyRegisterSchema = z.object({
  purpose: z.literal("register"),
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().trim().min(2).max(80),
  phone: z.string().trim().optional(),
  role: z.enum(["resident", "worker"]),
  villageId: z.string().uuid(),
  selectedSkills: z.array(z.string().uuid()).optional(),
});

const verifyLoginSchema = z.object({
  purpose: z.literal("login"),
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP"),
});

function getSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.DISPATCH_SECRET ||
    "gramamesh-local-secret"
  );
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyPayload(token: string): {
  purpose: "register" | "login";
  email: string;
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
  const body = await req.json().catch(() => null);
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Valid email is required.");
  }

  const email = parsed.data.email.toLowerCase();
  const admin = createServiceRoleClient();
  if (!admin) {
    return fail(503, "SERVICE_UNAVAILABLE", "Auth service unavailable.");
  }

  if (parsed.data.purpose === "login") {
    // Check that an account exists for this email before issuing a login OTP
    const { data: linkProbe, error: probeErr } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (probeErr || !linkProbe?.user) {
      return fail(404, "USER_NOT_FOUND", "No GramaMesh account found for this email. Please register first.");
    }
  }

  const code = String(crypto.randomInt(100000, 999999));
  const sent = await sendWorkerEmail({
    to: email,
    subject:
      parsed.data.purpose === "register"
        ? "GramaMesh Registration OTP"
        : "GramaMesh Sign-In OTP",
    text: `Hello,\n\nYour GramaMesh 6-digit verification OTP is: ${code}\n\nThis code is valid for 10 minutes. Do not share it with anyone.\n\n— GramaMesh`,
  });

  if (!sent) {
    return fail(
      503,
      "EMAIL_DELIVERY_FAILED",
      "Could not send OTP via Brevo email. Please check your email address or try again."
    );
  }

  const token = signPayload({
    purpose: parsed.data.purpose,
    email,
    code,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const res = ok({ sent: true, email });
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const rawCookie = req.cookies.get(COOKIE_NAME)?.value;
  if (!rawCookie) {
    return fail(400, "OTP_EXPIRED", "No active email OTP found. Please request a new OTP.");
  }

  const tokenData = verifyPayload(rawCookie);
  if (!tokenData || tokenData.exp < Date.now()) {
    return fail(400, "OTP_EXPIRED", "Your email OTP expired. Please request a new OTP.");
  }

  const admin = createServiceRoleClient();
  if (!admin) {
    return fail(503, "SERVICE_UNAVAILABLE", "Auth service unavailable.");
  }

  if (body?.purpose === "login") {
    const parsed = verifyLoginSchema.safeParse(body);
    if (!parsed.success) {
      return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid OTP payload.");
    }
    const email = parsed.data.email.toLowerCase();
    if (
      tokenData.purpose !== "login" ||
      tokenData.email !== email ||
      tokenData.code !== parsed.data.code
    ) {
      return fail(400, "INVALID_OTP", "Incorrect email OTP. Please check and try again.");
    }

    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (linkErr || !linkData?.properties?.hashed_token) {
      return fail(500, "SIGNIN_FAILED", "Could not generate sign-in session.");
    }

    const res = ok({ verified: true, tokenHash: linkData.properties.hashed_token });
    res.cookies.delete(COOKIE_NAME);
    return res;
  }

  const parsed = verifyRegisterSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid registration details.");
  }

  const d = parsed.data;
  const email = d.email.toLowerCase();
  if (
    tokenData.purpose !== "register" ||
    tokenData.email !== email ||
    tokenData.code !== d.code
  ) {
    return fail(400, "INVALID_OTP", "Incorrect email OTP. Please check and try again.");
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password: d.password,
    email_confirm: true,
    user_metadata: {
      display_name: d.displayName,
      phone: d.phone || undefined,
      requested_role: d.role,
      village_id: d.villageId,
      requested_skills: d.role === "worker" ? d.selectedSkills : undefined,
      custom_email_verified_at: new Date().toISOString(),
    },
  });

  if (createErr || !created?.user) {
    return fail(400, "REGISTRATION_FAILED", createErr?.message ?? "Could not create account.");
  }

  const res = ok({ verified: true, userId: created.user.id, email });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
