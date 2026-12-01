# Club core producer

Canonical source for the independently deployed `club-core-daily` GCP function.
Project `root-emissary-313321`, region `us-central1`, BigQuery location `US`.
The original ignored `data-governance-club/` checkout had no Git remote. Its reviewed
source is preserved here without credentials or local history; use this directory for
future releases. Vercel and dashboard requests never deploy or invoke ingestion.

## Contracts and access

The typed views `club_core.members`, `referral_codes` and `events` select one published
run. Private version tables become visible together through `_runs`; `_lock` serializes
publication and retention. A failed extraction/load/validation preserves the previous run.
Exact aliases retain their verified owner, including historical `FF<legacyId>` codes.
Empty extracts, conflicting aliases, hard deletions and count drops over 5% fail closed.
Source hashes preserve `changed_at` for unchanged values. Timestamps serialize as UTC;
event country preserves the source value, including null. See [operations](OPERATIONS.md).

Runtime `club-core-pipeline@root-emissary-313321.iam.gserviceaccount.com` has BigQuery
job execution, dataset write access limited to `club_core`, and access to the single
`club-core-database-url` secret. The Neon `club_reporting_reader` role has column-level
SELECT for required dimensions; no raw email, phone, document, birth date or writes.
`member-flags.sql` exposes ID and derived eligibility booleans without email disclosure.
Keep its explicit exclusions aligned with `lib/club/policy.json` after reviewed changes.
The source transaction is repeatable-read/read-only. No private service-account key is used.

## Validate and deploy

Create a local Python environment and install `requirements.txt` for first-time setup.
From this directory, run `python -m unittest -v` (25 synthetic tests). Tests never perform
live writes. Run `bq query --location=US --use_legacy_sql=false < verify-baseline.sql`
against the current baseline before deployment. This query returns aggregate checks only.

```bash
gcloud functions deploy club-core-daily --gen2 --project=root-emissary-313321 \
  --region=us-central1 --runtime=python313 --source=. --entry-point=main \
  --trigger-http --no-allow-unauthenticated \
  --service-account=club-core-pipeline@root-emissary-313321.iam.gserviceaccount.com \
  --memory=512Mi --timeout=540s --max-instances=1 --concurrency=1 \
  --set-secrets=CLUB_DATABASE_URL=club-core-database-url:latest

gcloud scheduler jobs run club-core-daily --project=root-emissary-313321 \
  --location=us-central1
bq query --location=US --use_legacy_sql=false < verify.sql
```

The existing Scheduler job runs `30 6 * * *`, `America/Santiago`. Its identity
`club-core-scheduler@root-emissary-313321.iam.gserviceaccount.com` has invoker access only
to this service. Deadline 540 seconds, three retries, 60–600 second backoff, one-hour
retry window. Deployment reuses this job and does not change other pipelines.

Scheduler acknowledgement is insufficient: verify the newer manifest, all three view
counts, aliases and function completion. Retention keeps the latest 14 publications plus
everything within 36 hours, including bounded in-flight loads. It never deletes source
records. Cleanup failure is logged separately after successful publication and returns
HTTP 200; do not repeat full ingestion just to repair cleanup.

For historical deployment evidence, current release status and acceptance limitations,
see the [Club release record](../../app/club/RELEASE.md). PRIME, payments, points and
benefits remain outside this producer's scope.
