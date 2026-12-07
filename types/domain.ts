export type UserRole = "resident" | "worker" | "admin";

export type WorkerApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

export type ServiceType = "private" | "civic";

export type RequestPriority = "low" | "normal" | "high" | "urgent";

export type LocationSource = "gps" | "pin" | "manual";

export type RequestStatus =
  | "PENDING_REVIEW"
  | "OPEN"
  | "ASSIGNED"
  | "EN_ROUTE"
  | "IN_PROGRESS"
  | "AWAITING_CONFIRMATION"
  | "COMPLETED"
  | "ESCALATED"
  | "DISPUTED"
  | "CANCELLED"
  | "REJECTED";

export type OfferStatus = "pending" | "accepted" | "declined" | "expired" | "revoked";

export type QuoteStatus = "pending" | "approved" | "rejected" | "superseded";

export type PaymentStatus = "unpaid" | "paid_cash" | "paid_manual" | "waived";

export type MediaKind = "request_photo" | "completion_evidence";

export interface RadiusRoundConfig {
  round: number;
  radiusKm: number;
  delaySeconds: number;
}

export interface VillageRadiusConfig {
  rounds: RadiusRoundConfig[];
  escalateAfterSeconds: number;
  maxOffersPerRound: number;
  staleLocationMinutes: number;
  maxAccuracyMeters: number;
}

export const DEFAULT_RADIUS_CONFIG: VillageRadiusConfig = {
  rounds: [
    { round: 1, radiusKm: 1, delaySeconds: 0 },
    { round: 2, radiusKm: 3, delaySeconds: 30 },
    { round: 3, radiusKm: 5, delaySeconds: 60 },
  ],
  escalateAfterSeconds: 90,
  maxOffersPerRound: 10,
  staleLocationMinutes: 15,
  maxAccuracyMeters: 500,
};

export interface Village {
  id: string;
  name: string;
  district: string;
  active: boolean;
  radius_config: VillageRadiusConfig;
}

export interface Profile {
  id: string;
  village_id: string;
  display_name: string;
  phone: string | null;
  phone_verified_at: string | null;
  role: UserRole;
  active: boolean;
  created_at: string;
}

export interface WorkerProfile {
  user_id: string;
  approval: WorkerApprovalStatus;
  availability: boolean;
  capacity: number;
  updated_at: string;
}

export interface ServiceCategory {
  id: string;
  village_id: string;
  slug: string;
  title: string;
  type: ServiceType;
  icon_key: string;
  active: boolean;
}

export interface ServiceRequest {
  id: string;
  village_id: string;
  resident_id: string;
  category_id: string;
  assignee_id: string | null;
  client_request_id: string;
  summary: string;
  description: string;
  priority: RequestPriority;
  status: RequestStatus;
  dispatch_cycle: number;
  round: number;
  next_dispatch_at: string | null;
  dispatch_started_at: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface RequestLocation {
  request_id: string;
  lat: number | null;
  lng: number | null;
  address: string;
  source: LocationSource;
  accuracy_m: number | null;
}

export interface RequestOffer {
  id: string;
  request_id: string;
  worker_id: string;
  cycle: number;
  distance_km: number;
  status: OfferStatus;
  expires_at: string;
}

export interface RequestEvent {
  id: string;
  request_id: string;
  actor_id: string;
  from_status: RequestStatus | null;
  to_status: RequestStatus;
  reason: string | null;
  operation_id: string;
  created_at: string;
}

export interface ServiceQuote {
  id: string;
  request_id: string;
  amount_minor: number;
  currency: string;
  status: QuoteStatus;
  version: number;
  created_at: string;
}

export interface PaymentRecord {
  request_id: string;
  method: "cash" | "manual";
  amount_minor: number;
  status: PaymentStatus;
}

export interface NotificationRecord {
  id: string;
  recipient_id: string;
  request_id: string | null;
  event_key: string;
  read_at: string | null;
  created_at: string;
}

export interface ReviewRecord {
  id: string;
  request_id: string;
  resident_id: string;
  worker_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  village_id: string;
  author_id: string;
  title: string;
  body: string;
  published_at: string;
  expires_at: string | null;
}

export const TERMINAL_STATUSES: ReadonlySet<RequestStatus> = new Set([
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
]);

export const WORKER_ALLOWED_TRANSITIONS: Record<string, ReadonlySet<RequestStatus>> = {
  ASSIGNED: new Set(["EN_ROUTE", "IN_PROGRESS"]),
  EN_ROUTE: new Set(["IN_PROGRESS"]),
  IN_PROGRESS: new Set(["AWAITING_CONFIRMATION"]),
};

export type DomainEventType =
  | "request.created"
  | "offer.created"
  | "offer.expired"
  | "request.assigned"
  | "request.status_changed"
  | "request.escalated"
  | "request.disputed"
  | "review.created"
  | "worker.approval_changed";
