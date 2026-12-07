"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Crosshair, Eye, EyeOff, Loader2, Mail, Phone, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

const DEFAULT_VILLAGES = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Peddapalli Pilot Village", district: "Peddapalli" },
];

const COPY = {
  en: {
    title: "Create your account",
    subtitle: "Join your village as a Resident or Service Worker.",
    regAs: "I am registering as",
    resident: "Resident",
    worker: "Service Worker",
    workerNote:
      "Worker accounts start as Pending Verification (1 active job at a time). An admin approves your profile and skills before you receive offers.",
    emailTab: "Email",
    otpTab: "Mobile OTP",
    villageLabel: "Your Village",
    detecting: "Detecting your location...",
    recheckGps: "Re-check GPS",
    fullName: "Full name",
    phoneOptional: "Mobile number (for job contact & alerts)",
    phoneRequired: "Mobile number",
    emailLabel: "Email address",
    passwordLabel: "Password (min 8 characters)",
    skillsLabel: "Service skills (select your trades)",
    regResidentBtn: "Register as Resident",
    regWorkerBtn: "Register as Service Worker",
    sendOtpBtn: "Send Verification OTP",
    otpSentLabel: "6-digit OTP sent to",
    verifyCreateBtn: "Verify & Create Account",
    alreadyReg: "Already registered?",
    signIn: "Sign in",
    tagline: "Every need. One connected village.",
    sideSub: "Connecting local needs with local expertise.",
  },
  te: {
    title: "కొత్త ఖాతా తెరవండి",
    subtitle: "మీ గ్రామంలో నివాసిగా లేదా వర్కర్‌గా చేరండి.",
    regAs: "నేను ఇలా నమోదు అవుతున్నాను",
    resident: "గ్రామ నివాసి",
    worker: "సర్వీస్ వర్కర్",
    workerNote:
      "వర్కర్ ఖాతాలు ముందుగా పరిశీలనలో ఉంటాయి. అడ్మిన్ ఆమోదించిన తర్వాత మీకు దగ్గరి పనులు వస్తాయి.",
    emailTab: "ఇమెయిల్",
    otpTab: "మొబైల్ OTP",
    villageLabel: "మీ గ్రామం",
    detecting: "మీ లొకేషన్ గుర్తిస్తున్నాము...",
    recheckGps: "మళ్ళీ GPS చెక్ చేయండి",
    fullName: "పూర్తి పేరు",
    phoneOptional: "మొబైల్ నంబర్ (సమాచారం కోసం)",
    phoneRequired: "మొబైల్ నంబర్",
    emailLabel: "ఇమెయిల్ చిరునామా",
    passwordLabel: "పాస్‌వర్డ్ (కనీసం 8 అక్షరాలు)",
    skillsLabel: "మీకు తెలిసిన పనులు (ఎంచుకోండి)",
    regResidentBtn: "నివాసిగా నమోదు అవ్వండి",
    regWorkerBtn: "వర్కర్‌గా నమోదు అవ్వండి",
    sendOtpBtn: "OTP పంపండి",
    otpSentLabel: "6 అంకెల OTP పంపబడింది:",
    verifyCreateBtn: "OTP నిర్ధారించి ఖాతా తెరవండి",
    alreadyReg: "ఇప్పటికే ఖాతా ఉందా?",
    signIn: "లాగిన్ అవ్వండి",
    tagline: "ప్రతి అవసరం. ఒకే గ్రామ వేదిక.",
    sideSub: "మీ ఇంటి దగ్గర నమ్మకమైన నిపుణులను సులభంగా పొందండి.",
  },
};

interface PublicCategoryOption {
  id: string;
  slug: string;
  title: string;
  type: "private" | "civic";
}

function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return "";
  if (cleaned.startsWith("+")) return cleaned;
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  return cleaned;
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = searchParams.get("role") === "worker" ? "worker" : "resident";
  const { lang } = useHomeLang();
  const t = lang === "te" ? COPY.te : COPY.en;
  const s = getAppStrings(lang);

  const [mode, setMode] = useState<"email" | "otp">("email");
  const [role, setRole] = useState<"resident" | "worker">(initialRole);
  const [villages, setVillages] = useState(DEFAULT_VILLAGES);
  const [villageId, setVillageId] = useState(DEFAULT_VILLAGES[0].id);
  const [categories, setCategories] = useState<PublicCategoryOption[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [detectingVillage, setDetectingVillage] = useState(false);
  const [villageNotice, setVillageNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const autoDetectVillage = useCallback((silentOnDeny = false) => {
    if (!navigator.geolocation) {
      if (!silentOnDeny) {
        setError("Location is not supported in this browser. Please choose your village from the list.");
      }
      return;
    }
    setDetectingVillage(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/villages/detect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            }),
          });
          const json = await res.json();
          if (!res.ok) {
            setError(json?.error?.message ?? "Could not check service availability for your location.");
          } else if (json?.data?.available && json.data.village) {
            const detected = json.data.village;
            setVillages((prev) =>
              prev.some((v) => v.id === detected.id) ? prev : [...prev, detected]
            );
            setVillageId(detected.id);
            setVillageNotice(json.data.message);
            setError(null);
          } else {
            setVillageNotice(null);
            setError(
              json?.data?.message ??
                "Service is not available in your area yet. Please choose a supported village."
            );
          }
        } catch {
          if (!silentOnDeny) {
            setError("Could not check your area right now. Please select your village manually.");
          }
        } finally {
          setDetectingVillage(false);
        }
      },
      () => {
        setDetectingVillage(false);
        if (!silentOnDeny) {
          setError("Location permission was denied. Please pick your village from the list.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    let active = true;

    // Automatically detect village & service availability on page load without clicking a button
    const detectTimer = window.setTimeout(() => {
      if (active) autoDetectVillage(true);
    }, 0);

    fetch("/api/categories")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && Array.isArray(j?.data)) {
          setCategories(j.data);
        }
      })
      .catch(() => {});

    const supabase = createClient();
    if (supabase) {
      supabase
        .from("villages")
        .select("id, name, district")
        .eq("active", true)
        .order("name", { ascending: true })
        .then(({ data }) => {
          if (active && data && data.length > 0) {
            setVillages(data);
            setVillageId((prev) => (data.some((v) => v.id === prev) ? prev : data[0].id));
          }
        });
    }
    return () => {
      active = false;
      window.clearTimeout(detectTimer);
    };
  }, [autoDetectVillage]);

  function toggleSkill(catId: string) {
    setSelectedSkills((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  async function sendRegisterEmailOtp() {
    setError(null);
    setInfo(null);
    const formattedPhone = phone.trim() ? normalizeIndianPhone(phone) : "";
    if (formattedPhone && !/^\+[1-9]\d{7,14}$/.test(formattedPhone)) {
      setError("Enter a valid 10-digit mobile number or E.164 format (e.g., +919876543210).");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/auth/email-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose: "register", email: email.trim() }),
    });
    setLoading(false);
    const j = await res.json().catch(() => null);
    if (!res.ok) {
      setError(j?.error?.message ?? "Failed to send email verification OTP.");
      return;
    }
    setEmailOtpSent(true);
    setInfo(`6-digit verification OTP sent to ${email.trim()}. Check your inbox.`);
  }

  async function handleEmailRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!emailOtpSent) {
      await sendRegisterEmailOtp();
      return;
    }

    setError(null);
    setInfo(null);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase credentials are not configured yet in .env.local.");
      return;
    }

    const formattedPhone = phone.trim() ? normalizeIndianPhone(phone) : "";
    setLoading(true);
    const verifyRes = await fetch("/api/auth/email-otp", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purpose: "register",
        email: email.trim(),
        code: emailOtpCode.trim(),
        password,
        displayName: displayName.trim(),
        phone: formattedPhone || undefined,
        role,
        villageId,
        selectedSkills: role === "worker" ? selectedSkills : undefined,
      }),
    });
    const verifyJson = await verifyRes.json().catch(() => null);
    if (!verifyRes.ok) {
      setLoading(false);
      setError(verifyJson?.error?.message ?? "Invalid email OTP.");
      return;
    }

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (signInErr) {
      setInfo("Account verified and created! Please sign in on the login page.");
      router.push("/login");
      return;
    }

    router.push(role === "worker" ? "/worker" : "/resident");
    router.refresh();
  }

  async function handleSendOtpRegister(e: React.FormEvent) {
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
      options: {
        data: {
          display_name: displayName.trim(),
          phone: formatted,
          requested_role: role,
          village_id: villageId,
          requested_skills: role === "worker" ? selectedSkills : undefined,
        },
      },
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
    setInfo(`6-digit verification OTP sent to ${formatted}.`);
  }

  async function handleVerifyOtpRegister(e: React.FormEvent) {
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

    router.push(role === "worker" ? "/worker" : "/resident");
    router.refresh();
  }

  return (
    <AuthLayoutShell tagline={t.tagline} subtitle={t.sideSub}>
      <Card className="w-full shadow-lg border-slate-200">
        <CardHeader>
          <CardTitle>{t.title}</CardTitle>
          <CardDescription>{t.subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Role selector: strictly Resident or Worker only (never Admin) */}
          <div>
            <span className="block text-sm font-medium text-slate-800 mb-2">
              {t.regAs}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole("resident")}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-semibold transition-colors cursor-pointer ${
                  role === "resident"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.resident}
              </button>
              <button
                type="button"
                onClick={() => setRole("worker")}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-semibold transition-colors cursor-pointer ${
                  role === "worker"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.worker}
              </button>
            </div>
            {role === "worker" && (
              <p className="mt-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                {t.workerNote}
              </p>
            )}
          </div>

          {/* Auth mode switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("email");
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === "email" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Mail className="h-4 w-4" />
              {t.emailTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === "otp" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Phone className="h-4 w-4" />
              {t.otpTab}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {villageNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              {villageNotice}
            </div>
          )}

          {info && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              {info}
            </div>
          )}

          {mode === "email" ? (
            <form onSubmit={handleEmailRegister} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="reg-village" className="block text-sm font-medium text-slate-800">
                    {t.villageLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => autoDetectVillage(false)}
                    disabled={detectingVillage}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    {detectingVillage ? t.detecting : t.recheckGps}
                  </button>
                </div>
                <select
                  id="reg-village"
                  value={villageId}
                  onChange={(e) => setVillageId(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.district})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.fullName}
                </label>
                <Input
                  id="reg-name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Ananya Rao"
                />
              </div>

              <div>
                <label htmlFor="reg-email-phone" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.phoneOptional}
                </label>
                <Input
                  id="reg-email-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile or +919876543210"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.emailLabel}
                </label>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.passwordLabel}
                </label>
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    minLength={8}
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

              {role === "worker" && categories.length > 0 && (
                <div>
                  <span className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.skillsLabel}
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    {categories.map((cat) => {
                      const active = selectedSkills.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleSkill(cat.id)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {cat.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {emailOtpSent && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                  <label htmlFor="reg-email-otp" className="block text-sm font-medium text-emerald-950">
                    {t.otpSentLabel} {email.trim()}
                  </label>
                  <Input
                    id="reg-email-otp"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={emailOtpCode}
                    onChange={(e) => setEmailOtpCode(e.target.value)}
                    placeholder="Enter 6-digit email OTP"
                    className="bg-white"
                  />
                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => void sendRegisterEmailOtp()}
                      disabled={loading}
                      className="font-semibold text-emerald-800 hover:underline cursor-pointer"
                    >
                      Resend OTP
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
                      Change Email
                    </button>
                  </div>
                </div>
              )}

              <Button
                type="submit"
                variant="emerald"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                {emailOtpSent
                  ? t.verifyCreateBtn
                  : lang === "te"
                  ? "ఇమెయిల్ OTP పంపండి"
                  : "Send Email Verification OTP"}
              </Button>
            </form>
          ) : !otpSent ? (
            <form onSubmit={handleSendOtpRegister} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="reg-otp-village" className="block text-sm font-medium text-slate-800">
                    {t.villageLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => autoDetectVillage(false)}
                    disabled={detectingVillage}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    {detectingVillage ? t.detecting : t.recheckGps}
                  </button>
                </div>
                <select
                  id="reg-otp-village"
                  value={villageId}
                  onChange={(e) => setVillageId(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.district})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="reg-otp-name" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.fullName}
                </label>
                <Input
                  id="reg-otp-name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Ananya Rao"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.phoneRequired}
                </label>
                <Input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile or +919876543210"
                />
              </div>

              {role === "worker" && categories.length > 0 && (
                <div>
                  <span className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.skillsLabel}
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    {categories.map((cat) => {
                      const active = selectedSkills.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleSkill(cat.id)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {cat.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <Button
                type="submit"
                variant="emerald"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={loading}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t.sendOtpBtn}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtpRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-otp-code" className="block text-sm font-medium text-slate-800 mb-1">
                  {t.otpSentLabel} {phone}
                </label>
                <Input
                  id="reg-otp-code"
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
                {t.verifyCreateBtn}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-slate-600">
            {t.alreadyReg}{" "}
            <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
              {t.signIn}
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayoutShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <RegisterForm />
    </Suspense>
  );
}
