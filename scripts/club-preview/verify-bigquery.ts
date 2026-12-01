/** Read-only reconciliation of the live warehouse consumer against ticket-grain SQL. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { parseEnv } from "node:util";
import { BigQuery } from "@google-cloud/bigquery";
import { readClubWarehouse, warehouseConfig } from "../../lib/club/warehouse";
import { buildReport } from "../../lib/club/model";
import { parseFilters } from "../../lib/club/filters";
import policy from "../../lib/club/policy.json";

async function main() {
  const env = parseEnv(await fs.readFile(".env.local", "utf8"));
  if (!env.BIGQUERY_SERVICE_ACCOUNT) throw new Error("Missing BigQuery reader configuration");
  const bq = new BigQuery({ projectId: env.BIGQUERY_PROJECT_ID, credentials: JSON.parse(env.BIGQUERY_SERVICE_ACCOUNT) });
  const config = warehouseConfig(env.BIGQUERY_PROJECT_ID, env.CLUB_CORE_DATASET);
  const snapshot = await readClubWarehouse(bq, config);
  const filters = parseFilters({ period: "custom", from: "2026-11-01", to: "2026-11-30" }, null);
  const report = buildReport(snapshot, filters, "bigquery", false, false);
  const { project, dataset } = config;
  const [expected] = await bq.query({ location: "US", maximumBytesBilled: "1000000000",
    query: `WITH members AS (
      SELECT id, JSON_VALUE(payload,'$.synthetic')='true' AS synthetic
      FROM \`${project}.${dataset}._members\` WHERE run_id=@runId
    ), codes AS (
      SELECT JSON_VALUE(payload,'$.normalized_code') AS code, JSON_VALUE(payload,'$.member_id') AS member_id
      FROM \`${project}.${dataset}._referral_codes\` WHERE run_id=@runId
    ), grouped AS (
      SELECT m.id, COUNT(*) AS tickets FROM \`${project}.glovox.tickets\` t
      JOIN codes c ON c.code=UPPER(TRIM(t.Referido)) JOIN members m ON m.id=c.member_id
      WHERE NOT m.synthetic AND STARTS_WITH(UPPER(TRIM(t.Referido)), 'FF')
        AND DATE(t.FechaOrden,'America/Santiago') BETWEEN @from AND @to
        AND IFNULL(t.MedioPago,'')!='Otro'
        AND UPPER(TRIM(t.Referido)) NOT IN UNNEST(@syntheticTokens)
        AND LOWER(TRIM(IFNULL(t.Email,''))) NOT IN UNNEST(@syntheticEmails)
        AND NOT REGEXP_CONTAINS(LOWER(TRIM(IFNULL(t.Email,''))), r'@example[.](test|invalid)$')
      GROUP BY m.id
    ) SELECT id,tickets,RANK() OVER(ORDER BY tickets DESC) AS rank FROM grouped ORDER BY id`,
    params: { runId: snapshot.runId, from: filters.from, to: filters.to, syntheticTokens: policy.syntheticCodes.map(c => c.toUpperCase()), syntheticEmails: policy.syntheticEmails },
    types: { syntheticTokens: ["STRING"], syntheticEmails: ["STRING"] },
  });
  assert.deepEqual(report.sellers.map(({ id, tickets, rank }) => ({ id, tickets, rank })).sort((a,b) => a.id.localeCompare(b.id)), expected);
  assert.equal(report.sellers.reduce((n,s) => n+s.tickets,0), report.summary.attributed);
  assert.equal(report.events.reduce((n,e) => n+e.tickets,0), report.summary.tickets);
  assert.equal(report.months.reduce((n,m) => n+m.tickets,0), report.summary.tickets);
  assert.equal(report.summary.attributed + report.summary.unresolved, report.summary.tickets);
  assert.equal(report.available.payments, false); assert.equal(report.available.benefits, false);
  const [[population]] = await bq.query({ location: "US", maximumBytesBilled: "1000000000",
    query: `SELECT
      COUNTIF(DATE(TIMESTAMP(JSON_VALUE(payload,'$.created_at')), 'America/Santiago') <= @to) AS registered,
      COUNTIF(DATE(TIMESTAMP(JSON_VALUE(payload,'$.created_at')), 'America/Santiago') BETWEEN @from AND @to) AS newMembers,
      COUNTIF(DATE(TIMESTAMP(JSON_VALUE(payload,'$.profile_completed_at')), 'America/Santiago') BETWEEN @from AND @to) AS completed
      FROM \`${project}.${dataset}._members\` WHERE run_id=@runId
      AND JSON_VALUE(payload,'$.excluded_from_membership')='false'
      AND JSON_VALUE(payload,'$.deleted_at') IS NULL`,
    params: { runId: snapshot.runId, from: filters.from, to: filters.to },
  });
  assert.deepEqual({ registered: report.summary.registered, newMembers: report.summary.newMembers, completed: report.summary.completed }, population);
  const syntheticIds = new Set(snapshot.members.filter(m => m.synthetic).map(m => m.id));
  const syntheticTokens = [...new Set([...policy.syntheticCodes, ...snapshot.codes.filter(c => syntheticIds.has(c.memberId)).map(c => c.code)].map(c => c.trim().toUpperCase()))];
  const [money] = await bq.query({ location: "US", maximumBytesBilled: "1000000000",
    query: `WITH catalog AS (
      SELECT EventoID, IF(COUNT(DISTINCT NULLIF(UPPER(TRIM(Pais)), ''))=1, MAX(NULLIF(UPPER(TRIM(Pais)), '')), NULL) AS country
      FROM \`${project}.glovox.categoriaEvento\` GROUP BY EventoID
    ), core_events AS (
      SELECT JSON_VALUE(payload,'$.external_id') AS id FROM \`${project}.${dataset}._events\` WHERE run_id=@runId
    ) SELECT CASE c.country WHEN 'CL' THEN 'CLP' WHEN 'PE' THEN 'PEN' WHEN 'BR' THEN 'BRL' WHEN 'AR' THEN 'ARS' ELSE 'UNKNOWN' END AS currency,
      SUM(IF(DATE(t.FechaOrden,'America/Santiago') BETWEEN @from AND @to, COALESCE(t.PrecioFinal,0),0)) AS amount,
      COUNTIF(DATE(t.FechaOrden,'America/Santiago') BETWEEN @from AND @to) AS tickets,
      COUNTIF(e.id IS NULL AND c.country IS NOT NULL) AS allHistoryCataloguedTicketsWithoutClubEvent,
      COUNTIF(c.country IS NULL AND DATE(t.FechaOrden,'America/Santiago') BETWEEN @from AND @to) AS unclassifiedTickets
    FROM \`${project}.glovox.tickets\` t LEFT JOIN catalog c USING(EventoID) LEFT JOIN core_events e ON e.id=t.EventoID
    WHERE t.FechaOrden <= @cutoff AND STARTS_WITH(UPPER(TRIM(t.Referido)),'FF') AND IFNULL(t.MedioPago,'')!='Otro'
      AND UPPER(TRIM(t.Referido)) NOT IN UNNEST(@syntheticTokens)
      AND LOWER(TRIM(IFNULL(t.Email,''))) NOT IN UNNEST(@syntheticEmails)
      AND NOT REGEXP_CONTAINS(LOWER(TRIM(IFNULL(t.Email,''))), r'@example[.](test|invalid)$')
    GROUP BY currency`,
    params: { runId: snapshot.runId, cutoff: new Date(snapshot.ticketTableModifiedAt), from: filters.from, to: filters.to, syntheticTokens, syntheticEmails: policy.syntheticEmails.map(email => email.trim().toLowerCase()) },
    types: { syntheticTokens: ["STRING"], syntheticEmails: ["STRING"] },
  });
  for (const row of money) assert.ok(Math.abs((report.summary.money[row.currency] ?? 0) - row.amount) < 0.0001, `Money mismatch for ${row.currency}`);
  assert.equal(money.reduce((n, row) => n + row.tickets, 0), report.summary.tickets);
  assert.equal(money.reduce((n, row) => n + row.unclassifiedTickets, 0), report.summary.unclassifiedTickets);
  const cataloguedTicketsWithoutClubEvent = money.reduce((n, row) => n + row.allHistoryCataloguedTicketsWithoutClubEvent, 0);
  const allHistory = buildReport(snapshot, { ...filters, from: snapshot.salesFrom, to: snapshot.ticketTableModifiedAt.slice(0,10) }, "bigquery", false, false);
  assert.equal(allHistory.events.filter(e => !snapshot.events.some(core => core.externalId === e.externalId) && e.country).reduce((n, e) => n + e.tickets, 0), cataloguedTicketsWithoutClubEvent);
  const paginated = buildReport(snapshot, { ...filters, page: 2 }, "bigquery");
  assert.deepEqual(paginated.sellers.map(s => s.id), report.sellers.slice(25,50).map(s => s.id));
  const opaque = report.sellers.find(s => s.codes.some(c => /^FF[A-Z]/.test(c)));
  assert.ok(opaque);
  const searched = buildReport(snapshot, { ...filters, search: opaque.codes.find(c => /^FF[A-Z]/.test(c))! }, "bigquery");
  assert.equal(searched.sellers[0].id, opaque.id); assert.equal(searched.sellers[0].rank, opaque.rank);
  const pe = buildReport(snapshot, { ...filters, lockedCountry: "PE" }, "bigquery", false, false);
  assert.ok(pe.events.every(e => e.country === "PE"));
  assert.ok(pe.options.countries.every(c => c === "PE"));
  const oneEvent = report.events[0];
  const detail = buildReport(snapshot, { ...filters, events: [oneEvent.externalId] }, "bigquery", false, false);
  assert.equal(detail.summary.tickets, oneEvent.tickets);
  console.log(JSON.stringify({ source: "bigquery", runId: snapshot.runId, extractedAt: snapshot.extractedAt, ticketTableModifiedAt: snapshot.ticketTableModifiedAt,
    members: snapshot.members.length, codes: snapshot.codes.length, events: snapshot.events.length,
    cataloguedTicketsWithoutClubEvent,
    november: { tickets: report.summary.tickets, sellers: report.sellerCount, attributed: report.summary.attributed, ...population, money: report.summary.money, peruTickets: pe.summary.tickets },
    checks: ["every seller ticket count and rank vs independent SQL", "registrations and profiles vs UTC-aware SQL", "money and unclassified tickets vs catalog SQL", "catalogued events absent from core", "event and chart totals", "pagination", "opaque code search", "country access", "event detail", "unavailable ledgers"] }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Reconciliation failed"); process.exitCode=1; });
