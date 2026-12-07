import nodemailer from "nodemailer";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { structuredLog } from "@/lib/utils";

export interface AlertDeliveryResult {
  emailSent: boolean;
  smsSent: boolean;
}

export async function sendWorkerEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<boolean> {
  const host = process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com";
  const port = Number(process.env.BREVO_SMTP_PORT || "587");
  const user = process.env.BREVO_SMTP_USER;
  const pass = process.env.BREVO_SMTP_PASS;
  const fromEmail = process.env.BREVO_SENDER_EMAIL;

  if (!user || !pass || !fromEmail) {
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: false,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: `"GramaMesh" <${fromEmail}>`,
      to: params.to,
      subject: params.subject,
      text: params.text,
    });
    return true;
  } catch (err) {
    structuredLog("warn", "worker_alert.email_failed", {
      error: err instanceof Error ? err.message : "SMTP error",
    });
    return false;
  }
}

export async function sendWorkerSms(params: {
  to: string;
  text: string;
}): Promise<boolean> {
  const apiKey = process.env.VONAGE_API_KEY;
  const apiSecret = process.env.VONAGE_API_SECRET;
  const from = process.env.VONAGE_FROM || "GramaMesh";

  if (!apiKey || !apiSecret) {
    return false;
  }

  const normalizedTo = params.to.replace(/^\+/, "").replace(/\s+/g, "");
  if (!/^\d{10,15}$/.test(normalizedTo)) {
    return false;
  }

  try {
    const res = await fetch("https://rest.nexmo.com/sms/json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        api_secret: apiSecret,
        to: normalizedTo,
        from,
        text: params.text,
      }),
    });
    const json = await res.json();
    const status = json?.messages?.[0]?.status;
    if (status !== "0") {
      structuredLog("warn", "worker_alert.sms_rejected", {
        vonageStatus: status,
        reason: json?.messages?.[0]?.["error-text"],
      });
      return false;
    }
    return true;
  } catch (err) {
    structuredLog("warn", "worker_alert.sms_failed", {
      error: err instanceof Error ? err.message : "Vonage error",
    });
    return false;
  }
}

export async function notifyWorkerById(params: {
  workerId: string;
  subject: string;
  message: string;
}): Promise<AlertDeliveryResult> {
  const admin = createServiceRoleClient();
  if (!admin) return { emailSent: false, smsSent: false };

  const [{ data: userResp }, { data: profile }] = await Promise.all([
    admin.auth.admin.getUserById(params.workerId),
    admin
      .from("profiles")
      .select("phone, display_name")
      .eq("id", params.workerId)
      .maybeSingle(),
  ]);

  const email = userResp?.user?.email ?? null;
  const phone = profile?.phone ?? userResp?.user?.phone ?? null;

  const [emailSent, smsSent] = await Promise.all([
    email
      ? sendWorkerEmail({ to: email, subject: params.subject, text: params.message })
      : Promise.resolve(false),
    phone
      ? sendWorkerSms({ to: phone, text: params.message })
      : Promise.resolve(false),
  ]);

  structuredLog("info", "worker_alert.dispatched", {
    workerId: params.workerId,
    emailSent,
    smsSent,
  });

  return { emailSent, smsSent };
}
