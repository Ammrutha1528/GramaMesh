"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import type { UserRole } from "@/types/domain";

export interface UnifiedProfileData {
  display_name: string;
  phone: string | null;
  phone_verified_at: string | null;
  email: string | null;
  email_verified: boolean;
  avatar_url: string | null;
  address: string;
  bio: string;
  role: UserRole;
  created_at?: string;
}

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

export function UnifiedProfileCard({
  roleTitle,
  initial,
}: {
  roleTitle: string;
  initial?: Partial<UnifiedProfileData>;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState(initial?.display_name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [phoneVerifiedAt, setPhoneVerifiedAt] = useState<string | null>(
    initial?.phone_verified_at ?? null
  );
  const [email, setEmail] = useState(initial?.email ?? "");
  const [emailVerified, setEmailVerified] = useState(Boolean(initial?.email_verified));
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initial?.avatar_url ?? null);
  const [address, setAddress] = useState(initial?.address ?? "");
  const [bio, setBio] = useState(initial?.bio ?? "");

  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [smsOtpSent, setSmsOtpSent] = useState(false);
  const [smsOtpCode, setSmsOtpCode] = useState("");

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/profile", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((j) => {
        if (!active || !j?.data) return;
        const d = j.data as UnifiedProfileData;
        setDisplayName(d.display_name ?? "");
        setPhone(d.phone ?? "");
        setPhoneVerifiedAt(d.phone_verified_at ?? null);
        setEmail(d.email ?? "");
        setEmailVerified(Boolean(d.email_verified));
        setAvatarUrl(d.avatar_url ?? null);
        setAddress(d.address ?? "");
        setBio(d.bio ?? "");
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setError(j?.error?.message ?? "Failed to upload profile photo.");
        return;
      }
      setAvatarUrl(dataUrl);
      setMessage("Profile photo uploaded.");
    } catch {
      setError("Could not process image. Please choose a valid JPG, PNG, or WebP file.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAvatar() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatarUrl: "" }),
    });
    setBusy(false);
    if (res.ok) {
      setAvatarUrl(null);
      setMessage("Profile photo removed.");
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setBusy(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName,
        address,
        bio,
        email: email.trim() || undefined,
      }),
    });
    setBusy(false);
    const j = await res.json().catch(() => null);
    if (!res.ok) {
      setError(j?.error?.message ?? "Failed to update profile.");
      return;
    }
    setMessage(j?.data?.emailMessage ?? "Profile details saved.");
    window.dispatchEvent(
      new CustomEvent("gramamesh:profile-updated", { detail: { displayName } })
    );
  }

  async function sendVerification(channel: "email" | "sms") {
    setError(null);
    setMessage(null);
    const target = channel === "email" ? email.trim() : phone.trim();
    if (!target) {
      setError(`Enter a valid ${channel === "email" ? "email address" : "mobile number"} first.`);
      return;
    }
    setBusy(true);
    const res = await fetch("/api/profile/verify-contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, target }),
    });
    setBusy(false);
    const j = await res.json().catch(() => null);
    if (!res.ok) {
      setError(j?.error?.message ?? `Failed to send ${channel} verification code.`);
      return;
    }
    if (channel === "email") {
      setEmailOtpSent(true);
      setMessage(`Verification code sent to ${target} via Brevo email.`);
    } else {
      setSmsOtpSent(true);
      setMessage(`OTP sent to ${target} via Vonage SMS.`);
    }
  }

  async function confirmVerification(channel: "email" | "sms") {
    setError(null);
    setMessage(null);
    const target = channel === "email" ? email.trim() : phone.trim();
    const code = channel === "email" ? emailOtpCode.trim() : smsOtpCode.trim();
    setBusy(true);
    const res = await fetch("/api/profile/verify-contact", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, target, code }),
    });
    setBusy(false);
    const j = await res.json().catch(() => null);
    if (!res.ok) {
      setError(j?.error?.message ?? "Verification failed.");
      return;
    }
    if (channel === "email") {
      setEmailVerified(true);
      setEmailOtpSent(false);
      setEmailOtpCode("");
      setMessage("Email verified successfully!");
    } else {
      setPhoneVerifiedAt(j?.data?.verifiedAt ?? new Date().toISOString());
      setSmsOtpSent(false);
      setSmsOtpCode("");
      setMessage("Mobile number verified successfully!");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{roleTitle}</h1>
        <p className="text-sm text-slate-600">
          Manage your profile photo, personal details, and email/mobile verification.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-[#064E3B]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Avatar & Identity Card */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-emerald-200 bg-slate-100 flex items-center justify-center">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayName || "Profile"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-9 w-9 text-slate-400" />
              )}
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">{displayName || "User"}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-[#064E3B] border border-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {emailVerified || phoneVerifiedAt ? "Contact Verified" : "Verification Pending"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleAvatarChange}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera className="h-4 w-4" />
              Upload Photo
            </Button>
            {avatarUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={removeAvatar}
                className="text-red-600 border-red-200 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Remove
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Personal Details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Personal &amp; Address Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium mb-1">
                  Full / Display Name
                </label>
                <Input
                  id="profile-name"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="profile-address" className="block text-sm font-medium mb-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    Village / Street Address
                  </span>
                </label>
                <Input
                  id="profile-address"
                  placeholder="Ward, street, or landmark"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="profile-bio" className="block text-sm font-medium mb-1">
                About / Notes
              </label>
              <Textarea
                id="profile-bio"
                rows={2}
                placeholder="Optional short bio, preferred hours, or contact notes"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={busy}>
              Save Profile Details
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Email & Mobile Verification */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Email Verification via Brevo */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#064E3B]" />
                Email &amp; Verification
              </CardTitle>
              {emailVerified ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#064E3B]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified
                </span>
              ) : (
                <span className="text-xs font-medium text-amber-700">Unverified</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label htmlFor="profile-email" className="block text-xs font-medium text-slate-600 mb-1">
                Email Address
              </label>
              <Input
                id="profile-email"
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || !email.trim()}
                onClick={() => void sendVerification("email")}
              >
                Send Verification Code
              </Button>
            </div>

            {emailOtpSent && (
              <div className="flex gap-2 pt-1">
                <Input
                  placeholder="6-digit email code"
                  value={emailOtpCode}
                  onChange={(e) => setEmailOtpCode(e.target.value)}
                />
                <Button
                  type="button"
                  variant="emerald"
                  size="sm"
                  disabled={busy}
                  onClick={() => void confirmVerification("email")}
                >
                  Verify
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Mobile Verification via Vonage SMS */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#064E3B]" />
                Mobile Number &amp; SMS OTP
              </CardTitle>
              {phoneVerifiedAt ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#064E3B]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified
                </span>
              ) : (
                <span className="text-xs font-medium text-amber-700">Unverified</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-600 mb-1">
                Mobile Number (+91...)
              </label>
              <Input
                id="profile-phone"
                type="tel"
                placeholder="+919876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || !phone.trim()}
                onClick={() => void sendVerification("sms")}
              >
                Send SMS OTP
              </Button>
            </div>

            {smsOtpSent && (
              <div className="flex gap-2 pt-1">
                <Input
                  placeholder="6-digit SMS OTP"
                  value={smsOtpCode}
                  onChange={(e) => setSmsOtpCode(e.target.value)}
                />
                <Button
                  type="button"
                  variant="emerald"
                  size="sm"
                  disabled={busy}
                  onClick={() => void confirmVerification("sms")}
                >
                  Verify
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
