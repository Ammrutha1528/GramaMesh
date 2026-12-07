import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid UUID");

export const coordinateSchema = z.object({
  lat: z.number().finite().min(-90).max(90).nullable(),
  lng: z.number().finite().min(-180).max(180).nullable(),
  address: z.string().trim().min(3, "Address is required").max(300),
  source: z.enum(["gps", "pin", "manual"]),
  accuracyM: z.number().finite().nonnegative().max(100000).nullable().optional(),
});

export const createRequestSchema = z
  .object({
    categoryId: uuidSchema,
    summary: z.string().trim().min(5, "Summary must be at least 5 characters").max(140),
    description: z.string().trim().min(10, "Description must be at least 10 characters").max(2000),
    priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
    location: coordinateSchema,
    clientRequestId: uuidSchema,
    guardianAssisted: z.boolean().optional().default(false),
  })
  .superRefine((val, ctx) => {
    if ((val.location.source === "gps" || val.location.source === "pin") && (val.location.lat === null || val.location.lng === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Coordinates are required for GPS or map pin location",
        path: ["location", "lat"],
      });
    }
  });

export const cancelRequestSchema = z.object({
  reason: z.string().trim().min(3, "Cancellation reason is required").max(500),
});

export const operationSchema = z.object({
  operationId: uuidSchema,
});

export const disputeRequestSchema = z.object({
  reason: z.string().trim().min(5, "Dispute reason is required").max(1000),
});

export const reviewRequestSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(""),
});

export const workerAvailabilitySchema = z.object({
  online: z.boolean(),
});

export const workerLocationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  accuracyM: z.number().finite().nonnegative().max(100000),
  capturedAt: z.string().datetime({ offset: true }),
});

export const transitionStatusSchema = z.object({
  toStatus: z.enum(["EN_ROUTE", "IN_PROGRESS", "AWAITING_CONFIRMATION"]),
  operationId: uuidSchema,
  note: z.string().trim().max(500).optional(),
});

export const createQuoteSchema = z.object({
  amountMinor: z.number().int().min(0).max(100000000),
});

export const attachEvidenceSchema = z.object({
  objectId: z.string().trim().min(5).max(500),
  kind: z.enum(["request_photo", "completion_evidence"]).default("completion_evidence"),
});

export const adminVerifyWorkerSchema = z.object({
  decision: z.enum(["approved", "rejected", "suspended"]),
  reason: z.string().trim().min(3).max(500),
  categoryIds: z.array(uuidSchema).optional(),
});

export const adminAssignRequestSchema = z.object({
  workerId: uuidSchema.nullable(),
  reason: z.string().trim().min(3).max(500),
});

export const adminResolveDisputeSchema = z.object({
  decision: z.enum(["reopen", "reassign", "complete", "cancel"]),
  reason: z.string().trim().min(3).max(500),
  workerId: uuidSchema.optional(),
});

export const adminCategorySchema = z.object({
  slug: z.string().trim().min(2).max(64).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(2).max(80),
  type: z.enum(["private", "civic"]),
  icon_key: z.string().trim().min(1).max(50),
  active: z.boolean().default(true),
});

export const adminAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(2000),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/, "Use E.164 format, e.g. +919876543210")
    .nullable()
    .optional(),
});

export const uploadIntentSchema = z.object({
  requestId: uuidSchema,
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024, "Max file size is 5 MB"),
  kind: z.enum(["request_photo", "completion_evidence"]),
});

export const phoneOtpRequestSchema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Enter mobile number with country code, e.g. +919876543210"),
  role: z.enum(["resident", "worker"]).optional(),
  displayName: z.string().trim().min(2).max(80).optional(),
  villageId: uuidSchema.optional(),
});

export const phoneOtpVerifySchema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
  token: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP"),
});
