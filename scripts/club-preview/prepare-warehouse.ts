/** Build a private, reviewable governance handoff. This program never writes to BigQuery. */
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { snapshotSchema } from "../../lib/club/types";
import { normalizeCode, validateSnapshot } from "../../lib/club/model";

const tables = ["members", "codes", "events", "sales", "charges", "points", "redemptions"] as const;
type Table = typeof tables[number];
const fields: Record<Table, Record<string, string>> = {
  members: { id: "STRING", legacyId: "INT64", name: "STRING", surname: "STRING", instagram: "STRING", country: "STRING", createdAt: "TIMESTAMP", updatedAt: "TIMESTAMP", profileCompletedAt: "TIMESTAMP", deletedAt: "TIMESTAMP", synthetic: "BOOL", excludedFromMembership: "BOOL" },
  codes: { code: "STRING", memberId: "STRING", kind: "STRING" },
  events: { id: "STRING", externalId: "STRING", slug: "STRING", name: "STRING", country: "STRING", date: "TIMESTAMP", createdAt: "TIMESTAMP", active: "BOOL", cancelledAt: "TIMESTAMP" },
  sales: { day: "DATE", externalId: "STRING", eventName: "STRING", code: "STRING", tickets: "INT64", amount: "NUMERIC", refunds: "INT64", refundedAmount: "NUMERIC", missingAmounts: "INT64", lastSaleAt: "TIMESTAMP" },
  charges: { id: "STRING", memberId: "STRING", at: "TIMESTAMP", amount: "NUMERIC", currency: "STRING", cadence: "STRING", inferredCadence: "BOOL" },
  points: { id: "STRING", memberId: "STRING", eventId: "STRING", at: "TIMESTAMP", delta: "INT64", category: "STRING" },
  redemptions: { id: "STRING", memberId: "STRING", eventId: "STRING", at: "TIMESTAMP", benefit: "STRING", benefitName: "STRING", status: "STRING", pointsSpent: "INT64", unlockMethod: "STRING", returnedAt: "TIMESTAMP", validatedAt: "TIMESTAMP" },
};

async function main() {
  const project = process.env.BIGQUERY_PROJECT_ID || "root-emissary-313321";
  const dataset = process.env.CLUB_REPORTING_DATASET || "club_reporting";
  if (!/^[a-zA-Z0-9_-]+$/.test(project) || !/^[a-zA-Z0-9_]+$/.test(dataset)) throw new Error("Invalid destination identifier");
  const base = path.join(process.cwd(), ".cache/club-preview");
  const data = snapshotSchema.parse(JSON.parse(await fs.readFile(path.join(base, "current.json"), "utf8")));
  validateSnapshot(data);
  if (!/^[a-f0-9-]{36}$/.test(data.runId)) throw new Error("Expected a UUID run ID");
  // Equal normalized aliases owned by one member become one warehouse row.
  data.codes = [...new Map(data.codes.map(c => [normalizeCode(c.code), { ...c, code: normalizeCode(c.code) }])).values()];
  const suffix = data.runId.replaceAll("-", "");
  const out = path.join(base, "warehouse-handoff", data.runId);
  await fs.mkdir(out, { recursive: true, mode: 0o700 });
  const write = (name: string, text: string) => fs.writeFile(path.join(out, name), text, { mode: 0o600 });
  const fq = (table: string) => `\`${project}.${dataset}.${table}\``;
  const rowSchema = "run_id:STRING,entity_key:STRING,payload:STRING,loaded_at:TIMESTAMP,source_hash:STRING,warehouse_changed_at:TIMESTAMP";
  const ddl = "run_id STRING, entity_key STRING, payload STRING, loaded_at TIMESTAMP, source_hash STRING, warehouse_changed_at TIMESTAMP";
  const metadata = Object.fromEntries(Object.entries(data).filter(([key]) => !tables.includes(key as Table)));
  const counts: Record<string, number> = {};
  const load: string[] = [];
  const setup: string[] = [
    "-- Run only in an existing restricted US dataset after reviewing effective IAM.",
    `CREATE TABLE IF NOT EXISTS ${fq("snapshot_manifest")} (run_id STRING, status STRING, metadata STRING, published_at TIMESTAMP);`,
    `CREATE TABLE IF NOT EXISTS ${fq("publication_lock")} (id INT64, revision INT64);`,
    `MERGE ${fq("publication_lock")} t USING (SELECT 1 id) s ON t.id=s.id WHEN NOT MATCHED THEN INSERT (id,revision) VALUES (1,0);`,
  ];
  const checks: string[] = [];
  const inserts: string[] = [];
  const views: string[] = [];
  for (const table of tables) {
    const rows = data[table].map(row => {
      const record = row as Record<string, unknown>;
      const key = table === "codes" ? String(record.code) : table === "sales" ? JSON.stringify([record.day, record.externalId, record.code]) : String(record.id);
      const payload = JSON.stringify(row);
      return { run_id: data.runId, entity_key: key, payload, loaded_at: data.extractedAt, source_hash: createHash("sha256").update(payload).digest("hex"), warehouse_changed_at: data.extractedAt };
    });
    counts[table] = rows.length;
    await write(`${table}.ndjson`, rows.map(row => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : ""));
    setup.push(`CREATE TABLE IF NOT EXISTS ${fq(table)} (${ddl}) CLUSTER BY run_id;`);
    const stage = `${table}_stage_${suffix}`;
    // Empty optional sources still need a typed staging table.
    load.push(rows.length
      ? `bq --project_id='${project}' --location=US load --replace --source_format=NEWLINE_DELIMITED_JSON '${dataset}.${stage}' '${table}.ndjson' '${rowSchema}'`
      : `bq --project_id='${project}' --location=US query --use_legacy_sql=false 'CREATE OR REPLACE TABLE ${fq(stage)} (${ddl})'`);
    checks.push(`ASSERT (SELECT COUNT(*)=${rows.length} AND COUNT(DISTINCT entity_key)=${rows.length} FROM ${fq(stage)}) AS '${table} count/key mismatch';`);
    inserts.push(`INSERT INTO ${fq(table)} SELECT s.* REPLACE(IF(p.source_hash=s.source_hash,p.warehouse_changed_at,s.warehouse_changed_at) AS warehouse_changed_at) FROM ${fq(stage)} s LEFT JOIN ${fq(table)} p ON p.run_id=previous_run AND p.entity_key=s.entity_key;`);
    const columns = Object.entries(fields[table]).map(([name, type]) => `${type === "STRING" ? `JSON_VALUE(t.payload, '$.${name}')` : `SAFE_CAST(JSON_VALUE(t.payload, '$.${name}') AS ${type})`} AS ${name.replace(/[A-Z]/g, x => `_${x.toLowerCase()}`)}`);
    views.push(`CREATE OR REPLACE VIEW ${fq(`current_${table}`)} AS SELECT t.run_id, t.loaded_at, t.source_hash, t.warehouse_changed_at, ${columns.join(", ")} FROM ${fq(table)} t WHERE t.run_id=(SELECT run_id FROM ${fq("snapshot_manifest")} WHERE status='published' ORDER BY published_at DESC LIMIT 1);`);
  }
  // One transaction serializes publishers, revalidates against the warehouse and
  // makes all seven tables visible together. A retry of the same run is a no-op.
  const publish = [
    "DECLARE previous_run STRING;",
    "BEGIN TRANSACTION;",
    `ASSERT (SELECT COUNT(*)=1 FROM ${fq("publication_lock")} WHERE id=1) AS 'Publication lock must be initialized';`,
    `UPDATE ${fq("publication_lock")} SET revision=revision+1 WHERE id=1;`,
    `SET previous_run=(SELECT run_id FROM ${fq("snapshot_manifest")} WHERE status='published' ORDER BY published_at DESC LIMIT 1);`,
    `IF NOT EXISTS (SELECT 1 FROM ${fq("snapshot_manifest")} WHERE run_id='${data.runId}' AND status='published') THEN`,
    ...checks,
    `ASSERT NOT EXISTS(SELECT 1 FROM ${fq("snapshot_manifest")} WHERE run_id=previous_run AND TIMESTAMP(JSON_VALUE(metadata,'$.extractedAt')) > TIMESTAMP('${data.extractedAt}')) AS 'Refusing to replace newer data';`,
    `ASSERT (SELECT ${counts.members} >= COUNT(*)*0.95 FROM ${fq("members")} WHERE run_id=previous_run) AS 'Member count dropped by more than 5 percent';`,
    `ASSERT NOT EXISTS(SELECT 1 FROM ${fq("members")} p LEFT JOIN ${fq(`members_stage_${suffix}`)} s USING(entity_key) WHERE p.run_id=previous_run AND s.entity_key IS NULL) AS 'Hard-deleted owner requires reviewed handling';`,
    `ASSERT NOT EXISTS(SELECT 1 FROM ${fq("codes")} p LEFT JOIN ${fq(`codes_stage_${suffix}`)} s USING(entity_key) WHERE p.run_id=previous_run AND (s.entity_key IS NULL OR JSON_VALUE(p.payload,'$.memberId')!=JSON_VALUE(s.payload,'$.memberId'))) AS 'Historical alias missing or reassigned';`,
    ...inserts,
    `INSERT INTO ${fq("snapshot_manifest")} VALUES ('${data.runId}','published',${JSON.stringify(JSON.stringify(metadata))},CURRENT_TIMESTAMP());`,
    "END IF;",
    "COMMIT TRANSACTION;",
  ].join("\n");
  const publishScript = ["#!/usr/bin/env bash", "set -euo pipefail", 'cd -- "$(dirname -- "$0")"',
    '# Governance-only. Dataset/schema/IAM must already be provisioned. No app runtime calls this file.',
    ...load,
    `bq --project_id='${project}' --location=US query --use_legacy_sql=false < publish.sql`,
    ...tables.map(t => `bq --project_id='${project}' --location=US query --use_legacy_sql=false 'DROP TABLE IF EXISTS ${fq(`${t}_stage_${suffix}`)}'`),
  ].join("\n") + "\n";
  views.push(`CREATE OR REPLACE VIEW ${fq("club_seller_daily")} AS SELECT s.day, s.external_id, e.country AS event_country, c.member_id, m.country AS member_country, SUM(s.tickets) tickets, SUM(s.amount) generated_sales, SUM(s.refunds) refunded_tickets FROM ${fq("current_sales")} s LEFT JOIN ${fq("current_codes")} c ON c.code=s.code LEFT JOIN ${fq("current_members")} m ON m.id=c.member_id LEFT JOIN ${fq("current_events")} e ON e.external_id=s.external_id WHERE STARTS_WITH(s.code,'FF') AND NOT IFNULL(m.synthetic,FALSE) GROUP BY 1,2,3,4,5;`);
  await write("setup.sql", setup.join("\n") + "\n");
  await write("views.sql", views.join("\n\n") + "\n");
  await write("publish.sql", publish + "\n");
  await write("publish.sh", publishScript);
  await write("manifest.json", JSON.stringify({ ...metadata, project, dataset, location: "US", counts }, null, 2));
  await write("README.md", `# Club governance handoff\n\nPrivate snapshot ${data.runId}, extracted ${data.extractedAt}. Nothing in this package has been uploaded.\n\n1. Review the producer ownership, dataset effective IAM and dedicated writer account. Do not grant new access implicitly. Provision an existing restricted US dataset; run setup.sql once.\n2. From the producer environment, run bash publish.sh. All staging loads must succeed before the transactional manifest publish. Retry the complete script after a conflict; it is idempotent by run ID.\n3. Install views.sql and reconcile current_* counts, member code ownership, native currencies and unknown attribution against the local manifest.\n4. Move the read-only collector and this packaging logic to the maintained governance producer, using its secret/config clients. Schedule at 06:30 America/Santiago only after a controlled refresh is verified. Never schedule a fixed snapshot package.\n5. Keep at most 14 successful runs; delete only noncurrent runs older than the retention window after the consumer cache TTL. Expire abandoned *_stage_* tables after 48 hours.\n6. Roll back by appending a published manifest for a retained validated run; never modify operational Club records or legacy comunidadGlovox tables.\n\nThe payloads deliberately omit documents, email, phone, birth date, raw payment payloads and auth fields. A separate restricted identity/history contract is needed for Maxi's complete subscription history; it must not be added to dashboard response data.\n`);
  console.log(JSON.stringify({ prepared: out, runId: data.runId, counts, warehouseWrites: 0 }));
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Warehouse preparation failed"); process.exitCode = 1; });
