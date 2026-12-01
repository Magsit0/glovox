export type DonationBucket = { amount: number; count: number };
export type DonationEvent = {
  id: string | null; name: string; date: string | null; mappingStatus: string;
  yoga: DonationBucket; cortesias: DonationBucket; total: DonationBucket;
};

export function donationDataIsStale(collectedAt: string | null, now = Date.now()) {
  const at = collectedAt ? Date.parse(collectedAt) : NaN;
  return !Number.isFinite(at) || now - at > 36 * 60 * 60 * 1000;
}

export function buildDonationTotals(events: DonationEvent[]) {
  const totals = {
    yoga: { count: 0, amount: 0 }, cortesias: { count: 0, amount: 0 },
    total: { count: 0, amount: 0 }, unmapped: { count: 0, amount: 0 },
  };
  for (const event of events) {
    for (const kind of ["yoga", "cortesias", "total"] as const) {
      totals[kind].count += event[kind].count;
      totals[kind].amount += event[kind].amount;
    }
    // Keep unresolved type conflicts in the overall total, even if neither subtype is certain.
    if (event.mappingStatus !== "mapped") {
      totals.unmapped.count += event.total.count;
      totals.unmapped.amount += event.total.amount;
    }
  }
  return totals;
}

export function donationPage(value: string | string[] | undefined, total: number, size: number) {
  const parsed = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : 1;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Number.isSafeInteger(parsed) ? Math.min(pages, Math.max(1, parsed)) : 1;
  return { page, pages, offset: (page - 1) * size };
}

export const MP_COMMISSION_RATE = 0.0319;
export type DonationPaymentRow = {
  id: string; date: string; gross: number; fee: number; net: number;
  runningNet: number; allocated: boolean;
};
export type DonationProject = {
  name: string; targetNet: number; grossNeeded: number;
  payments: DonationPaymentRow[]; allocatedCount: number; allocatedGross: number; allocatedNet: number;
};

// Preserve the historical Bosko allocation policy, including its per-row rounding.
// This is an estimate, not the provider's actual commission or a disbursement ledger.
export function buildJardinBoskoProject(rows: { id: string; date: string; gross: number }[]): DonationProject {
  const targetNet = 3_598_186;
  const grossNeeded = targetNet / (1 - MP_COMMISSION_RATE);
  let runningNet = 0;
  let runningGross = 0;
  const payments: DonationPaymentRow[] = [];
  for (const row of rows) {
    if (runningGross >= grossNeeded) break;
    const fee = row.gross * MP_COMMISSION_RATE;
    runningNet += row.gross - fee;
    runningGross += row.gross;
    payments.push({ ...row, fee: Math.round(fee), net: Math.round(row.gross - fee),
      runningNet: Math.round(runningNet), allocated: true });
  }
  return {
    name: "Jardín Bosko", targetNet, grossNeeded: Math.round(grossNeeded), payments,
    allocatedCount: payments.length, allocatedGross: Math.round(runningGross),
    allocatedNet: Math.round(payments.reduce((sum, row) => sum + row.net, 0)),
  };
}
