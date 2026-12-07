"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  ClipboardList,
  Home,
  LayoutDashboard,
  LocateFixed,
  LogOut,
  MapPin,
  Megaphone,
  Settings,
  ShieldCheck,
  User,
  Users,
  FileBarChart,
  Grid,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/domain";
import { cn } from "@/lib/utils";
import { GramaMeshLogo } from "@/components/shared/GramaMeshLogo";
import { LanguageSwitcher, useHomeLang, type HomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";
import { getSharedLiveGps } from "@/lib/location/client-gps";

interface NavItem {
  href: string;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

function getNavItems(role: UserRole, unreadCount: number, lang: HomeLang): NavItem[] {
  const te = lang === "te";
  if (role === "resident") {
    return [
      { href: "/resident", label: te ? "హోమ్" : "Home", mobileLabel: te ? "హోమ్" : "Home", icon: Home },
      { href: "/resident/requests", label: te ? "నా అభ్యర్థనలు" : "My Requests", mobileLabel: te ? "పనులు" : "Requests", icon: ClipboardList },
      { href: "/resident/notifications", label: te ? "నోటిఫికేషన్లు" : "Notifications", mobileLabel: te ? "నోటిఫికేషన్లు" : "Alerts", icon: Bell, badge: unreadCount },
      { href: "/resident/profile", label: te ? "ప్రొఫైల్" : "Profile", mobileLabel: te ? "ప్రొఫైల్" : "Profile", icon: User },
    ];
  }
  if (role === "worker") {
    return [
      { href: "/worker", label: te ? "డ్యాష్‌బోర్డ్" : "Dashboard", mobileLabel: te ? "హోమ్" : "Home", icon: Home },
      { href: "/worker/offers", label: te ? "పని ఆఫర్లు" : "Job Offers", mobileLabel: te ? "ఆఫర్లు" : "Offers", icon: Briefcase },
      { href: "/worker/history", label: te ? "పని చరిత్ర" : "Job History", mobileLabel: te ? "చరిత్ర" : "History", icon: ClipboardList },
      { href: "/worker/profile", label: te ? "ప్రొఫైల్" : "Profile", mobileLabel: te ? "ప్రొఫైల్" : "Profile", icon: User },
    ];
  }
  return [
    { href: "/admin", label: te ? "సారాంశం" : "Overview", mobileLabel: te ? "హోమ్" : "Home", icon: LayoutDashboard },
    { href: "/admin/requests", label: te ? "అభ్యర్థనలు" : "Requests & Civic", mobileLabel: te ? "పనులు" : "Requests", icon: ClipboardList },
    { href: "/admin/workers", label: te ? "వర్కర్లు" : "Workers", mobileLabel: te ? "వర్కర్లు" : "Workers", icon: ShieldCheck },
    { href: "/admin/categories", label: te ? "సేవలు" : "Categories", mobileLabel: te ? "సేవలు" : "Catalog", icon: Grid },
    { href: "/admin/residents", label: te ? "ప్రజలు" : "Residents", mobileLabel: te ? "ప్రజలు" : "Residents", icon: Users },
    { href: "/admin/announcements", label: te ? "ప్రకటనలు" : "Announcements", mobileLabel: te ? "నోటీసులు" : "Notices", icon: Megaphone },
    { href: "/admin/reports", label: te ? "నివేదికలు & CSV" : "Reports & CSV", mobileLabel: te ? "నివేదికలు" : "Reports", icon: FileBarChart },
    { href: "/admin/settings", label: te ? "గ్రామాలు & సెట్టింగ్స్" : "Villages & Settings", mobileLabel: te ? "సెట్టింగ్స్" : "Settings", icon: Settings },
    { href: "/admin/profile", label: te ? "ప్రొఫైల్" : "Profile", mobileLabel: te ? "ప్రొఫైల్" : "Profile", icon: User },
  ];
}

export function AppShell({
  role,
  displayName,
  villageName,
  unreadCount = 0,
  children,
}: {
  role: UserRole;
  displayName: string;
  villageName: string;
  unreadCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang } = useHomeLang();
  const s = getAppStrings(lang);
  const items = getNavItems(role, unreadCount, lang);
  const mobileItems = items.slice(0, 4);

  const [overrideName, setOverrideName] = useState<string | null>(null);
  const [liveLocation, setLiveLocation] = useState<{
    placeName: string;
    isLive: boolean;
    isApproximate: boolean;
  } | null>(null);
  const [locating, setLocating] = useState(false);

  const shownName = overrideName ?? displayName;
  const shownLocation = liveLocation?.placeName ?? villageName;
  const isLiveGps = liveLocation?.isLive ?? false;
  const isApproximate = liveLocation?.isApproximate ?? false;

  async function refreshLiveLocation(force = false) {
    if (typeof window === "undefined") return;
    setLocating(true);
    try {
      const shared = await getSharedLiveGps({ force, withPlaceName: true });
      if (shared?.placeName) {
        setLiveLocation({
          placeName: shared.placeName,
          isLive: true,
          isApproximate: shared.isApproximate,
        });
      }
    } catch {
      // Keep fallback villageName silently when permission is denied or unavailable
    } finally {
      setLocating(false);
    }
  }

  useEffect(() => {
    let active = true;

    const onProfileUpdated = (ev: Event) => {
      const custom = ev as CustomEvent<{ displayName?: string }>;
      if (custom.detail?.displayName) {
        setOverrideName(custom.detail.displayName);
      }
    };
    window.addEventListener("gramamesh:profile-updated", onProfileUpdated);

    async function initLocation() {
      await Promise.resolve();
      if (!active) return;
      await refreshLiveLocation(false);
    }
    void initLocation();

    return () => {
      active = false;
      window.removeEventListener("gramamesh:profile-updated", onProfileUpdated);
    };
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex flex-col gap-1.5 px-5 py-5 border-b border-slate-200 bg-slate-900 text-white">
          <Link href="/">
            <GramaMeshLogo dark size="md" />
          </Link>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs text-slate-300 truncate" title={shownLocation}>
              {isLiveGps && (
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              )}
              <span className="truncate">{shownLocation}</span>
            </span>
            <button
              type="button"
              onClick={() => void refreshLiveLocation(true)}
              title={lang === "te" ? "లైవ్ లొకేషన్ రిఫ్రెష్" : "Refresh live GPS location"}
              aria-label="Refresh live location"
              className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <LocateFixed className={cn("h-3.5 w-3.5", locating && "animate-spin text-emerald-400")} />
            </button>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-slate-100 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">{role} panel</p>
          <p className="text-sm font-semibold text-slate-900 truncate">{shownName}</p>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <MapPin className={cn("h-3.5 w-3.5 shrink-0", isLiveGps ? "text-emerald-600" : "text-slate-400")} />
            <span className="truncate" title={shownLocation}>
              {isLiveGps
                ? isApproximate
                  ? (lang === "te" ? `సుమారు: ${shownLocation}` : `Approx: ${shownLocation}`)
                  : (lang === "te" ? `లైవ్: ${shownLocation}` : `Live: ${shownLocation}`)
                : shownLocation}
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto" aria-label="Main navigation">
          {items.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== `/${role}` && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2.5 min-h-[44px] text-sm font-medium transition-colors",
                  active
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-700 hover:bg-slate-100"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="rounded-full bg-[#10B981] px-2 py-0.5 text-xs font-semibold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <LanguageSwitcher className="w-full justify-between" />
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{s.nav.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 text-white shadow-xs">
        <div className="min-w-0">
          <Link href="/">
            <GramaMeshLogo dark size="sm" />
          </Link>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-300 truncate max-w-[240px]">
            {isLiveGps && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />}
            <span className="truncate">{shownName} • {shownLocation}</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void refreshLiveLocation(true)}
            aria-label="Refresh live location"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-emerald-200 hover:bg-white/10"
          >
            <LocateFixed className={cn("h-4 w-4", locating && "animate-spin text-emerald-400")} />
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-emerald-100 hover:bg-white/10"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>

      {/* Mobile Bottom Navigation (44px+ targets) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white flex justify-around"
        aria-label="Mobile navigation"
      >
        {mobileItems.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== `/${role}` && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center py-2 min-h-[56px] text-xs font-medium",
                active ? "text-[#064E3B] font-semibold" : "text-slate-600"
              )}
            >
              <Icon className="h-5 w-5 mb-0.5" aria-hidden="true" />
              <span>{item.mobileLabel}</span>
              {typeof item.badge === "number" && item.badge > 0 && (
                <span className="absolute top-1.5 right-1/4 rounded-full bg-[#10B981] px-1.5 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
