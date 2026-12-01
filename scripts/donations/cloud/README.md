# Daily donation producer

Implementation follows the deployed `data-governance-club` producer discussed in
the Codex chat **Actualizar dashboard con datos de números**
(`01a232e9-2d7f-7c52-a772-2296c292df8c`). It is an independent cloud producer;
dashboard requests never run ingestion. Source code remains versioned here and an
allowlisted package is deployed separately from the Next.js application.

## Current status

**Deployed and enabled on 2026-12-01**, after the owner explicitly approved the
infrastructure scope below. The 377 reviewed associations are applied; 64 payments
remain pending. Both local incremental publication and an authenticated Scheduler
execution have passed financial, attribution and application-reader checks.

## Approved infrastructure scope

Project `root-emissary-313321`, region `us-central1`, existing BigQuery location US:

- Two service accounts: `donation-pipeline` (runtime) and `donation-scheduler`
  (authenticated invocation only). No downloaded service account key.
- Three Secret Manager secrets: `donations-ff-database-url`,
  `donations-club-database-url`, `donations-mercadopago-token`. Runtime access only;
  existing project administrators retain administrative permissions.
- Two PostgreSQL login roles: `donations_ff_reader` and `donations_club_reader`.
  SELECT only on three FF and five Club attribution views. No raw user/contact,
  raw payment JSON, INSERT, UPDATE or DELETE access. Views and grants are additive;
  operational rows and existing application roles are unchanged.
- Private `donation_ingestion` staging dataset, with 24-hour table expiration.
  Its writer is the runtime identity; no public/domain reader grant.
- Runtime `roles/bigquery.jobUser` at project level; table-level data editing only
  on `comunidadGlovox.donation_payments`, `donation_event_links`,
  `donation_fetch_issues`, `donation_ingestion_runs`, `donation_pipeline_lock`.
  Read-only access to `donation_recovery_reviews`, both donation reporting views,
  and `glovox.categoriaEvento`. No dataset-wide editing of `comunidadGlovox`.
- Private Gen2 function `donations-daily`, Node.js 22, 1 GiB, timeout 540 seconds,
  max one instance and concurrency one. Only the scheduler receives service-level
  invocation permission; no `allUsers` binding.
- Cloud Scheduler `donations-daily`, **06:45 America/Santiago**, daily; three
  retries with 60–600 second backoff, bounded by one hour. Club's 06:30 job and the
  legacy 08:00 job remain unchanged. This adds normal function, BigQuery, secret
  storage and scheduler usage charges; no paid service plan is upgraded.

## Collection and publication

Each run reads FF and Club through repeatable-read, read-only transactions and
archives source entity links. It scans Mercado Pago by both creation time and
last-updated time from the last successful collection minus 72 hours. Saturday
also rescans the rolling preceding 365 days. Provider search retention still
limits discoverable history.

New source payment IDs missing from the warehouse are fetched directly. Two
hundred previously stored payments not already observed are rechecked each run,
oldest `last_observed_at` first, to revisit refunds outside search retention.
An unavailable known payment aborts publication for investigation. Old records
are never deleted because they disappeared from search. Historical state outside
search retention is therefore eventually reconciled, not guaranteed current every
day; backlog/200 is a conservative rotation bound when no other scan sees them.

The collector asserts the configured Mercado Pago account, deduplicates payment
IDs, validates provider pagination and retains only allowlisted financial and
attribution fields. No donor identity, card data or invitation access URL enters
BigQuery or logs. The Mercado Pago credential supports the existing account;
this producer calls GET endpoints only and exposes no charge/refund operation.

Historical review decisions are separate, keyed by `(collector_id,payment_id)`.
Accepted decisions require unchanged source namespace, entity ID, creation time,
currency and gross amount. A new conflicting source event remains a conflict.
Pending decisions cannot be promoted automatically, including when operational
source evidence appears later. Payment statuses, refunds and net amounts still
come exclusively from Mercado Pago. No new GA4 candidates are approved by the job.

Staging is separate from reporting. A transaction acquires the shared publication
lock, rechecks the parent run and the complete review-registry fingerprint, merges
all four tables, and verifies payment keys/statuses/amounts/mapping before commit.
Concurrent or stale publication fails without changing the last good dataset.
Older provider versions cannot replace newer ones. Same-run retries are
idempotent. Completed run manifests retain checksums, coverage, counts and totals.

## Deploy within the approved scope

```sh
node --test scripts/donations/core.test.mjs scripts/donations/recovery.test.mjs
node scripts/donations/cloud/provision.mjs --apply
bash scripts/donations/cloud/deploy.sh
```

The deployment script creates/updates and enables the schedule, then submits a test
invocation. Cloud Scheduler requires an enabled job for `RunJob`; a paused job
cannot be manually triggered. Do not treat acknowledgement as successful publication.
Verify the function completion log, a newer run manifest, unchanged historical
decisions, exact financial reconciliation and the application's actual reader.
Keep the job enabled only after these checks pass. Pause immediately on failure:

```sh
gcloud scheduler jobs pause donations-daily --project=root-emissary-313321 --location=us-central1
```

`provision.mjs` keeps secrets in memory/stdin and writes only an owner-readable
local operational copy under `.cache/donation-backfill/cloud-operations/`.
That directory is never a deployment input. Existing managed DB roles/secrets
are reused; the script does not silently rotate an unknown role's credential.

## Operations and monitoring

Structured logs distinguish `donation_sync_complete` from `donation_sync_failed`;
errors expose types and safe assertion text, not SQL/HTTP credential objects.
Scheduler retries failures; publication history and the dashboard's collection
timestamp show the last good data. The dashboard warns when the timestamp is
older than 36 hours. No Slack/email notification or new recipient is configured.

Use `gcloud scheduler jobs describe donations-daily`, function logs and
`comunidadGlovox.donation_ingestion_runs` to investigate a missed run. Pause the
schedule before changing reconciliation behavior; never disable checks to publish.
Only expiring staging is automatically removed. Long-term reporting records and
review evidence are retained. Credentials can be rotated by adding secret versions
and deploying a new function revision; never print their values.

Rollback the function to the prior reviewed source and keep the schedule paused
until validated. Reversing a historical attribution requires a separate reviewed
decision update; do not replay an old pre-review manifest. Stored review hashes
reject those stale inputs.

## Verified deployment: 2026-12-01

- Provisioning completed at `20:55:04Z`. Both restricted PostgreSQL identities
  read 108 events and were verified unable to select or update raw `User` rows.
  Three FF and five Club security-barrier views expose only attribution fields.
- Gen2 `donations-daily` deployed successfully in `us-central1`, with the runtime
  identity and three Secret Manager references. Its service-level invoker policy
  contains only `donation-scheduler`; there is no public binding or downloaded key.
- Scheduler's OIDC audience is the exact Cloud Run service URL. The test began at
  `21:00:40Z`, published run `20261201210040960_c026fd56`, logged
  `donation_sync_complete` at `21:02:32.959Z`, and received HTTP 200.
- The run scanned 117 provider payments, directly rechecked 200 older payments,
  merged 211 donation records and 125,733 source links, and had zero fetch issues.
  The warehouse contains 8,221 unique payment keys, including 7,506 approved
  payments / CLP 17,133,766. No duplicate or financial mismatch was found.
- All 377 accepted decisions still map to their approved event (CLP 774,000).
  All 64 pending decisions remain unmapped (CLP 149,000). Overall approved
  unresolved total remains 2,725 payments / CLP 5,855,933.
- Scheduler state is `ENABLED`, cron `45 6 * * *`, timezone `America/Santiago`.
  The next scheduled slot after verification is December 2, 2026 at 06:45 local
  (`09:45Z`). No Club job was changed.

Private receipts are under `.cache/donation-backfill/cloud-operations/`:
`provision-receipt.json`, `verification-receipt.json` and `deploy.log`.
The application-reader reconciliation is
`.cache/donation-backfill/deep-review-20261201/dashboard-after-cloud.log`.
These are local operational artifacts, not Git or deployment inputs.
