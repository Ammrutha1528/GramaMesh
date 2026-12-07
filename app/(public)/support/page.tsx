import Link from "next/link";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Footer";

export default function SupportPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Navbar />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
        <Link href="/" className="text-sm font-medium text-emerald-700 hover:underline">
          ← Back to Home
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Help &amp; Escalation</h1>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <p>
            <strong>Unassigned or Stalled Requests:</strong> If no nearby worker accepts within 90 seconds, requests automatically escalate to your Village Administrator queue for manual assignment.
          </p>
          <p>
            <strong>Disputes:</strong> If a completed job is unsatisfactory, select <em>Dispute Completion</em> on your request tracking page so your Village Administrator can review, reopen, or reassign the job.
          </p>
          <p>
            <strong>Emergency Hazards:</strong> For live electrical hazards, fires, or medical emergencies, contact local emergency authorities directly rather than submitting a standard service request.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
