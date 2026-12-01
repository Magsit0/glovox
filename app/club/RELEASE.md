# Club release evidence — 2026-12-01

## Scope and reviewed implementation

This release connects Summary, Members/ranking and Events to `club_core` and the existing
ticket feed, with ticket-count ranking, annual defaults and a branded Venta Club view using
monthly historical PEN/CLP rates. PRIME and benefits remain explicitly deferred by the owner.
Source is [documented here](README.md); ingestion operations are
[documented separately](../../scripts/club-core/OPERATIONS.md).

Four independent read-only Claude review gates covered the core reporting and producer
corrections. Confirmed findings were fixed; the final code review had no remaining code/test
findings. A final low-priority SQL baseline type check was corrected and verified separately.
The later Venta Club UI/FX change has automated, live-data and browser verification; it was
not part of those earlier Claude packets. Private packets and raw evidence are ignored.

## Verified before publication

- 48 Club TypeScript tests pass, including real report/export modules with mocked session
  and source I/O, locked-country isolation, revoked access, cache failures, CSV parity,
  cross-timezone dates, missing/ambiguous catalog entries and monthly FX arithmetic.
- Full repository preflight passed: deploy-source check, ESLint and default Turbopack build.
  The host uses `WS_NO_BUFFER_UTIL=1` to avoid its optional native-addon conflict.
- 25 producer tests pass: read-only extraction, source/baseline validation, alias ownership,
  atomic publication, overlap handling, stable hashes and post-publication cleanup failure.
- A real BigQuery retention dry run passed. The actual generated retention SQL also ran
  against synthetic TEMP tables, covering latest-14/36-hour retention, old/recent orphans
  and the publication lock. This rehearsal did not delete persistent warehouse rows.
- Strict read-only baseline checks found 10,335 members, 10,473 aliases and 108 events,
  with zero invalid IDs/payload IDs, hashes, timestamps or alias structures.
- The application reader consumed run `f5d5b34c-07d9-4e3a-b60b-233fd69be81f`.
  Independent ticket-grain SQL matched all November seller counts and competition ranks:
  822 tickets, 298 sellers, 100% attribution, including 55 Peru tickets.
- After UTC normalization, November's population was 10,269 registered, 1,352 new and
  1,174 profiles completed. Generated amounts were CLP 27,240,900 and PEN 7,295.72.
  Earlier pre-correction population counts are superseded by this UTC-based result.
- Two identical live ticket queries demonstrated cache reuse: first 64,244,214 processed
  bytes; second cache hit with zero processed/billed bytes.
- The actual FX adapter matched 23 monthly means against independent BigQuery same-day
  cross aggregation (12 in 2025, January–November 2026). January 2026 was
  262.9852719997543 CLP/PEN over 20 observations; November was 290.3204471678315 over 21.
- Normal Google-authenticated local browser checks covered summary, pagination, search,
  ticket/amount ordering, country filters, events/detail and CSV. Venta Club verified
  2025/2026, September BCRP coverage, annual default and no page overflow at 360/390px.
  Both downloaded annual CSVs matched rates, conversions and totals at exported precision.

## Source quality limits

An all-history read-only audit found 1,209 exact duplicate non-FF rows in legacy GLX001/
GLX002 and six repeated non-FF Fever order/item keys with nonidentical payloads. No repeated
candidate key affected FF tickets. Preserve the existing all-channel row-count denominator
until the data owner chooses a verified deduplication rule. No unverified cleanup is included.

Country isolation has automated module-level coverage. An actual existing country-restricted
account has not been exercised in the browser; no account was impersonated or granted new
permissions for testing. Operational failed-run, retention and 36-hour absence notifications
also need an explicitly authorized recipient. The dashboard freshness warning and Scheduler
retries exist, but do not replace notifications. Owner disposition is pending at release prep.

## Publication status

Production publication is authorized by the owner. The app uses the existing GitHub
`Magsit0/glovox` main → Vercel `glovox/data-glovox` integration at `https://data.glovox.io`.
The connected Vercel CLI/plugin identity cannot manage that team's project; use the existing
Git integration and GitHub deployment/status evidence, without relinking or creating a project.

The initial producer deployed on 2026-12-01. Scheduler runs at 06:30 America/Santiago,
concurrency/max instances one, with authenticated invocation only. The reviewed UTC,
retention and safe-diagnostic corrections still await this release's cloud rollout.
Final commit, deployment, live manifest and application checks will be recorded after verification.
