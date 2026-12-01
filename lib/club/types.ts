import { z } from "zod";

const instant = z.iso.datetime({ offset: true });
const country = z.string().nullable();
export const memberSchema = z.object({
  id: z.string(), legacyId: z.number().int().nullable(), name: z.string(), surname: z.string(),
  instagram: z.string().nullable(), country, createdAt: instant, updatedAt: instant,
  profileCompletedAt: instant.nullable(), deletedAt: instant.nullable(),
  synthetic: z.boolean(), excludedFromMembership: z.boolean(),
});
export const codeSchema = z.object({ code: z.string(), memberId: z.string(), kind: z.enum(["current", "legacy"]) });
export const eventSchema = z.object({
  id: z.string(), externalId: z.string(), slug: z.string(), name: z.string(), country,
  date: instant, createdAt: instant, active: z.boolean(), cancelledAt: instant.nullable(),
});
export const saleSchema = z.object({
  day: z.iso.date(), externalId: z.string(), eventName: z.string(), code: z.string(),
  tickets: z.number().int().nonnegative(), amount: z.number(), refunds: z.number().int().nonnegative(),
  refundedAmount: z.number(), missingAmounts: z.number().int().nonnegative(), lastSaleAt: instant,
});
export const chargeSchema = z.object({
  id: z.string(), memberId: z.string().nullable(), payerKey: z.string(), at: instant,
  amount: z.number().nonnegative(), currency: z.string(), cadence: z.enum(["MONTHLY", "YEARLY"]),
  inferredCadence: z.boolean(),
});
export const pointSchema = z.object({
  id: z.string(), memberId: z.string(), eventId: z.string().nullable(), at: instant,
  delta: z.number().int(), category: z.string(),
});
export const redemptionSchema = z.object({
  id: z.string(), memberId: z.string(), eventId: z.string().nullable(), at: instant,
  benefit: z.string(), benefitName: z.string(), status: z.string(), pointsSpent: z.number(),
  unlockMethod: z.string(), returnedAt: instant.nullable(), validatedAt: instant.nullable(),
});
export const snapshotSchema = z.object({
  version: z.literal(1), runId: z.string(), extractedAt: instant,
  salesThrough: instant.nullable(), salesFrom: z.iso.date(), ticketTableModifiedAt: instant,
  membershipHistoryFrom: instant.nullable(), salesPolicy: z.literal("generated-sales-v1-2026-09"),
  sources: z.object({ members: z.boolean(), sales: z.boolean(), payments: z.boolean(), benefits: z.boolean() }),
  members: z.array(memberSchema), codes: z.array(codeSchema), events: z.array(eventSchema),
  // Country authority also covers ticket-feed events absent from the Club dimension.
  eventCountries: z.record(z.string(), country).optional(),
  sales: z.array(saleSchema), charges: z.array(chargeSchema), points: z.array(pointSchema),
  redemptions: z.array(redemptionSchema),
});
export type Member = z.infer<typeof memberSchema>;
export type ClubEvent = z.infer<typeof eventSchema>;
export type Sale = z.infer<typeof saleSchema>;
export type Charge = z.infer<typeof chargeSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type Money = Record<string, number>;
export type SearchParams = Record<string, string | string[] | undefined>;
export type ClubFilters = {
  from: string; to: string; preset: string; countries: string[]; memberCountries: string[];
  events: string[]; currency: string; search: string; sort: "tickets" | "amount" | "lastSale";
  eventSort: "tickets" | "share" | "sellers" | "redemptions";
  page: number; segment: "all" | "new" | "dormant"; lockedCountry: string | null;
};
export type Seller = {
  id: string; name: string; instagram: string | null; country: string | null; codes: string[];
  tickets: number; money: Money; lastSale: string; firstSale: string; rank: number; deleted: boolean;
};
export type EventResult = {
  id: string; externalId: string; name: string; date: string | null; country: string | null;
  cancelled: boolean; tickets: number; allTickets: number; sellers: number; money: Money;
  attributed: number; refunds: number; redemptions: number | null;
};
export type Summary = {
  tickets: number; allTickets: number; sellers: number; attributed: number; unresolved: number;
  refunds: number; missingAmounts: number; money: Money; unclassifiedTickets: number;
  registered: number; newMembers: number; completed: number;
};
export type ClubReport = {
  filters: ClubFilters; source: "local" | "bigquery"; extractedAt: string; ticketTableModifiedAt: string;
  salesThrough: string | null; stale: boolean; sourceError: boolean; available: Snapshot["sources"];
  summary: Summary; previous: Summary; comparisonLabel: string; comparisonAvailable: boolean;
  months: { month: string; tickets: number; sellers: number; money: Money }[];
  sellers: Seller[]; sellerCount: number; pages: number; firstSellers: number; dormantSellers: number;
  events: EventResult[]; options: { facets: { country: string; event: string; memberCountry: string }[]; countries: string[]; memberCountries: string[]; events: { value: string; label: string }[] };
  prime: { covered: number; monthly: number; yearly: number; mrr: Money; cash: Money; unlinked: number; inferred: number; at: string };
  benefits: { issued: number; spent: number; refunded: number; redemptions: number; returned: number; validated: number;
    rows: { kind: string; name: string; count: number; returned: number; validated: number; points: number }[] };
  historyFrom: string | null;
};
