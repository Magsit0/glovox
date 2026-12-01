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
