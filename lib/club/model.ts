import { dayDistance, dayStart, localDay, previousWindow, shiftDay } from "./filters";
import type { ClubFilters, ClubReport, EventResult, Money, Sale, Seller, Snapshot, Summary } from "./types";

/** Some migrated names already contain the full surname. Keep the source untouched. */
export function memberName(name: string, surname: string): string {
  const first = name.trim(), last = surname.trim();
  return (first.toLocaleLowerCase("es").endsWith(` ${last.toLocaleLowerCase("es")}`) ? first : `${first} ${last}`.trim()) || "Socio sin perfil";
}
export const normalizeCode = (code: string) => code.trim().toUpperCase();
export const currencyFor = (country: string | null) => ({ CL: "CLP", PE: "PEN", BR: "BRL", AR: "ARS" })[country ?? ""] ?? "UNKNOWN";
const addMoney = (money: Money, currency: string, amount: number) => { money[currency] = (money[currency] ?? 0) + amount; };
const inDays = (day: string, from: string, to: string) => day >= from && day <= to;
const inRange = (at: string, from: string, to: string) => inDays(localDay(at), from, to);
const admits = (selection: string[], value: string | null) => selection.length === 0 || selection.includes(value ?? "UNKNOWN");
const normalizeSearch = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");

export function validateSnapshot(data: Snapshot): void {
  if (!data.sources.members || !data.sources.sales) throw new Error("Core Club sources are incomplete");
  if (!data.members.length || !data.events.length || !data.sales.length) throw new Error("Empty Club dimensions cannot be published");
  for (const rows of [data.members, data.events, data.charges, data.points, data.redemptions]) {
    if (new Set(rows.map(r => r.id)).size !== rows.length) throw new Error("Duplicate source entity key");
  }
  if (new Set(data.events.map(e => e.externalId)).size !== data.events.length) throw new Error("Duplicate external event key");
  const members = new Set(data.members.map(m => m.id));
  const owners = new Map<string, string>();
  for (const row of data.codes) {
    const code = normalizeCode(row.code);
    if (!code || !members.has(row.memberId)) throw new Error("Code owner is missing");
    if (owners.has(code) && owners.get(code) !== row.memberId) throw new Error("Referral alias has conflicting owners");
    owners.set(code, row.memberId);
  }
  const sales = new Set<string>();
  for (const row of data.sales) {
    const key = JSON.stringify([row.day, row.externalId, row.code]);
    if (sales.has(key)) throw new Error("Duplicate daily ticket grain");
    sales.add(key);
    if (row.refunds > row.tickets || row.missingAmounts > row.tickets) throw new Error("Invalid ticket counts");
  }
}

export function buildReport(data: Snapshot, filters: ClubFilters, source: "local" | "bigquery", sourceError = false, paginate = true): ClubReport {
  const members = new Map(data.members.map(m => [m.id, m]));
  const events = new Map(data.events.map(e => [e.externalId, e]));
  const eventCountries = new Map(Object.entries(data.eventCountries ?? Object.fromEntries(data.events.map(e => [e.externalId, e.country]))));
  const eventCountry = (externalId: string) => eventCountries.get(externalId) ?? null;
  const eventsById = new Map(data.events.map(e => [e.id, e]));
  const owners = new Map(data.codes.map(c => [normalizeCode(c.code), c.memberId]));
  const aliases = new Map<string, string[]>();
  for (const code of data.codes) aliases.set(code.memberId, [...new Set([...(aliases.get(code.memberId) ?? []), code.code])]);
  const ownerOf = (s: Sale) => members.get(owners.get(normalizeCode(s.code)) ?? "");
  const isClub = (s: Sale) => normalizeCode(s.code).startsWith("FF");
  const eventScope = (externalId: string) => !filters.lockedCountry || eventCountry(externalId) === filters.lockedCountry;
  const eventSelection = (externalId: string) => eventScope(externalId) && admits(filters.countries, eventCountry(externalId)) && (filters.events.length === 0 || filters.events.includes(externalId));
  const salesScope = (s: Sale) => eventSelection(s.externalId) && (!filters.currency || currencyFor(eventCountry(s.externalId)) === filters.currency);
  const sales = data.sales.filter(s => salesScope(s) && !ownerOf(s)?.synthetic);
  // The country access policy is event-based. A permitted event may have sellers from another country.
  const memberSelection = (s: Sale) => admits(filters.memberCountries, ownerOf(s)?.country ?? null);
  const memberScope = data.members.filter(m => !m.excludedFromMembership && !m.deletedAt && (!filters.lockedCountry || m.country === filters.lockedCountry) && admits(filters.memberCountries, m.country));
  const summarize = (from: string, to: string): Summary => {
    const result: Summary = { tickets: 0, allTickets: 0, sellers: 0, attributed: 0, unresolved: 0, refunds: 0, missingAmounts: 0, money: {}, unclassifiedTickets: 0, registered: 0, newMembers: 0, completed: 0 };
    const ids = new Set<string>();
    for (const s of sales) {
      if (!inDays(s.day, from, to)) continue;
      result.allTickets += s.tickets;
      if (!isClub(s) || !memberSelection(s)) continue;
      const owner = ownerOf(s);
      result.tickets += s.tickets; result.refunds += s.refunds; result.missingAmounts += s.missingAmounts;
      addMoney(result.money, currencyFor(eventCountry(s.externalId)), s.amount);
      if (!eventCountry(s.externalId)) result.unclassifiedTickets += s.tickets;
      if (owner) { ids.add(owner.id); result.attributed += s.tickets; } else result.unresolved += s.tickets;
    }
    result.sellers = ids.size;
    for (const m of memberScope) {
      if (localDay(m.createdAt) <= to) result.registered++;
      if (inRange(m.createdAt, from, to)) result.newMembers++;
      if (m.profileCompletedAt && inRange(m.profileCompletedAt, from, to)) result.completed++;
    }
    return result;
  };
  const previous = previousWindow(filters, data.salesThrough);
  const sellerMap = new Map<string, Seller>();
  const eventMap = new Map<string, EventResult & { sellerIds: Set<string> }>();
  const daily = dayDistance(filters.from, filters.to) < 62;
  const monthly = new Map<string, { month: string; tickets: number; sellers: Set<string>; money: Money }>();
  const salesTo = data.salesThrough && localDay(data.salesThrough) < filters.to ? localDay(data.salesThrough) : filters.to;
  const lastAt = Math.min(dayStart(shiftDay(filters.to, 1)).getTime() - 1, Date.parse(data.extractedAt));
  const cutoff = new Date(lastAt).toISOString();
  const history = sales.filter(s => isClub(s) && memberSelection(s) && s.day <= salesTo);
  const selected = sales.filter(s => inDays(s.day, filters.from, filters.to));
  for (const sale of history) {
    const owner = ownerOf(sale);
    if (!owner) continue;
    let row = sellerMap.get(owner.id);
    if (!row) {
      row = { id: owner.id, name: memberName(owner.name, owner.surname), instagram: owner.instagram, country: owner.country,
        codes: aliases.get(owner.id) ?? [], tickets: 0, money: {}, lastSale: sale.lastSaleAt, firstSale: sale.day, rank: 0, deleted: !!owner.deletedAt };
      sellerMap.set(owner.id, row);
    }
    if (sale.day < row.firstSale) row.firstSale = sale.day;
    if (sale.lastSaleAt > row.lastSale) row.lastSale = sale.lastSaleAt;
    if (inDays(sale.day, filters.from, filters.to)) {
      row.tickets += sale.tickets;
      addMoney(row.money, currencyFor(eventCountry(sale.externalId)), sale.amount);
    }
  }
  for (const s of selected) {
    const event = events.get(s.externalId);
    let row = eventMap.get(s.externalId);
    if (!row) {
      row = { id: s.externalId, externalId: s.externalId, name: event?.name ?? s.eventName, date: event?.date ?? null, country: eventCountry(s.externalId),
        cancelled: !!event?.cancelledAt, tickets: 0, allTickets: 0, sellers: 0, money: {}, attributed: 0, refunds: 0, redemptions: data.sources.benefits ? 0 : null, sellerIds: new Set() };
      eventMap.set(s.externalId, row);
    }
    row.allTickets += s.tickets;
    if (!isClub(s) || !memberSelection(s)) continue;
    const owner = ownerOf(s);
    row.tickets += s.tickets; row.refunds += s.refunds;
    addMoney(row.money, currencyFor(row.country), s.amount);
    if (owner) { row.sellerIds.add(owner.id); row.attributed += s.tickets; }
    const month = daily ? s.day : s.day.slice(0, 7);
    const bucket = monthly.get(month) ?? { month, tickets: 0, sellers: new Set<string>(), money: {} };
    bucket.tickets += s.tickets;
    if (owner) bucket.sellers.add(owner.id);
    addMoney(bucket.money, currencyFor(row.country), s.amount);
    monthly.set(month, bucket);
  }
  // Zero-fill only the observed source range; short windows use daily buckets.
  if (daily) {
    for (let day = filters.from; day <= filters.to && day <= salesTo; day = shiftDay(day, 1)) {
      if (day >= data.salesFrom && !monthly.has(day)) monthly.set(day, { month: day, tickets: 0, sellers: new Set(), money: {} });
    }
  } else {
    for (let month = filters.from.slice(0, 7); month <= filters.to.slice(0, 7);) {
      if (`${month}-31` >= data.salesFrom && `${month}-01` <= salesTo && !monthly.has(month)) monthly.set(month, { month, tickets: 0, sellers: new Set(), money: {} });
      const d = new Date(`${month}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); month = d.toISOString().slice(0, 7);
    }
  }
  const dormantBefore = shiftDay(salesTo, -90);
  const allSellers = [...sellerMap.values()];
  const firstSellers = allSellers.filter(s => inDays(s.firstSale, filters.from, salesTo)).length;
  const dormantSellers = allSellers.filter(s => localDay(s.lastSale) < dormantBefore && !s.deleted).length;
  const ranked = allSellers.filter(s => s.tickets > 0).sort((a, b) => b.tickets - a.tickets || a.id.localeCompare(b.id));
  let rank = 0, priorTickets = -1;
  for (const [index, s] of ranked.entries()) { if (s.tickets !== priorTickets) { rank = index + 1; priorTickets = s.tickets; } s.rank = rank; }
  let sellers = filters.segment === "dormant" ? allSellers.filter(s => localDay(s.lastSale) < dormantBefore && !s.deleted) : ranked;
  if (filters.segment === "new") sellers = sellers.filter(s => inDays(s.firstSale, filters.from, salesTo));
  if (filters.search) { const q = normalizeSearch(filters.search); sellers = sellers.filter(s => normalizeSearch([s.name, s.instagram, ...s.codes].join(" ")).includes(q)); }
  sellers.sort((a, b) => (filters.sort === "amount" ? (b.money[filters.currency] ?? 0) - (a.money[filters.currency] ?? 0) : filters.sort === "lastSale" ? b.lastSale.localeCompare(a.lastSale) : b.tickets - a.tickets) || a.id.localeCompare(b.id));
  const sellerCount = sellers.length, pages = Math.max(1, Math.ceil(sellerCount / 25));
  const page = Math.min(filters.page, pages);

  const prime = { covered: 0, monthly: 0, yearly: 0, mrr: {} as Money, cash: {} as Money, unlinked: 0, inferred: 0, at: cutoff };
  const latest = new Map<string, Snapshot["charges"][number]>();
  for (const c of data.charges) {
    const m = members.get(c.memberId ?? "");
    if (m?.excludedFromMembership || m?.deletedAt || (filters.lockedCountry && m?.country !== filters.lockedCountry) || !admits(filters.memberCountries, m?.country ?? null)) continue;
    if (filters.currency && c.currency !== filters.currency) continue;
    if (inRange(c.at, filters.from, filters.to) && c.at <= cutoff) { addMoney(prime.cash, c.currency, c.amount); if (!m) prime.unlinked++; if (c.inferredCadence) prime.inferred++; }
    const at = Date.parse(c.at);
    if (m && at <= lastAt && at + (c.cadence === "YEARLY" ? 370 : 35) * 86400000 >= lastAt) {
      const prev = latest.get(c.memberId!);
      if (!prev || prev.at < c.at || (prev.at === c.at && prev.id < c.id)) latest.set(c.memberId!, c);
    }
  }
  for (const c of latest.values()) {
    prime.covered++; if (c.cadence === "YEARLY") prime.yearly++; else prime.monthly++;
    addMoney(prime.mrr, c.currency, c.amount / (c.cadence === "YEARLY" ? 12 : 1));
  }
  const benefitScope = (memberId: string, eventId: string | null) => {
    const m = members.get(memberId), event = eventsById.get(eventId ?? "");
    return !!m && !m.excludedFromMembership && !m.deletedAt && admits(filters.memberCountries, m.country) &&
      (event ? eventSelection(event.externalId) && (!filters.currency || currencyFor(event.country) === filters.currency) : !filters.lockedCountry && !filters.currency && filters.countries.length === 0 && filters.events.length === 0);
  };
  const benefits: ClubReport["benefits"] = { issued: 0, spent: 0, refunded: 0, redemptions: 0, returned: 0, validated: 0, rows: [] };
  const issued = new Set(["ticket_sale", "referral_commission", "surveys", "ranking", "prime_bonus", "sign_up_bonus", "instant_win"]);
  for (const p of data.points) {
    if (!benefitScope(p.memberId, p.eventId) || !inRange(p.at, filters.from, filters.to) || p.at > cutoff) continue;
    if (issued.has(p.category)) benefits.issued += Math.max(0, p.delta);
    if (p.category === "redemption_spend") benefits.spent += Math.max(0, -p.delta);
    if (p.category === "redemption_refund") benefits.refunded += Math.max(0, p.delta);
  }
  const benefitRows = new Map<string, ClubReport["benefits"]["rows"][number]>();
  for (const r of data.redemptions) {
    if (!benefitScope(r.memberId, r.eventId) || !inRange(r.at, filters.from, filters.to) || r.at > cutoff) continue;
    const returned = !!r.returnedAt && r.returnedAt <= cutoff, validated = !!r.validatedAt && r.validatedAt <= cutoff;
    benefits.redemptions++; if (returned) benefits.returned++; if (validated) benefits.validated++;
    const row = benefitRows.get(r.benefit) ?? { kind: r.benefit, name: r.benefitName, count: 0, returned: 0, validated: 0, points: 0 };
    row.count++; row.points += r.pointsSpent; if (returned) row.returned++; if (validated) row.validated++;
    benefitRows.set(r.benefit, row);
    const event = eventsById.get(r.eventId ?? "");
    if (event && !eventMap.has(event.externalId)) eventMap.set(event.externalId, { id: event.externalId, externalId: event.externalId, name: event.name, date: event.date, country: event.country, cancelled: !!event.cancelledAt, tickets: 0, allTickets: 0, sellers: 0, money: {}, attributed: 0, refunds: 0, redemptions: 0, sellerIds: new Set() });
    const e = event && eventMap.get(event.externalId); if (e) e.redemptions = (e.redemptions ?? 0) + 1;
  }
  benefits.rows = [...benefitRows.values()].sort((a, b) => b.count - a.count);
  const visibleEvents = data.events.filter(e => eventScope(e.externalId));
  const facetRows = [...new Map(data.sales.filter(s => eventScope(s.externalId) && inDays(s.day, filters.from, filters.to)).map(s => {
    const row = { country: eventCountry(s.externalId) ?? "UNKNOWN", event: s.externalId, memberCountry: ownerOf(s)?.country ?? "UNKNOWN" };
    return [JSON.stringify(row), row];
  })).values()];
  const eventOptions = new Map(visibleEvents.map(e => [e.externalId, { value: e.externalId, label: e.name }]));
  for (const row of data.sales) if (eventScope(row.externalId) && !eventOptions.has(row.externalId)) eventOptions.set(row.externalId, { value: row.externalId, label: row.eventName });
  // Population choices must survive empty sales periods. Event-scoped sellers may
  // still belong to another member country, so preserve their visible countries too.
  const populationCountries = data.members.filter(m => !m.excludedFromMembership && !m.deletedAt &&
    (!filters.lockedCountry || m.country === filters.lockedCountry)).map(m => m.country ?? "UNKNOWN");
  const visibleMemberCountries = new Set([...populationCountries, ...facetRows.map(r => r.memberCountry)]);
  return {
    filters: { ...filters, page }, source, extractedAt: data.extractedAt, ticketTableModifiedAt: data.ticketTableModifiedAt, salesThrough: data.salesThrough,
    stale: Date.now() - Date.parse(data.extractedAt) > 36 * 3600000 || Date.now() - Date.parse(data.ticketTableModifiedAt) > 3 * 3600000, sourceError, available: data.sources,
    comparisonAvailable: !!data.salesThrough && filters.to < localDay(data.salesThrough),
    summary: summarize(filters.from, filters.to), previous: summarize(previous.from, previous.to), comparisonLabel: `${previous.from} — ${previous.to}`,
    months: [...monthly.values()].sort((a, b) => a.month.localeCompare(b.month)).map(m => ({ ...m, sellers: m.sellers.size })),
    sellers: paginate ? sellers.slice((page - 1) * 25, page * 25) : sellers, sellerCount, pages, firstSellers, dormantSellers,
    events: [...eventMap.values()].map(({ sellerIds, ...e }) => ({ ...e, sellers: sellerIds.size })).sort((a, b) => (filters.eventSort === "share" ? (b.allTickets ? b.tickets / b.allTickets : 0) - (a.allTickets ? a.tickets / a.allTickets : 0) : filters.eventSort === "sellers" ? b.sellers - a.sellers : filters.eventSort === "redemptions" ? (b.redemptions ?? 0) - (a.redemptions ?? 0) : b.tickets - a.tickets) || a.id.localeCompare(b.id)),
    options: { facets: facetRows, countries: [...new Set([...visibleEvents.map(e => e.country ?? "UNKNOWN"), ...facetRows.map(r => r.country)])].sort(), memberCountries: [...visibleMemberCountries].sort(), events: [...eventOptions.values()].sort((a, b) => a.label.localeCompare(b.label)) },
    prime, benefits, historyFrom: data.membershipHistoryFrom,
  };
}
