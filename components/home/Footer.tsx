import Link from "next/link";
import { GramaMeshLogo } from "@/components/shared/GramaMeshLogo";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-3">
            <GramaMeshLogo size="sm" />
            <p className="text-xs leading-relaxed text-slate-500">
              GPS-enabled village services and civic issue resolution platform. Built for transparent local coordination.
            </p>
          </div>

          {/* Platform */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/#services" className="hover:text-slate-900">
                  Service Catalog
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-slate-900">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#geomesh" className="hover:text-slate-900">
                  GeoMesh Dispatch
                </Link>
              </li>
              <li>
                <Link href="/register?role=worker" className="hover:text-slate-900">
                  Join as a Worker
                </Link>
              </li>
            </ul>
          </div>

          {/* Account & Support */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Support
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/login" className="hover:text-slate-900">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-slate-900">
                  Create Account
                </Link>
              </li>
              <li>
                <Link href="/reset-password" className="hover:text-slate-900">
                  Reset Password
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:text-slate-900">
                  Help &amp; Escalation
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Privacy */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Legal &amp; Privacy
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/privacy" className="hover:text-slate-900">
                  Privacy &amp; Location Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-slate-900">
                  Terms of Pilot Use
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500">
          <p>&copy; 2026 GramaMesh Pilot. All rights reserved.</p>
          <p>Privacy-first village coordination • No background GPS surveillance</p>
        </div>
      </div>
    </footer>
  );
}
