# Donation ingestion and historical recovery

This standalone Node pipeline loads Mercado Pago donation payments into BigQuery and resolves their event using read-only snapshots of FF and Club. It does not modify operational databases, unlock invitations, issue tickets, send messages, charge payments or request refunds.

Destination: `root-emissary-313321.comunidadGlovox`, location `US`. Collection/publication do not change IAM; the separately approved cloud provisioning creates narrowly scoped runtime access. Payment payloads are allowlisted: payer identity, card data, email, phone, access codes and ticket URLs are excluded. See the [daily producer runbook](cloud/README.md) for deployment and operations.

## Run

From the glovox-data repository:

```sh
node --test scripts/donations/core.test.mjs scripts/donations/recovery.test.mjs
node scripts/donations/backfill.mjs collect --start 2020-01-01T00:00:00Z
node scripts/donations/backfill.mjs apply --run-dir /absolute/path/from/collection_complete
# Incremental collection and publication in one operation:
node scripts/donations/backfill.mjs sync
# Or collect first for inspection, then apply its completed run directory:
node scripts/donations/backfill.mjs collect --incremental
```

Collection is read-only remotely. `apply` writes four pipeline-owned tables, the publication lock and expiring per-run staging tables. Local administration also maintains the two reporting views; the cloud runtime uses their existing definitions. Applying the same collected run again is safe until a newer run or review decision supersedes it: keys are asserted unique and rows are merged transactionally without deleting history. Provider versions older than an existing payment cannot replace it. The post-load verification checks provider counts and exact decimal totals by kind, currency, status, mapping status and live mode. Old manifests without the current review fingerprint are intentionally rejected; recollect instead of bypassing the guard.

Credentials are read in memory from `.env.local`, `../ff/.env`, and `../club-glovox-v1/apps/club/.env.local`. Override paths using `--env`, `--ff-env`, and `--club-env`. The script requires the three verified Mercado Pago tokens to identify the same shared credential. Separate collector credentials require a dedicated adapter. The writer uses `BIGQUERY_SYNC_SERVICE_ACCOUNT`; the application's reader remains unchanged.

Private local artifacts live in the gitignored `.cache/donation-backfill/<run>/`, with owner-only directory/file modes. `manifest.json` contains coverage, source counts, exact totals and SHA-256 hashes of the load files. `verification.json` records the successful BigQuery reconciliation. Failed collections have no manifest and cannot be applied. Collection can be restarted; a completed collection can be applied without repeating provider reads.

## Tables and views

| Asset | Grain / purpose |
|---|---|
| `donation_payments` | One current provider record per `(collector_id, payment_id)` with financial details and mapping evidence. Monthly partition on creation time. |
| `donation_event_links` | One retained source entity per `(source_app, entity_type, entity_id)`, with its event and known payment IDs. Includes unpaid entities for historical reference resolution, never as donations. |
| `donation_fetch_issues` | Known source payment IDs unavailable from the provider, per run. Not counted as verified receipts. |
| `donation_ingestion_runs` | Requested coverage, search windows, source counts, checksums and financial totals per run. |
| `donation_recovery_reviews` | Explicit accepted/pending historical attribution decisions per collector/payment, with candidate event, sanitized evidence and decision ID. |
| `donation_attribution_runs` | Audited historical decision application and before/after reconciliation. |
| `donation_pipeline_lock` | Single shared publication lock used by attribution and ingestion transactions. |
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

The daily producer adds creation-time and updated-time discovery, 72-hour overlap, Saturday reconciliation and a rotating direct-payment recheck. Its collection timestamp describes that run's source reads, not a full refresh of every historical provider record. See the [cloud runbook](cloud/README.md) for coverage limits and monitoring. The dated sections below preserve the earlier manual-load evidence.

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

## Deeper recovery investigation: 2026-12-01

This investigation was read-only remotely. It did not apply another ingestion run,
change the live dashboard, restore a database, or enable recurring updates.

An exhaustive provider review covered all 3,443 unresolved payments, rather than
the earlier representative sample. Their financial fields and statuses still
match the saved load. None contains event metadata, line items, a merchant order,
or a global event code. The old FF checkout sent only `Donation <invitation id>`
or `Yoga <invitation id>` to the provider. Club's payment registry has no exact
payment-ID overlap with this unresolved set.

Existing Neon branches and snapshots were inspected with the owner's current
access. No retained branch represents the affected November 2025–March 2026
period, no snapshots are listed, and the project's current history retention is
24 hours. This does not rule out an external export. The archived March 2025
branch predates these payments; other retained branch points are after the loss.
Old courtesy distribution spreadsheets preserve event IDs and random access codes,
but their exported CSV format does not include the numeric invitation ID. Row
numbers, code ordering, event dates and adjacent invitation IDs are not reliable
substitutes for that missing relationship.

A new recovery source is GA4 property `463955464` (Comunidad Glovox). Historical
aggregated reports with `pagePath` and `pageReferrer` retain observations of an
event invitation page whose referrer is `/invite/payment?id=<id>&amount=<amount>`.
The path provides the FF event ID and the referrer provides the original invitation
ID. This is browser navigation evidence, not a restored source record or a new
payment. Never equate page views with donation counts or revenue.

- There are 516 unresolved payment records with a unique candidate event from this
  evidence: 441 approved payments / CLP 923,000 and 75 rejected attempts, covering
  nine catalog events. These candidates have **not** been applied.
- A separate April–June control matched all 202 invitations whose event is still
  present in FF, with no event conflicts. No historical candidate ID had conflicting
  events in the retrieved report. These checks support the method but do not turn
  navigation evidence into an original database backup.
- Queries for the 31 Santiago payment dates found same-day evidence for 399 of the
  441 approved candidates. For 377, the same-day referrer also carries the paid
  amount. There are 23 candidates whose paid amount was never seen in the retrieved
  referrers; retain that flag rather than editing the provider amount.
- If all 441 candidates were accepted, 2,661 approved payments / CLP 5,706,933 would
  remain without an event. The actual live unresolved balance remains unchanged at
  3,102 / CLP 6,629,933 until a reviewed attribution update is applied.
- The remaining Yoga reference has no matching navigation evidence. Its deletion
  is not explained by the courtesy migration, which explicitly excluded Yoga.
- 35 source invitations have multiple approved provider payments (77 payments in
  total). They are flagged for separate review, not deduplicated or refunded.

GA4's current event-data retention is two months. Detailed multi-dimensional
queries for the old period returned date-range truncation warnings. The simpler
aggregated reports used above returned the historical observations without those
warnings. Do not interpret an empty truncated response as proof that no visits
occurred. The available BigQuery GA4 exports contain no historical FF invitation
pages; the useful recovery evidence comes directly from the GA4 reporting API.

The private evidence packet is
`.cache/donation-backfill/deep-review-20261201/REPORT.md`. It includes the source
inventory, provider audit, query metadata, control comparisons, per-payment
candidate ledger, remaining-unresolved ledger, repeated-payment register, and
reproducible local checks. Files exclude payer contacts and ticket access URLs;
access codes are retained only as SHA-256 hashes. Keep the packet out of Git and
deployment artifacts. Any later application must preserve provider financial
fields and original evidence, label the recovery source explicitly, retain
conflicts, and reconcile both counts and amounts before/after.

## Approved recovery applied: 2026-12-01

Decision `ga4_20261201_same_day_amount_v1` applies the owner's approval of the
377 strongest payment-level candidates. Their GA4 navigation evidence identifies
the same FF invitation and event, on the payment's Santiago calendar date, with
the provider's gross amount. This remains explicitly labeled historical recovery,
not an original operational record. The other 64 approved candidates stay pending;
the 75 rejected candidate attempts were not included in the authorization.

`apply-recovery.mjs` wrote 441 review decisions and changed attribution only in a
single guarded transaction at `2026-12-01T20:44:03.136Z`. Every non-attribution
payment field was compared before/after, including financial values, status,
provider payload and observation timestamps. No source entity link was rewritten.
The private execution receipt is
`.cache/donation-backfill/deep-review-20261201/recovery-apply-receipt.json`.

| Measure | After attribution only |
|---|---:|
| Newly associated approved payments | 377 / CLP 774,000 |
| Accepted historical review decisions | 377 |
| Pending historical candidates, still without event | 64 / CLP 149,000 |
| All approved payments | 7,502 / CLP 17,125,766 (unchanged) |
| Approved payments associated to events | 4,777 / CLP 11,269,833 |
| Approved payments without event | 2,725 / CLP 5,855,933 |
| All-status unresolved detail | 3,066 records, including 341 rejected |
| Associated events | 27 |

Reviews are keyed by collector and payment, never only by invitation. Accepting one
payment cannot approve a second charge sharing its reference. The daily collector
reapplies accepted decisions only when identity, creation time, currency and gross
amount still match, preserving their audit evidence. Conflicting source evidence
is visible as a conflict. Pending decisions remain pending even if a later source
snapshot offers a match. Mercado Pago remains authoritative for status, refunds,
fees and net amounts. No candidate is automatically accepted by the pipeline.

## Incremental publication verified: 2026-12-01

Run `20261201204738001_6e39d70d` collected incrementally and published successfully
at `2026-12-01T20:51:34.790Z`. It scanned 118 provider records, directly revisited
200 older payments and produced 211 normalized donation records for merging.
All 125,733 retained source links and 4,424 known payment IDs were considered.
No provider fetch issue occurred. All 377 accepted and 64 pending decisions survived.

Separately from historical attribution, the run discovered four new approved
GLO203 courtesy payments of CLP 2,000 each, created after the previous baseline.
The verified aggregate became **7,506 approved payments / CLP 17,133,766**:
Yoga 1,001 / CLP 3,234,000 and courtesies 6,505 / CLP 13,899,766.
Unresolved figures remain 2,725 approved / CLP 5,855,933, including the 64 pending
candidates / CLP 149,000. The actual application's reader reconciled these values,
27 event rows, 62 unresolved pages (50 first-page and 16 last-page records),
non-overlapping page keys and the unchanged 1,734-payment Bosko allocation.

The independently deployed daily producer uses the approved infrastructure and
the existing Club scheduling pattern. See its [deployment and operations record](cloud/README.md).
