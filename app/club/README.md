# Club reporting

Authenticated views: `/club` (summary), `/club/sellers` (member population and ranking),
`/club/events` (event comparison and detail), and `/club/earnings` (Venta Club).
The ranking defaults to tickets sold; ties share rank. Amount sorting requires one currency.
Sorting precedes pagination and CSV export. The initial core window is the current Santiago
calendar year through today; explicit month, previous-month and custom windows still work.
Clearing filters restores the annual default.

## Data and authorization

The default source is `root-emissary-313321.club_core` plus the existing hourly
`root-emissary-313321.glovox.tickets` feed. `BIGQUERY_PROJECT_ID` and
`BIGQUERY_SERVICE_ACCOUNT` supply the existing reader identity. Optional
`CLUB_CORE_DATASET` overrides the dimension dataset. No ledger migration is required.

`lib/club/warehouse.ts` pins all three dimension reads to one latest `_runs` manifest.
Payload counts, keys, eligibility flags and alias ownership are validated. Sales are
parameterized BigQuery queries at daily/event/code grain with a bounded scan. Buyer
identity is used only inside exclusion predicates and is never returned. Identical feed
modification times and sorted exclusions permit BigQuery result-cache reuse.

The shared source cache lasts 60 seconds, coalesces in-flight loads and backs off failures
for 30 seconds. It caches only unfiltered source data. Each request authorizes the session
and applies country scope before building a report. A failed refresh can retain the last
good in-process source with a visible warning; a cold failure renders unavailable. Core
freshness thresholds are 36 hours for dimensions and three hours for the hourly feed.
CSV uses the same session, country scope and filters, exports all matching sellers, escapes
untrusted cells and sends `private, no-store`. No filtered user report is cached.

Ingestion is independent of Next.js: the [daily producer](../../scripts/club-core/README.md)
runs at 06:30 America/Santiago. The original local governance checkout had no remote;
its canonical source is now versioned under `scripts/club-core`, deployed separately to
GCP and excluded from Vercel CLI uploads. The application remains read-only against BQ.
Member eligibility exposes derived booleans without raw email access. Explicit account
exclusions mirror Club Números as reviewed on 2026-12-01; keep `lib/club/policy.json`
aligned with the producer's `member-flags.sql`. Email suffix rules are evaluated at source.

PRIME, new payment history, points and benefits are explicitly deferred and displayed as
pending rather than zero. Existing historical Mercado Pago aggregates in Venta Club are
preserved; they do not represent new PRIME ledger integration. The seven-table local
research handoff is not the production data path and must not replace the core producer.

## Definitions

- Generated sales preserve `generated-sales-v1-2026-09` from Club Números: `PrecioFinal`,
  including fees, refunded sales and real staff sales; excluding courtesy and confirmed
  tests. Counts retain the source row grain. Generated sales are not Club income.
- Exact trimmed, uppercase current and `FF<legacyId>` aliases resolve to one current
  string member ID. Unknown codes remain in totals and attribution coverage. Ownership
  conflict, hard deletion or a count drop over 5% blocks replacement. No fuzzy matching.
- Event country is the exact external-ID join to `glovox.categoriaEvento.Pais`. Missing or
  ambiguous catalog matches remain unclassified and invisible to country-scoped viewers.
  The authority includes feed events without Club metadata; missing dates remain unknown.
- Access is event-based: scoped viewers can see sellers of their permitted events,
  including cross-country sellers. Member population is separately member-country scoped.
  Member null country retains the existing CL default. Filters never widen permissions;
  labels, quality counts and exports are scoped before returning data.
- Currency comes from the central event country. Core views never convert or sum across
  CLP/PEN/BRL/ARS. Unknown currency remains labeled and cannot render as a zero amount.
- Registrations count the current source population, not unmigrated historical accounts.
  Event filters do not redefine registration counts. First/dormant sellers use all available
  prior sales within the selected scope. Member country choices include members without sales.
- Legacy naive timestamps represent UTC. Santiago boundaries include DST. Windows shorter
  than 62 days use daily buckets; longer ones use months. Comparisons use equal elapsed
  days; partial days omit percentages because the source cannot match intraday cutoffs.
- Research-only ledger definitions: PRIME follows linked approved payment coverage with
  35/370-day grace and annual MRR = cash/12. History before 2026-10-08 is not reconstructed.
  Baseline points are not newly issued points, and redemptions are not attendance. None of
  these research contracts imply live ledger availability in this release.

## Venta Club and historical FX

Venta Club reuses the light Club tokens, GT Cinetype, cards, chart and table. Its independent
year selector supports 2025 through the current year. Only selected-year rows reach the
client; future months are not shown as zero. Navigation into it drops unsupported core
filters; leaving it restores the core annual default. Historical sales/payment criteria
remain unchanged. Country-scoped viewers never fetch the global payment aggregate.

The monthly PEN-to-CLP equivalent is the equal-weight mean of same-day CLP/USD divided by
PEN/USD observations, using the full rate for arithmetic:

- CLP: existing read-only `referencia.tipo_cambio.units_per_usd`, including its governed
  non-business-day carry-forward values.
- PEN: public BCRP daily interbank selling series `PD04638PD`. One request covers all
  supported years, with validated observations cached for six hours, request coalescing
  and 60-second failure backoff. Raw upstream responses are not cached.
- Only dates with positive finite values in both series count. Identical duplicates do
  not alter weights; conflicting duplicates are excluded. Rates never cross month boundaries.
- Current-month values are provisional. Missing FX preserves original PEN and marks the
  monthly/aggregate CLP equivalent unavailable. The chart shows only known components.
- CSV exports original cents, unrounded rate, observation count and latest observation date.
  Negative numeric adjustments remain numeric; display rounding does not affect calculations.

BCRP receives only dates, no credentials, private sales or user data. Its `/ing` locale
still uses `Set` for September. The adapter supplies an explicit curl-compatible client
identifier to avoid appended browser-detector PHP warnings. Invalid HTML/challenge responses
are rejected. A valid cached reference for the same cutoff may survive transient failure;
observation dates remain visible. [Official series](https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/resultados/PD04638PD).

## Verification and local operation

```bash
node --import tsx --test lib/club/*.test.ts
WS_NO_BUFFER_UTIL=1 npm run preflight
node --import tsx scripts/club-preview/verify-bigquery.ts
```

The first command covers model, actual report/export modules with mocked I/O, country
isolation, cache failure/recovery, timezone boundaries, warehouse wiring, monthly FX and
CSV arithmetic. `preflight` runs source checks, full ESLint and the default Next.js build.
`WS_NO_BUFFER_UTIL=1` avoids this host's optional native WebSocket-addon conflict.
The live verifier reconciles aggregates and every seller rank using independent ticket-grain
SQL. See [release evidence and acceptance limits](RELEASE.md).

Inspect existing process/port/log before starting a server. Never build and serve from the
same output directory concurrently. After building, normal local Google sign-in uses:

```bash
AUTH_URL=http://localhost:3000 WS_NO_BUFFER_UTIL=1 CLUB_DATA_SOURCE=bigquery npm run start -- --hostname 127.0.0.1 --port 3000
```

There is no auth bypass. Private snapshots/logs/review packets live in ignored
`.cache/club-preview/`. The older read-only `collect.ts` creates research snapshots only.
`CLUB_DATA_SOURCE=local` must be explicit and is rejected outside development or on Vercel.
No production request falls back to a local file or the old warehouse.
