/** Read-only production sources -> private local snapshot. Never writes to a database. */
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import postgres from "postgres";
import { BigQuery } from "@google-cloud/bigquery";
import { snapshotSchema, type Snapshot } from "../../lib/club/types";
import { validateSnapshot } from "../../lib/club/model";

async function collect() {
const root = process.cwd();
const dir = path.join(root, ".cache/club-preview");
const args = process.argv.slice(2);
const option = (key: string, fallback: string) => { const i = args.indexOf(`--${key}`); return i < 0 ? fallback : args[i + 1]; };
const iso = (v: unknown) => v == null ? null : (v instanceof Date ? v : new Date(String(v))).toISOString();
const country = (v: unknown) => v == null ? "CL" : String(v).trim().toUpperCase() || null;
const app = dotenv.parse(await fs.readFile(path.join(root, ".env.local")));
const club = dotenv.parse(await fs.readFile(path.resolve(root, option("club-env", "../club-glovox-v1/apps/club/.env.local"))));
const policy = await fs.readFile(path.resolve(root, "../club-glovox-v1/apps/admin/lib/numeros/exclusions.ts"), "utf8");
const array = policy.split("export const EXCLUDED_ACCOUNTS")[1]?.split("] as const;")[0];
if (!array) throw new Error("Cannot verify the authoritative exclusion policy");
const exclusions = [...array.matchAll(/\{([^{}]+)\}/g)].map(m => {
  const field = (key: string) => new RegExp(`${key}:\\s*"([^"]*)"`).exec(m[1])?.[1] ?? "";
  return { id: field("userId"), email: field("email"), code: field("referralCode"), kind: field("reason") };
}).filter(r => r.id);
if (exclusions.length < 5) throw new Error("Incomplete exclusion policy");
const fixtures = exclusions.filter(r => r.kind === "test-account" && r.email !== "benjaminepr@gmail.com");
const fixtureIds = fixtures.map(r => r.id), excludedIds = exclusions.map(r => r.id);
const sql = postgres(club.DATABASE_URL, { max: 1, connect_timeout: 15, connection: { default_transaction_read_only: true, statement_timeout: 90000 } });
const bq = new BigQuery({ projectId: app.BIGQUERY_PROJECT_ID, credentials: JSON.parse(app.BIGQUERY_SERVICE_ACCOUNT) });
await fs.mkdir(dir, { recursive: true, mode: 0o700 });
console.log("Reading Club dimensions and ledgers in one read-only snapshot…");
let data: Snapshot;
try {
  data = await sql.begin("isolation level repeatable read read only", async tx => {
    const members = await tx`SELECT id, "legacyId", "referralCode", name, surname, instagram, country, "createdAt", "updatedAt", "profileCompletedAt", "deletedAt",
      (id = ANY(${fixtureIds}) OR lower(email) ~ '@example\\.(test|invalid)$') AS synthetic,
      (id = ANY(${excludedIds}) OR lower(email) ~ '(@glovox\\.cl|@example\\.(test|invalid))$') AS "excludedFromMembership" FROM "User"`;
    const events = await tx`SELECT id, "externalId", slug, name, country, date, "createdAt", active, "cancelledAt" FROM "Event"`;
    const payments = await tx`SELECT "mpPaymentId" AS id, "userId" AS "memberId", "paidAt", "createdAt", amount, currency, "billingPeriod",
      "rawPayload"->>'description' AS description, "rawPayload"->>'external_reference' AS reference, "rawPayload"->>'reason' AS reason
      FROM "MercadoPagoPayment" WHERE kind='MEMBERSHIP' AND status='approved'`;
    const points = await tx`SELECT id, "userId" AS "memberId", "eventId", "createdAt", delta, type, reason, "legacyActionId" FROM "PointsEntry" WHERE id != 'random-id'`;
    const redemptions = await tx`SELECT r.id, r."userId" AS "memberId", r."eventId", r."createdAt", r.status, r."pointsSpent", r."unlockMethod", r."returnedAt", r."validatedAt",
      w.benefit, w.name AS "benefitName" FROM "Redemption" r LEFT JOIN "Reward" w ON w.id=r."rewardId"`;
    const [history] = await tx`SELECT min("recordedAt") AS start FROM "MembershipHistory"`;
    const codes: Snapshot["codes"] = [];
    for (const m of members) {
      codes.push({ code: m.referralCode, memberId: m.id, kind: "current" });
      if (m.legacyId != null && `FF${m.legacyId}` !== m.referralCode) codes.push({ code: `FF${m.legacyId}`, memberId: m.id, kind: "legacy" });
    }
    const categories: Record<string, string> = { TICKET_SALE_EARN: "ticket_sale", REFERRAL_COMMISSION: "referral_commission", SURVEY_EARN: "surveys", PRIME_BONUS: "prime_bonus", SIGN_UP_BONUS: "sign_up_bonus", INSTANT_WIN_EARN: "instant_win", REDEMPTION_SPEND: "redemption_spend", REDEMPTION_REFUND: "redemption_refund", MIGRATION_BASELINE: "migration_baseline", ADMIN_ADJUSTMENT: "admin_adjustment" };
    return snapshotSchema.parse({
      version: 1, runId: randomUUID(), extractedAt: new Date().toISOString(), salesThrough: null, salesFrom: "2024-01-01", ticketTableModifiedAt: new Date().toISOString(),
      membershipHistoryFrom: iso(history.start), salesPolicy: "generated-sales-v1-2026-09", sources: { members: true, sales: false, payments: true, benefits: true },
      members: members.map(m => ({ ...m, country: country(m.country), createdAt: iso(m.createdAt), updatedAt: iso(m.updatedAt), profileCompletedAt: iso(m.profileCompletedAt), deletedAt: iso(m.deletedAt) })),
      codes, events: events.map(e => ({ ...e, country: country(e.country), date: iso(e.date), createdAt: iso(e.createdAt), cancelledAt: iso(e.cancelledAt) })), sales: [],
      charges: payments.filter(p => !["DEMO-PAY-1", "DEMO-PAY-2"].includes(p.id) && !/pedro|donaci[oó]n|donation/i.test([p.description, p.reference, p.reason].join(" ")) && p.currency === "CLP").map(p => ({
        id: p.id, memberId: p.memberId, payerKey: p.memberId ?? `unlinked:${p.id}`, at: iso(p.paidAt ?? p.createdAt), amount: Number(p.amount), currency: p.currency,
        cadence: p.billingPeriod ?? (Number(p.amount) >= 30000 ? "YEARLY" : "MONTHLY"), inferredCadence: p.billingPeriod == null,
      })),
      points: points.map(p => {
        let category = categories[p.type] ?? p.type.toLowerCase();
        if (p.type === "ADMIN_ADJUSTMENT" && p.legacyActionId != null) {
          const prefix = String(p.reason ?? "").replace(/^\s*(migrated:)?\s*/i, "").toUpperCase();
          if (prefix.startsWith("ANSWER_FORM")) category = "surveys";
          if (prefix.startsWith("RANKING")) category = "ranking";
        }
        if (p.reason === "legacy_balance_on_return") category = "migration_baseline";
        return { id: p.id, memberId: p.memberId, eventId: p.eventId, at: iso(p.createdAt), delta: p.delta, category };
      }),
      redemptions: redemptions.map(r => ({ ...r, at: iso(r.createdAt), returnedAt: iso(r.returnedAt), validatedAt: iso(r.validatedAt), benefit: r.benefit ?? "UNKNOWN", benefitName: r.benefitName ?? "Beneficio histórico" })),
    });
  });
} finally { await sql.end(); }
console.log("Reading daily ticket aggregates from BigQuery (no buyer identity)…");
const syntheticTokens = [...new Set([...data.codes.filter(c => fixtureIds.includes(c.memberId)).map(c => c.code), ...fixtures.map(f => f.code)])];
const [meta] = await bq.dataset("glovox").table("tickets").getMetadata();
if (meta.location !== "US") throw new Error("Unexpected ticket dataset location");
const [rows] = await bq.query({
  query: `SELECT FORMAT_TIMESTAMP('%Y-%m-%d', FechaOrden, 'America/Santiago') AS day,
    COALESCE(EventoID, 'UNKNOWN') AS externalId, MIN(COALESCE(Evento, 'Evento sin identificar')) AS eventName,
    IF(STARTS_WITH(UPPER(TRIM(COALESCE(Referido, ''))), 'FF'), UPPER(TRIM(Referido)), '') AS code,
    COUNT(*) AS tickets, SUM(COALESCE(PrecioFinal, 0)) AS amount, COUNTIF(EsDevuelto) AS refunds,
    SUM(IF(EsDevuelto, COALESCE(PrecioFinal,0), 0)) AS refundedAmount, COUNTIF(PrecioFinal IS NULL) AS missingAmounts,
    FORMAT_TIMESTAMP('%Y-%m-%dT%H:%M:%E3SZ', MAX(FechaOrden), 'UTC') AS lastSaleAt
    FROM \`${app.BIGQUERY_PROJECT_ID}.glovox.tickets\`
    WHERE FechaOrden IS NOT NULL AND FechaOrden <= @cutoff AND IFNULL(MedioPago, '') != 'Otro'
      AND UPPER(TRIM(IFNULL(Referido, ''))) NOT IN UNNEST(@syntheticTokens)
      AND LOWER(TRIM(IFNULL(Email, ''))) NOT IN UNNEST(@syntheticEmails)
      AND NOT REGEXP_CONTAINS(LOWER(TRIM(IFNULL(Email, ''))), r'@example[.](test|invalid)$')
    GROUP BY day, externalId, code ORDER BY day`,
  params: { cutoff: new Date(data.extractedAt), syntheticTokens, syntheticEmails: fixtures.map(f => f.email.toLowerCase()) },
  types: { syntheticTokens: ["STRING"], syntheticEmails: ["STRING"] }, location: "US", maximumBytesBilled: "1000000000",
});
data.sales = rows;
data.salesThrough = rows.length ? rows.reduce((v: string, r: Snapshot["sales"][number]) => r.lastSaleAt > v ? r.lastSaleAt : v, rows[0].lastSaleAt) : null;
data.salesFrom = rows[0]?.day ?? "2024-01-01";
data.ticketTableModifiedAt = new Date(Number(meta.lastModifiedTime)).toISOString();
data.sources.sales = true;
data = snapshotSchema.parse(data);
validateSnapshot(data);
const currentFile = path.join(dir, "current.json");
let previous: Snapshot | null = null;
try { previous = snapshotSchema.parse(JSON.parse(await fs.readFile(currentFile, "utf8"))); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
if (previous) for (const table of ["members", "events", "sales", "charges", "points", "redemptions"] as const) {
  if (data[table].length < previous[table].length * 0.95) throw new Error(`${table} count dropped by more than 5%; publication refused`);
}
if (previous) {
  const owners = new Map(data.codes.map(c => [c.code.toUpperCase(), c.memberId]));
  for (const c of previous.codes) if (owners.has(c.code.toUpperCase()) && owners.get(c.code.toUpperCase()) !== c.memberId) throw new Error("Alias reassignment detected; publication refused");
  const currentMemberIds = new Set(data.members.map(m => m.id));
  const missing = previous.members.filter(m => !currentMemberIds.has(m.id));
  if (missing.length) throw new Error("Hard-deleted owner requires review before publication");
  for (const c of previous.codes) if (!owners.has(c.code.toUpperCase())) data.codes.push(c);
}
validateSnapshot(data);
const contents = JSON.stringify(data);
await fs.writeFile(path.join(dir, `${data.runId}.json`), contents, { mode: 0o600, flag: "wx" });
await fs.writeFile(path.join(dir, "current.tmp"), contents, { mode: 0o600 });
await fs.rename(path.join(dir, "current.tmp"), currentFile);
const owners = new Set(data.codes.map(c => c.code.toUpperCase()));
const ff = data.sales.filter(s => s.code.startsWith("FF"));
const totals = { tickets: ff.reduce((n, s) => n + s.tickets, 0), attributed: ff.filter(s => owners.has(s.code)).reduce((n, s) => n + s.tickets, 0) };
console.log(JSON.stringify({ runId: data.runId, extractedAt: data.extractedAt, salesThrough: data.salesThrough, members: data.members.length, codes: data.codes.length, events: data.events.length, dailySales: data.sales.length, charges: data.charges.length, points: data.points.length, redemptions: data.redemptions.length, ...totals, output: currentFile }));

}
async function main() {
  const dir = path.join(process.cwd(), ".cache/club-preview");
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const lock = path.join(dir, "collect.lock");
  const handle = await fs.open(lock, "wx", 0o600).catch(() => { throw new Error("Another collection owns collect.lock; inspect its process before removing a stale lock"); });
  try {
    await handle.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
    await collect();
    const archives = (await fs.readdir(dir)).filter(name => /^[a-f0-9-]{36}\.json$/.test(name));
    const dated = await Promise.all(archives.map(async name => ({ name, at: (await fs.stat(path.join(dir, name))).mtimeMs })));
    for (const old of dated.sort((a, b) => b.at - a.at).slice(14)) await fs.unlink(path.join(dir, old.name));
  } finally { await handle.close(); await fs.unlink(lock); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Club collection failed"); process.exitCode = 1; });
