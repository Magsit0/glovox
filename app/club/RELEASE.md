# Club release evidence — 2026-12-01–02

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
retries exist, but do not replace notifications. On 2026-12-02, the owner explicitly
accepted closing this delivery and deferring both items to future work:

- Configure failed-run, retention-failure and 36-hour publication-absence alerts after
  selecting an authorized recipient and verifying notification delivery.
- Exercise an existing country-restricted account through pages, direct links, filters
  and CSV exports when an authorized session is available.

These items are not implemented or claimed as verified. No notification recipient,
account impersonation or access grant is authorized by this deferral. PRIME and benefits
remain separately deferred as recorded in the delivery scope. The implemented delivery,
production verification and documentation are complete.

## Publication status

Production publication is authorized by the owner. The app uses the existing GitHub
`Magsit0/glovox` main → Vercel `glovox/data-glovox` integration at `https://data.glovox.io`.
The connected Vercel CLI/plugin identity cannot manage that team's project; use the existing
Git integration and GitHub deployment/status evidence, without relinking or creating a project.

The initial producer deployed on 2026-12-01. Scheduler runs at 06:30 America/Santiago,
concurrency/max instances one, with authenticated invocation only. The reviewed UTC,
retention and safe-diagnostic corrections deployed as revision `club-core-daily-00004-siw`
at 22:41:07Z. The source is application commit `3e1a927b0c633bdd03e93a52aa7610f888a67ccd`.

The first authenticated Scheduler invocation published `d66d72c5-fe66-46af-aaea-cf63d7acc261`
at 22:42:03Z: 10,349 members, 10,487 codes and 108 events. All view IDs were unique; the
retention transaction completed without error. The application reader reconciled that
run against independent SQL, including all November ranks and amounts.

A second invocation published `064fdf44-93c4-4ee5-9d37-b6ccadb536b6` at 22:43:53Z:
10,350 members, 10,488 codes and 108 events. All 20,944 unchanged prior rows preserved
`changed_at`; all historical aliases remained and no code owner was orphaned. Both
retention scripts reached DONE without error; the second completed at 22:44:11Z.
The runtime identity, single-instance/concurrency limits and dedicated Scheduler-only
invoker policy were rechecked. The daily job remains ENABLED with its existing schedule.

## Production acceptance — 2026-12-02

GitHub main contains application commit `3e1a927b0c633bdd03e93a52aa7610f888a67ccd`.
The [Vercel deployment](https://vercel.com/glovox/data-glovox/4VwRvfVWpmqQnHpoboNcf6aTjPMB)
and GitHub Production deployment `8210779778` reached success at 22:44:45Z on December 1.
The production deployment URL is `https://data-glovox-dr626o0ki-glovox.vercel.app`;
the requested live domain was tested at `https://data.glovox.io/club`.

Normal authenticated browser acceptance verified Summary's current-year default,
Members/ranking for November, Events and the Piknic #4 detail (197 tickets / 87 sellers),
and the light Venta Club view for 2025/2026. Historical monthly FX loaded in production,
including September 2025. The downloaded ranking has 298 rows / 822 tickets, descending
counts and correct competition ranks; original-currency totals match independent SQL.
Both annual Venta Club CSVs have 12 rows and match all 23 previously reconciled monthly
rates, observation counts, observation dates, conversions and totals at export precision.
December has no published reference and zero PEN sales; no rate is invented. A request
without session credentials to the CSV route redirects to sign-in (HTTP 307).

The first automatic daily run published `91f9bd00-d027-4b1e-8aab-4926b02ab883` at
2026-12-02 09:30:39Z (06:30 America/Santiago), extracted at 09:30:26Z. It contains
10,361 members, 10,499 aliases and 108 events. The actual application reader consumed
this run and again reconciled all November counts, ranks, amounts, scope and event totals.
The live browser shows this 06:30 dimension refresh and the separately updated ticket feed.
This is warehouse/application evidence; the administrative GCP login expired on December 2,
so no claim is made about that day's runtime log inspection. Earlier manual-run HTTP 200,
IAM configuration and completed retention jobs were verified before expiry.

Private CSVs, manifests, build logs and reconciliation receipts remain outside Git in
`.cache/club-preview/closeout/` or the owner's Downloads directory. No secrets, member
records or browser session state are published in this release record.
