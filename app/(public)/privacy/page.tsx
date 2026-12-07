import Link from "next/link";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Footer";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Navbar />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
        <Link href="/" className="text-sm font-medium text-emerald-700 hover:underline">
          ← Back to Home
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Privacy &amp; Location Policy</h1>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <p>
            <strong>Consent-Based Location:</strong> Resident service locations are captured only when submitting a request, with map pin and manual address fallbacks if GPS is declined. Worker locations are captured only while explicitly Online and are purged when Offline or after 24 hours.
          </p>
          <p>
            <strong>Private Household Details:</strong> Exact addresses and coordinates are never public. Pre-acceptance job offers display only category, summary, priority, and distance band. Full service address is revealed solely to the assigned worker and village administrator.
          </p>
          <p>
            <strong>Media &amp; Data Minimization:</strong> Uploaded photos are stored in a private bucket with signed, short-TTL URLs. No national identity documents or payment card details are collected in V1.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
