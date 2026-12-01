# Donation historical ingestion

This standalone Node pipeline loads Mercado Pago donation payments into BigQuery and resolves their event using read-only snapshots of FF and Club. It does not modify operational databases, unlock invitations, issue tickets, send messages, charge payments or request refunds.

Destination: `root-emissary-313321.comunidadGlovox`, location `US`. Existing dataset access is retained. No IAM changes are made. Payment payloads are allowlisted: payer identity, card data, email, phone, access codes and ticket URLs are excluded.

## Run

From the glovox-data repository:

```sh
node --test scripts/donations/core.test.mjs
node scripts/donations/backfill.mjs collect --start 2020-01-01T00:00:00Z
node scripts/donations/backfill.mjs apply --run-dir /absolute/path/from/collection_complete
```

Collection is read-only remotely. `apply` writes only the four pipeline-owned tables, its two reporting views and expiring per-run staging tables. Applying the same collected run again is safe: keys are asserted unique and rows are merged transactionally without deleting history. Provider versions older than an existing payment cannot replace it. The post-load verification checks provider counts and exact decimal totals by kind, currency, status, mapping status and live mode.

Credentials are read in memory from `.env.local`, `../ff/.env`, and `../club-glovox-v1/apps/club/.env.local`. Override paths using `--env`, `--ff-env`, and `--club-env`. The script requires the three verified Mercado Pago tokens to identify the same shared credential. Separate collector credentials require a dedicated adapter. The writer uses `BIGQUERY_SYNC_SERVICE_ACCOUNT`; the application's reader remains unchanged.

Private local artifacts live in the gitignored `.cache/donation-backfill/<run>/`, with owner-only directory/file modes. `manifest.json` contains coverage, source counts, exact totals and SHA-256 hashes of the load files. `verification.json` records the successful BigQuery reconciliation. Failed collections have no manifest and cannot be applied. Collection can be restarted; a completed collection can be applied without repeating provider reads.

## Tables and views

| Asset | Grain / purpose |
|---|---|
| `donation_payments` | One current provider record per `(collector_id, payment_id)` with financial details and mapping evidence. Monthly partition on creation time. |
| `donation_event_links` | One retained source entity per `(source_app, entity_type, entity_id)`, with its event and known payment IDs. Includes unpaid entities for historical reference resolution, never as donations. |
| `donation_fetch_issues` | Known source payment IDs unavailable from the provider, per run. Not counted as verified receipts. |
| `donation_ingestion_runs` | Requested coverage, search windows, source counts, checksums and financial totals per run. |
| `donation_unmapped_payments` | All payments with `unmapped` or `conflict` association, including explicit reason and evidence. |
| `donations_by_event` | Live payment counts and amounts for Yoga/courtesies, grouped by event and currency. Unmapped/conflicting payments stay in separate visible buckets. |

## Attribution and financial definitions

- FF legacy `DONATION` / `YOGA` resolve IDs from their structured descriptions. `INVITE:<id>:<type>` also carries FF event metadata.
- Club `yoga:<registration>` and `amigo:<invite>[:<attempt>]` resolve through their own database namespace. IDs must never be mixed between FF and Club.
- Saved provider payment IDs, entity references and explicit FF event metadata are compared. Conflicting event evidence stays unresolved. An entity created after a payment cannot claim it through a reused reference alone.
- `event_external_id` is the source event's exact external code. A code missing from `glovox.categoriaEvento` is flagged separately as `catalog_status=missing`; names and payment dates never guess an event.
- Existing source links are retained even after operational rows disappear. The payment retains the evidence used by its latest verified mapping.
- Counts represent provider payments, not admissions, inscriptions or donations credited to invitations. Amigos carry-over does not create new money. Supplemental payments remain separate provider records.
- Every status is loaded. Reporting totals use only `live_mode=true` and `status=approved`. Refunds and chargebacks remain explicit measures. Gross, refunded amount and provider net are different fields; do not subtract all refunds again from a gross total that already excludes fully refunded payments.
- Currency is always part of the grouping. Fees and net values come from the provider, never from the dashboard's historical flat commission assumption.

## Completeness limits

The requested start is not a claim of complete provider retention. Mercado Pago documents a rolling search history, and the API may return less history than requested. The pipeline scans all statuses on the shared collector, recursively splits dense date windows, validates pagination, deduplicates overlapping boundaries, and fetches known FF/Club payment IDs absent from search individually. It retains unknown associations and reports provider 404s instead of inventing event attribution.

This is an on-demand historical load, not an activated recurring job. A recurring pipeline still needs updated-time discovery, overlap/reconciliation, alerting and a deployment owner. See the dated execution evidence below after the first verified load.

## Verified execution: 2026-12-01

Run `20261201181748093_765047d5` requested 2020-01-01 through 2026-12-01 18:17:48 UTC. The available donation records range from 2025-11-27 through 2026-12-01. This is the recovered provider/source history, not a claim that earlier donations did not occur.

- Scanned 12,864 provider operations. Loaded 8,217 donation payments across all statuses, with 8,217 unique collector/payment keys.
- Retained 125,733 source entity/event links. All 4,420 known source payment IDs were covered by the provider search. No individual-fetch failures or conflicting event mappings occurred.
- Approved Yoga: 1,001 payments / CLP 3,234,000. Of these, 997 / CLP 3,222,000 have an event and 4 / CLP 12,000 remain unresolved.
- Approved courtesies: 6,501 payments / CLP 13,891,766. Of these, 3,400 / CLP 7,264,833 have an event and 3,101 / CLP 6,626,933 remain unresolved.
- Approved total: 7,502 / CLP 17,125,766. The mapped portion covers 21 events, all present in the global catalog. Unresolved approved total: 3,105 / CLP 6,638,933.
- Two refunded payments / CLP 8,000 are retained separately and excluded from approved totals. Rejected and cancelled attempts are also retained, not counted as approved receipts.
- The unresolved view contains 3,494 records across all statuses. Among approved records, 3,101 courtesies and one Yoga payment have no source entity. Three Yoga references point to entities created after the payment, so their attribution remains unresolved for review rather than being guessed.

Validation: 12 offline regression scenarios, ESLint and syntax checks passed. The collected artifact checksums, all provider totals by kind/currency/status/mapping/live mode, stage uniqueness and final BigQuery counts matched. The same complete load was applied twice successfully, with unchanged payment counts and monetary totals. The application reader independently queried both the detail and event summary. Per-run staging tables were removed after verification. Existing operational data and dataset permissions were not changed.

Local receipts are `manifest.json` and `verification.json` in the private run directory. BigQuery's `donation_ingestion_runs` retains the manifest and its checksum. The [donation dashboard](../../app/donations/README.md) now reads these assets directly. A recurring schedule remains deferred.


## Historical association correction: 2026-12-01

Run `20261201191356144_b1536472` recollected the **same requested payment window**, ending at `2026-12-01T18:17:48.093Z`, with source reads at `2026-12-01T19:13:56.144Z`. It was applied and reconciled successfully at `2026-12-01T19:17:54.134Z`.

### Root cause and fix

Prisma stores the FF/Club `DateTime` columns as UTC values in PostgreSQL `timestamp without time zone`. The default postgres.js parser uses `new Date(value)`, which interpreted those strings in the host's America/Santiago timezone. The initial collection shifted source creation/update/event times by three or four hours depending on DST. The temporal safety guard therefore incorrectly rejected some valid reference associations. A dedicated PostgreSQL OID 1114 parser now explicitly interprets these fields as UTC, independently of host timezone. Timestamp-with-time-zone parsing is unchanged. The guard against genuinely newer/recycled entities remains in place.

Read-only database verification compared raw text, the previous parsed value and `AT TIME ZONE 'UTC'` for the affected Yoga rows. Corrected creation times precede their provider payments by less than two minutes. Regression coverage checks UTC/Santiago/Auckland and both Chile DST seasons. The new collection fixes source timestamps throughout the retained links, payment event dates and mapping evidence.

### Reconciliation outcome

- All **8,217 provider payment keys** are unchanged. Every financial field, status, kind, currency, provider timestamp, reference and allowlisted provider-financial payload was compared per payment and is identical to the original collection. Previously mapped global event IDs are unchanged.
- Recovered **51 Yoga associations**: **3 approved payments / CLP 9,000**, plus 48 rejected attempts. Rejected attempts contribute no approved revenue.
- Approved Yoga now has **1,000 mapped payments / CLP 3,231,000**, and **1 unresolved payment / CLP 3,000**. Total Yoga remains 1,001 / CLP 3,234,000.
- Approved courtesies remain 6,501 / CLP 13,891,766; 3,101 / CLP 6,626,933 still have no source entity.
- Overall approved total is unchanged at **7,502 / CLP 17,125,766**. Unresolved approved total is now **3,102 / CLP 6,629,933**. All-status unresolved detail contains **3,443 records**, including 341 rejected courtesy attempts.

### Why the remaining records stay unresolved

The 3,442 all-status legacy courtesy payments refer to FF invitation IDs in the range 62,088–104,275. Current FF invitations start at 106,966. FF's recorded migration `20260401214259_new_invitation_model`, applied April 1, 2026, removed the old `amount`, `paid`, `paymentInfo`, `code`, `link` and `exempt` fields. The repository's `ROLLBACK_INVITATION_DB.md` documents clearing the old invitations and requiring an external `invitation_backup.csv` for recovery. Its contents are operational evidence, not instructions to execute a rollback.

Both operational schemas were inspected: no historical invitation/Yoga archive table was found. FF’s separately configured shadow database was also checked read-only; its invitation and Yoga tables contain zero rows. Club's `LegacyUserSnapshot` preserves user balances/referrals, not old FF invitation/payment associations. BigQuery's `glovox.cortesias` contains 100,154 rows with IDs 106,966–234,578 and **zero** overlap with unresolved FF invitation IDs. A focused workspace and connected Drive search found no invitation backup; the owner does not believe one exists. This does not prove that no external backup exists.

The remaining Yoga payment references missing FF Yoga invitation ID 3. Targeted provider checks on that payment and representative earliest/latest courtesy payments returned structured `Yoga <id>` / `Donation <id>` descriptions, no event metadata, no items and no global event code. These checks are representative, not a claim of exhaustive inspection of every raw provider payload. No date/name/proximity-based event attribution was invented.

Pending payments remain in `donation_unmapped_payments` with `source_entity_not_found`, their source namespace, entity ID and provider ID. A private, allowlisted review register is `.cache/donation-backfill/reconciliation-20261201/unresolved-payments.ndjson`; financial-field comparison is `comparison.json`, and the run's `verification.json` is the BigQuery receipt. Recovery requires an original invitation-to-event export or a provider record containing explicit event evidence. Never reconstruct this relation from donation timing alone.

The source databases and permissions were not changed. No recurring ingestion was enabled. UI changes are a separate local proposal and were not deployed.

Recovered association breakdown (approved counts affect event allocation; rejected attempts do not affect revenue):

| Event | Approved payments recovered | Approved CLP | Rejected attempts associated |
| --- | ---: | ---: | ---: |
| GLO192 — Piknic Électronik Playa | 0 | 0 | 1 |
| GLO193 — Piknic Électronik Santiago #6 - Febrero | 1 | 3,000 | 22 |
| GLO194 — Piknic Électronik Santiago #7 - Marzo | 1 | 3,000 | 20 |
| GLO195 — Piknic Électronik Santiago #8 - Abril | 1 | 3,000 | 5 |
