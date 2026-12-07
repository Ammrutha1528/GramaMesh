import { describe, expect, it } from "vitest";
import { createRequestSchema, phoneOtpRequestSchema } from "@/lib/validation/schemas";
import { escapeCsvCell } from "@/lib/utils";

describe("Validation & Security Controls (T01, T08, CSV)", () => {
  it("T08: allows manual address fallback without fabricated coordinates", () => {
    const parsed = createRequestSchema.safeParse({
      categoryId: "11111111-1111-4111-8111-111111111111",
      summary: "Broken tap in courtyard",
      description: "Main courtyard water tap is leaking continuously since morning.",
      priority: "normal",
      location: {
        lat: null,
        lng: null,
        address: "Near Gram Panchayat Office, Ward 2",
        source: "manual",
        accuracyM: null,
      },
      clientRequestId: "22222222-2222-4222-8222-222222222222",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects GPS source when coordinates are null", () => {
    const parsed = createRequestSchema.safeParse({
      categoryId: "11111111-1111-4111-8111-111111111111",
      summary: "Broken tap in courtyard",
      description: "Main courtyard water tap is leaking continuously since morning.",
      priority: "normal",
      location: {
        lat: null,
        lng: null,
        address: "Ward 2",
        source: "gps",
        accuracyM: 20,
      },
      clientRequestId: "22222222-2222-4222-8222-222222222222",
    });
    expect(parsed.success).toBe(false);
  });

  it("T01: phone OTP signup schema never allows admin role", () => {
    const parsed = phoneOtpRequestSchema.safeParse({
      phone: "+919876543210",
      role: "admin",
    });
    expect(parsed.success).toBe(false);
  });

  it("escapes CSV formula injection safely", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("Ward 4, Main Road")).toBe('"Ward 4, Main Road"');
  });
});
