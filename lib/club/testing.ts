// Synthetic data only; shared by regression tests.
import { parseFilters } from "./filters";
import type { ClubFilters, Member, Sale, Snapshot } from "./types";
const at = "2026-11-30T20:00:00.000Z";
export function member(id: string, overrides: Partial<Member> = {}): Member {
  return { id, legacyId: null, name: id, surname: "Apellido", instagram: null, country: "CL", createdAt: "2026-01-01T12:00:00.000Z", updatedAt: at, profileCompletedAt: null, deletedAt: null, synthetic: false, excludedFromMembership: false, ...overrides };
}
export function sale(code: string, tickets: number, overrides: Partial<Sale> = {}): Sale {
  return { day: "2026-11-10", externalId: "GLO1", eventName: "Evento CL", code, tickets, amount: tickets * 1000, refunds: 0, refundedAmount: 0, missingAmounts: 0, lastSaleAt: "2026-11-10T15:00:00.000Z", ...overrides };
}
export function fixture(): Snapshot {
  return { version: 1, runId: "test", extractedAt: at, salesThrough: at, ticketTableModifiedAt: at, salesFrom: "2024-01-01", membershipHistoryFrom: "2026-10-08T20:54:00.000Z", salesPolicy: "generated-sales-v1-2026-09", sources: { members: true, sales: true, payments: true, benefits: true },
    members: [member("a"), member("b", { country: "PE" })], codes: [{ code: "FF1", memberId: "a", kind: "legacy" }, { code: "FFABCDEFGH", memberId: "a", kind: "current" }, { code: "FF2", memberId: "b", kind: "legacy" }],
    events: [{ id: "e1", externalId: "GLO1", slug: "chile", name: "Evento CL", country: "CL", date: at, createdAt: at, active: true, cancelledAt: null }, { id: "e2", externalId: "777904", slug: "peru", name: "Evento PE", country: "PE", date: at, createdAt: at, active: true, cancelledAt: null }],
    sales: [sale("FF1", 3), sale("FFABCDEFGH", 4), sale("FFUNKNOWN", 2), sale("", 10), sale("FF2", 1, { externalId: "777904", amount: 30 })], charges: [], points: [], redemptions: [] };
}
export const filters = (patch: Partial<ClubFilters> = {}): ClubFilters => ({ ...parseFilters({ period: "previous" }, null, new Date("2026-12-01T15:00:00Z")), ...patch });
