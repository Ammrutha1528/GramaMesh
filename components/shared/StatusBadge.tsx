import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Navigation,
  Search,
  ShieldAlert,
  UserCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import type { RequestStatus } from "@/types/domain";

const STATUS_META: Record<
  RequestStatus,
  { label: string; classes: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  PENDING_REVIEW: {
    label: "Pending Review",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    Icon: Clock,
  },
  OPEN: {
    label: "Searching Nearby",
    classes: "bg-emerald-50 text-[#064E3B] border-emerald-200",
    Icon: Search,
  },
  ASSIGNED: {
    label: "Assigned",
    classes: "bg-sky-50 text-sky-900 border-sky-200",
    Icon: UserCheck,
  },
  EN_ROUTE: {
    label: "On the Way",
    classes: "bg-indigo-50 text-indigo-900 border-indigo-200",
    Icon: Navigation,
  },
  IN_PROGRESS: {
    label: "In Progress",
    classes: "bg-teal-50 text-teal-900 border-teal-200",
    Icon: Wrench,
  },
  AWAITING_CONFIRMATION: {
    label: "Awaiting Confirmation",
    classes: "bg-amber-50 text-amber-900 border-amber-300",
    Icon: Clock,
  },
  COMPLETED: {
    label: "Completed",
    classes: "bg-emerald-100 text-[#064E3B] border-emerald-300",
    Icon: CheckCircle2,
  },
  ESCALATED: {
    label: "Escalated to Admin",
    classes: "bg-amber-100 text-amber-950 border-amber-300",
    Icon: AlertTriangle,
  },
  DISPUTED: {
    label: "Disputed",
    classes: "bg-red-50 text-red-900 border-red-200",
    Icon: ShieldAlert,
  },
  CANCELLED: {
    label: "Cancelled",
    classes: "bg-slate-100 text-slate-700 border-slate-200",
    Icon: XCircle,
  },
  REJECTED: {
    label: "Rejected",
    classes: "bg-red-50 text-red-800 border-red-200",
    Icon: XCircle,
  },
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.OPEN;
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${meta.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
