import Link from "next/link";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Footer";

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Navbar />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
        <Link href="/" className="text-sm font-medium text-emerald-700 hover:underline">
          ← Back to Home
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Terms of Pilot Use</h1>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <p>
            <strong>Pilot Scope:</strong> GramaMesh V1.0 is a village service coordination and civic issue tracking pilot. It is not an emergency, medical, or law-enforcement dispatch system.
          </p>
          <p>
            <strong>Estimates &amp; Payments:</strong> For household jobs, workers submit a cost estimate for resident approval before chargeable work. V1 records cash/manual payment status only and does not process online card transactions. Civic issue reports have no resident charge.
          </p>
          <p>
            <strong>Disputes &amp; Verification:</strong> Workers must be approved by a village administrator before receiving offers. Residents retain final confirmation or dispute rights on completed work.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
