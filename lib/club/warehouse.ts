/** BigQuery-only Club source. Raw buyer identity never leaves the aggregate query. */
import type { BigQuery } from "@google-cloud/bigquery";
import { snapshotSchema, type Snapshot } from "./types";
import { validateSnapshot } from "./model";
import policy from "./policy.json";
import { sourceInstant as instant } from "./instants";
import { applyEventCountries, catalogCountries } from "./countries";

export function warehouseConfig(project: string | undefined, dataset = "club_core") {
  if (!project || !/^[a-zA-Z0-9_-]+$/.test(project) || !/^[a-zA-Z0-9_]+$/.test(dataset)) throw new Error("Invalid Club warehouse configuration");
  return { project, dataset };
}

type Payload = Record<string, unknown>;
const optionalInstant = (value: unknown) => value == null ? null : instant(value);
const country = (value: unknown) => value == null ? "CL" : String(value).trim().toUpperCase() || null;

export function mapCore(run: { run_id: string; extracted_at: unknown; counts: string | Record<string, number> }, rows: Record<"members" | "referral_codes" | "events", Payload[]>): Omit<Snapshot, "sales"> {
  const counts = typeof run.counts === "string" ? JSON.parse(run.counts) : run.counts;
  for (const key of ["members", "referral_codes", "events"] as const) {
    if (rows[key].length !== counts[key]) throw new Error(`Incomplete published Club ${key}`);
  }
  return {
    version: 1, runId: run.run_id, extractedAt: instant(run.extracted_at), salesPolicy: "generated-sales-v1-2026-09",
    salesThrough: null, salesFrom: "2024-01-01", ticketTableModifiedAt: instant(run.extracted_at), membershipHistoryFrom: null,
    sources: { members: true, sales: true, payments: false, benefits: false }, charges: [], points: [], redemptions: [],
    members: rows.members.map(m => ({
      id: m.id as string, legacyId: m.legacy_id as number | null, name: m.name as string, surname: m.surname as string,
      instagram: m.instagram as string | null, country: country(m.country), createdAt: instant(m.created_at), updatedAt: instant(m.source_updated_at),
      profileCompletedAt: optionalInstant(m.profile_completed_at), deletedAt: optionalInstant(m.deleted_at),
      // Missing eligibility is rejected by the snapshot schema, never silently included.
      synthetic: m.synthetic as boolean, excludedFromMembership: m.excluded_from_membership as boolean,
    })),
    codes: rows.referral_codes.map(c => ({ code: c.code as string, memberId: c.member_id as string, kind: c.kind as "current" | "legacy" })),
    events: rows.events.map(e => ({ id: e.id as string, externalId: e.external_id as string, slug: e.slug as string, name: e.name as string,
      country: e.country_raw == null ? null : country(e.country_raw), date: instant(e.event_date), createdAt: instant(e.created_at), active: e.active as boolean, cancelledAt: optionalInstant(e.cancelled_at) })),
  };
}

export async function readClubWarehouse(bq: BigQuery, config: ReturnType<typeof warehouseConfig>): Promise<Snapshot> {
  const { project, dataset } = config;
  const options = { location: "US", maximumBytesBilled: "1000000000" };
  const [runs] = await bq.query({ ...options, query: `SELECT run_id, extracted_at, counts FROM \`${project}.${dataset}._runs\` ORDER BY extracted_at DESC LIMIT 1` });
  if (!runs.length) throw new Error("No published Club core snapshot");
  const run = runs[0];
  const tables = ["members", "referral_codes", "events"] as const;
  // Pin every dimension to the same manifest, even if a daily publication happens mid-read.
  const results = await Promise.all(tables.map(async table => {
    const [rows] = await bq.query({ ...options, query: `SELECT payload FROM \`${project}.${dataset}._${table}\` WHERE run_id=@runId`, params: { runId: run.run_id } });
    return rows.map((r: { payload: string }) => JSON.parse(r.payload) as Payload);
  }));
  const core = mapCore(run, { members: results[0], referral_codes: results[1], events: results[2] });
  const [catalog] = await bq.query({ ...options, query: `SELECT EventoID AS externalId,
    ARRAY_AGG(DISTINCT NULLIF(UPPER(TRIM(Pais)), '') IGNORE NULLS) AS countries
    FROM \`${project}.glovox.categoriaEvento\` GROUP BY EventoID` });
  core.events = applyEventCountries(core.events, catalog);
  core.eventCountries = catalogCountries(catalog);
  const syntheticIds = new Set(core.members.filter(m => m.synthetic).map(m => m.id));
  const syntheticTokens = [...new Set([...policy.syntheticCodes, ...core.codes.filter(c => syntheticIds.has(c.memberId)).map(c => c.code)].map(c => c.trim().toUpperCase()))].sort();
  const [meta] = await bq.dataset("glovox").table("tickets").getMetadata();
  if (meta.location !== "US") throw new Error("Unexpected ticket dataset location");
  const [sales] = await bq.query({ ...options,
    query: `SELECT FORMAT_TIMESTAMP('%Y-%m-%d', FechaOrden, 'America/Santiago') AS day,
      COALESCE(EventoID, 'UNKNOWN') AS externalId, MIN(COALESCE(Evento, 'Evento sin identificar')) AS eventName,
      IF(STARTS_WITH(UPPER(TRIM(COALESCE(Referido, ''))), 'FF'), UPPER(TRIM(Referido)), '') AS code,
      COUNT(*) AS tickets, SUM(COALESCE(PrecioFinal, 0)) AS amount, COUNTIF(EsDevuelto) AS refunds,
      SUM(IF(EsDevuelto, COALESCE(PrecioFinal,0), 0)) AS refundedAmount, COUNTIF(PrecioFinal IS NULL) AS missingAmounts,
      FORMAT_TIMESTAMP('%Y-%m-%dT%H:%M:%E3SZ', MAX(FechaOrden), 'UTC') AS lastSaleAt
      FROM \`${project}.glovox.tickets\`
      WHERE FechaOrden IS NOT NULL AND FechaOrden <= @cutoff AND IFNULL(MedioPago, '') != 'Otro'
        AND UPPER(TRIM(IFNULL(Referido, ''))) NOT IN UNNEST(@syntheticTokens)
        AND LOWER(TRIM(IFNULL(Email, ''))) NOT IN UNNEST(@syntheticEmails)
        AND NOT REGEXP_CONTAINS(LOWER(TRIM(IFNULL(Email, ''))), r'@example[.](test|invalid)$')
      GROUP BY day, externalId, code ORDER BY day`,
    params: { cutoff: new Date(Number(meta.lastModifiedTime)), syntheticTokens, syntheticEmails: policy.syntheticEmails.map(email => email.trim().toLowerCase()).sort() },
    types: { syntheticTokens: ["STRING"], syntheticEmails: ["STRING"] },
  });
  const data = snapshotSchema.parse({ ...core, sales,
    salesThrough: sales.reduce((latest: string | null, row: { lastSaleAt: string }) => !latest || row.lastSaleAt > latest ? row.lastSaleAt : latest, null),
    salesFrom: sales[0]?.day ?? "2024-01-01", ticketTableModifiedAt: new Date(Number(meta.lastModifiedTime)).toISOString(),
  });
  validateSnapshot(data);
  return data;
}
