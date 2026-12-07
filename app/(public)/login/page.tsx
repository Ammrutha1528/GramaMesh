"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Phone, Lock, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

const COPY = {
  en: {
    title: "Sign in to your account",
    subtitle: "Sign in with Password, Email OTP, or Mobile OTP.",
    emailTab: "Password",
    emailOtpTab: "Email OTP",
    otpTab: "Mobile OTP",
    emailLabel: "Email address",
    passwordLabel: "Password",
    forgot: "Forgot password?",
    signIn: "Sign in",
    phoneLabel: "Mobile number",
    sendOtp: "Send OTP",
    otpLabel: "6-digit OTP sent to",
    verifySignIn: "Verify & Sign in",
    resendOtp: "Resend OTP",
    changeNum: "Change number",
    newTo: "New to GramaMesh?",
    createAcc: "Create an account",
    tagline: "Every need. One connected village.",
    sideSub: "Connecting local needs with local expertise.",
  },
  te: {
    title: "మీ ఖాతాలో లాగిన్ అవ్వండి",
    subtitle: "పాస్‌వర్డ్, ఇమెయిల్ OTP లేదా మొబైల్ OTP ద్వారా లాగిన్ అవ్వండి.",
    emailTab: "పాస్‌వర్డ్",
    emailOtpTab: "ఇమెయిల్ OTP",
    otpTab: "మొబైల్ OTP",
    emailLabel: "ఇమెయిల్ చిరునామా",
    passwordLabel: "పాస్‌వర్డ్",
    forgot: "పాస్‌వర్డ్ మర్చిపోయారా?",
    signIn: "లాగిన్ అవ్వండి",
    phoneLabel: "మొబైల్ నంబర్",
    sendOtp: "OTP పంపండి",
    otpLabel: "6 అంకెల OTP పంపబడింది:",
    verifySignIn: "OTP నిర్ధారించి లాగిన్ అవ్వండి",
    resendOtp: "మళ్ళీ OTP పంపండి",
    changeNum: "నంబర్ మార్చండి",
    newTo: "గ్రామామెష్‌కు కొత్తవారా?",
    createAcc: "కొత్త ఖాతా తెరవండి",
    tagline: "ప్రతి అవసరం. ఒకే గ్రామ వేదిక.",
    sideSub: "మీ ఇంటి దగ్గర నమ్మకమైన నిపుణులను సులభంగా పొందండి.",
  },
};

function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (cleaned.startsWith("+")) return cleaned;
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  return cleaned;
}

export default function LoginPage() {
  const router = useRouter();
  const { lang } = useHomeLang();
  const t = lang === "te" ? COPY.te : COPY.en;
  const s = getAppStrings(lang);

  const [mode, setMode] = useState<"email" | "email_otp" | "otp">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);

  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function redirectByServerRole() {
    const res = await fetch("/api/profile");
    if (!res.ok) {
      router.push("/resident");
      router.refresh();
      return;
    }
    const json = await res.json();
    const role = json?.data?.role;
    if (role === "admin") router.push("/admin");
    else if (role === "worker") router.push("/worker");
    else router.push("/resident");
    router.refresh();
  }

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase credentials are not configured yet in .env.local.");
      return;
    }
    setLoading(true);
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (authErr) {
      setError(authErr.message);
      return;
    }
    await redirectByServerRole();
  }

  async function handleSendEmailOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await fetch("/api/auth/email-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose: "login", email: email.trim() }),
    });
    setLoading(false);
    const j = await res.json().catch(() => null);
    if (!res.ok) {
      setError(j?.error?.message ?? "Failed to send email OTP.");
      return;
    }
    setEmailOtpSent(true);
    setInfo(`6-digit OTP sent to ${email.trim()}.`);
  }

  async function handleVerifyEmailOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase credentials are not configured yet in .env.local.");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/auth/email-otp", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purpose: "login",
        email: email.trim(),
        code: emailOtpCode.trim(),
      }),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j?.data?.tokenHash) {
      setLoading(false);
      setError(j?.error?.message ?? "Invalid email OTP.");
      return;
    }

    const { error: verifyErr } = await supabase.auth.verifyOtp({
      token_hash: j.data.tokenHash,
      type: "magiclink",
    });
    setLoading(false);
    if (verifyErr) {
      setError(verifyErr.message);
      return;
    }
    await redirectByServerRole();
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase credentials are not configured yet in .env.local.");
      return;
    }
    const formatted = normalizeIndianPhone(phone);
    if (!/^\+[1-9]\d{7,14}$/.test(formatted)) {
      setError("Enter a valid 10-digit mobile number or E.164 format (e.g., +919876543210).");
      return;
    }

    setLoading(true);
    const { error: otpErr } = await supabase.auth.signInWithOtp({
      phone: formatted,
    });
    setLoading(false);
    if (otpErr) {
      const msg = otpErr.message.toLowerCase();
      if (msg.includes("phone") || msg.includes("provider") || msg.includes("sms")) {
        setError(s.auth.otpDisabledHint);
      } else {
        setError(otpErr.message);
      }
      return;
    }
    setPhone(formatted);
    setOtpSent(true);
    setInfo(`6-digit OTP sent to ${formatted}.`);
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase credentials are not configured yet in .env.local.");
      return;
    }
    setLoading(true);
    const { error: verifyErr } = await supabase.auth.verifyOtp({
      phone: normalizeIndianPhone(phone),
      token: otpCode.trim(),
      type: "sms",
    });
    setLoading(false);
    if (verifyErr) {
      setError(verifyErr.message);
      return;
    }
    await redirectByServerRole();
  }

  return (
    <AuthLayoutShell tagline={t.tagline} subtitle={t.sideSub}>
      <Card className="w-full shadow-lg border-slate-200">
        <CardHeader>
          <CardTitle>{t.title}</CardTitle>
          <CardDescription>{t.subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("email");
                setError(null);
                setInfo(null);
              }}
              className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === "email" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Lock className="h-4 w-4 shrink-0" />
              {t.emailTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("email_otp");
                setError(null);
                setInfo(null);
              }}
              className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === "email_otp" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Mail className="h-4 w-4 shrink-0" />
              {t.emailOtpTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setError(null);
                setInfo(null);
              }}
              className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === "otp" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Phone className="h-4 w-4 shrink-0" />
              {t.otpTab}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              {info}
            </div>
          )}

          {mode === "email" ? (
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.emailLabel}
                </label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">
                    {t.passwordLabel}
                  </label>
                  <Link href="/reset-password" className="text-xs font-medium text-emerald-700 hover:underline">
                    {t.forgot}
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button
                type="submit"
                variant="emerald"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                {t.signIn}
              </Button>
            </form>
          ) : mode === "email_otp" ? (
            !emailOtpSent ? (
              <form onSubmit={handleSendEmailOtp} className="space-y-4">
                <div>
                  <label htmlFor="login-email-otp-addr" className="block text-sm font-medium text-slate-800 mb-1">
                    {t.emailLabel}
                  </label>
                  <Input
                    id="login-email-otp-addr"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <Button
                  type="submit"
                  variant="emerald"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                  disabled={loading}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                  {t.sendOtp}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
                <div>
                  <label htmlFor="login-email-otp-code" className="block text-sm font-medium text-slate-800 mb-1">
                    {t.otpLabel} {email}
                  </label>
                  <Input
                    id="login-email-otp-code"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={emailOtpCode}
                    onChange={(e) => setEmailOtpCode(e.target.value)}
                    placeholder="123456"
                  />
                </div>
                <Button
                  type="submit"
                  variant="emerald"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                  disabled={loading}
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t.verifySignIn}
                </Button>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => void handleSendEmailOtp()}
                    className="font-medium text-emerald-700 hover:underline cursor-pointer"
                  >
                    {t.resendOtp}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailOtpSent(false);
                      setEmailOtpCode("");
                      setInfo(null);
                    }}
                    className="text-slate-600 hover:underline cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </form>
            )
          ) : !otpSent ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label htmlFor="login-phone" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.phoneLabel}
                </label>
                <Input
                  id="login-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile or +919876543210"
                />
              </div>
              <Button
                type="submit"
                variant="emerald"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={loading}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t.sendOtp}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label htmlFor="login-otp" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.otpLabel} {phone}
                </label>
                <Input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                />
              </div>
              <Button
                type="submit"
                variant="emerald"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={loading}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t.verifySignIn}
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={handleSendOtp}
                  disabled={loading}
                >
                  {t.resendOtp}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="flex-1"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpCode("");
                  }}
                >
                  {t.changeNum}
                </Button>
              </div>
            </form>
          )}

          <p className="text-center text-sm text-slate-600">
            {t.newTo}{" "}
            <Link href="/register" className="font-semibold text-emerald-700 hover:underline">
              {t.createAcc}
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayoutShell>
  );
}
