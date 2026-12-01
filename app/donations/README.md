# Donation dashboard

Route: `/donations`. The page reads BigQuery using `BIGQUERY_SERVICE_ACCOUNT` and the existing dashboard permission. It makes no Mercado Pago, FF or Club request and performs no ingestion or database write. The standalone historical loader uses its separate writer credential; see the [ingestion runbook](../../scripts/donations/README.md).

## Sources and ownership

All assets are in `root-emissary-313321.comunidadGlovox` (US):

- `donations_by_event`: event rows and headline totals.
- `donation_payments`: recovered date coverage, refunds, chargebacks and historical Bosko estimate.
- `donation_unmapped_payments`: retained audit detail, including unresolved and conflicting evidence; individual rows are not rendered in the dashboard.
- `donation_ingestion_runs`: last source collection timestamp, not the time someone opened the page.

The query module is `lib/queries/donations.ts`; financial aggregation and pagination helpers are in `lib/donations/report.ts`. The server-rendered table is `app/donations/report.tsx`. The existing Bosko CSV remains client-side and receives only its required fields. No contact, card or payer identity fields are selected.

The shared collector currently supplies Chile/CLP data. All queries explicitly select live CLP payments. Accounts scoped to Peru see an unavailable-source message before any donation query runs; Chile and unscoped users retain access under their existing dashboard grant. Adding another country/collector requires an explicit source mapping, including a country policy for payments without events. No new public endpoint or IAM grant is introduced.

## Metric contract

- **Quantity** counts distinct provider payments already deduplicated by `(collector_id, payment_id)` during ingestion. It does not count tickets, registrations, people or carried-over invitation credit.
- **Amount** is approved gross CLP, before provider commissions. Only `live_mode=true` and `status=approved` contribute. Yoga and courtesies each show quantity and amount per associated event. The footer and KPIs also include the legacy bucket.
- **Legacy** is the display name for payments without a confirmed event, including unresolved/conflicting attribution. A single amount card replaces individual payment detail. The card has no count or table and is already included in the headline total and the **Total, incluidos legacy** footer. An unresolved type also remains in the overall total, with a note explaining why it is not assigned to either subtype.
- **Review detail** remains in BigQuery with every status, payment identity, reference, source and reason. Existing query helpers retain validated 50-row pagination for audit checks, but the dashboard does not render that detail or navigation. The 64 historical candidates remain pending in the review registry. Rejected/cancelled/refunded rows are never counted as approved.
- **Refunds** remain recorded by the provider, including partial refunds. Fully refunded payments are excluded from approved gross: do not subtract all refunds again. The recorded-refunds summary line is hidden at the owner's request. Chargebacks are separately displayed when present.
- **Coverage** and source-collection timestamps remain available internally, but the date range and collection-time lines are hidden at the owner's request. The conditional stale-data warning remains. Earlier missing history is not presented as zero activity.
- **Failure** displays unavailable data and a retry link; there is no hardcoded Yoga value or silent zero fallback. Empty data has its own state.

This delivery deliberately has no event/date/status filters: it shows the full recovered CLP totals, associated events and the legacy amount. Future filters must follow the repository's searchable multiselect/clear convention.

## Jardín Bosko

The existing section is retained in a collapsible panel, now sourced from BigQuery. Its historical policy is unchanged: approved legacy `DONATION` courtesies of at least CLP 2,000, oldest first, until gross reaches `3,598,186 / (1 - 0.0319)`. The fixed 3.19% fee, per-payment rounding and estimated net allocation are explicitly labeled, including the CSV. This is not the provider's actual fee or proof of a transfer to the project. It is a subset of the headline donations and must not be added again.

## Daily refresh and last-good data

The separately deployed [daily producer](../../scripts/donations/cloud/README.md) collects at **06:45 America/Santiago**, following the Club producer's authenticated Cloud Scheduler pattern. A successful verified transaction updates the existing reporting views; reload `/donations` to read the new data. The page is dynamically rendered without a persistent application data cache and never invokes ingestion.

Failed or conflicting publications retain the last good data. For a nonempty result, the page warns when collection is missing or more than 36 hours old. The empty-state branch currently returns before that warning; this limitation and the other proposed improvements are recorded in the [legacy release review](./review-2026-12-01.md#gate-3-deployed-legacy-summary-review). Historical candidates awaiting a decision retain their dedicated reason in BigQuery; their amounts remain in the legacy card and headline total. No manual-update badge, notification recipient or automatic approval of candidates is added. The generated governance catalog is intentionally not hand-edited.

## Verification

```sh
node --import tsx --test lib/donations/report.test.ts
node --test scripts/donations/core.test.mjs
npx dotenv -e .env.local -- node --import tsx scripts/donations/verify-dashboard.ts
npx eslint app/donations lib/donations lib/queries/donations.ts components/DonationProjectCard.tsx scripts/donations/verify-dashboard.ts lib/dashboards-catalog.ts
npm run build
```

The read-only integration check reconciles the dashboard against raw payment aggregates, checks unresolved pagination (including the final page) and verifies the Bosko gross sum. It prints aggregate results only, never credentials or donor data.

Historical baseline (2026-12-01 collection): 21 mapped events; Yoga 1,001 / CLP 3,234,000; courtesies 6,501 / CLP 13,891,766; approved total 7,502 / CLP 17,125,766. Of that total, 3,105 / CLP 6,638,933 are unresolved. The detail retains 3,494 unresolved records across all statuses.

### Verified dashboard implementation: 2026-12-01

- All 3 reporting regression tests and 12 ingestion regression tests passed. Changed-file ESLint and whitespace checks passed.
- The application's actual BigQuery reader reconciled every headline bucket against the payment table. The 70-page unresolved detail has 50 rows on the first page and 44 on the last; adjacent pages have no duplicated payment keys.
- Local authenticated HTTP checks verified anonymous login redirects, denial without a dashboard grant, no Chile data for Peru-scoped sessions, and successful rendering for Chile with an oversized page clamped to the last page. These used a temporary local secret and synthetic session, without changing production authentication or writing user records.
- Browser verification covered real BigQuery results, the event table and unresolved row, page 1 → 2 → 3 navigation, preservation of scroll position, and the Bosko estimate panel. At a mobile viewport, the document had no horizontal overflow; wide tables scroll within their own regions. No browser errors were observed.
- `next build` compiled successfully, then its global TypeScript phase failed on the pre-existing untracked nested project `glovox-tasks/app/admin/areas/[areaId]/tags/page.tsx` (`@/lib/prisma` missing). A separate TypeScript check of this application's app/components/lib/db/scripts/proxy/config passed, excluding the unrelated nested repositories. Those repositories and the main TypeScript configuration were left unchanged.

The temporary test server and session fixture were stopped afterward. Production release verification is separate from these local checks.

### Build isolation and release: 2026-12-01

The build blocker is resolved in the normal project configuration. `tsconfig.json` excludes the independent nested `glovox-tasks` and `data-governance-ads` repositories, local `.cache` artifacts and `.vercel` output, while preserving the existing `docs` exclusion. ESLint and `.vercelignore` have matching boundaries. TypeScript validation remains enabled; neither nested repository was edited or deleted. Private collection files and local test sessions are not deployment inputs.

The release is based on current upstream `main` (`c91dca6`), with only the donation feature and build isolation changes added. Full `npm run build`, `npm run lint`, `npm run check:deploy`, all 15 donation regression tests and the live BigQuery reconciliation passed after integration.

Production uses the existing GitHub → Vercel integration for `Magsit0/glovox`, branch `main`, Vercel project `glovox/data-glovox`, domain `data.glovox.io`. Verify the exact release SHA in GitHub's Vercel commit status and Production deployment record, then check `/donations` in an authenticated browser. The currently connected Vercel account is scoped to another team, so its CLI cannot operate this production project; no project is recreated or relinked under that account.

Application deployment does not collect or apply donation data. At this release boundary, the recorded historical load and manual-refresh policy were unchanged. The subsequently approved daily producer is documented below and in the [cloud runbook](../../scripts/donations/cloud/README.md).


### Local clarity and brand comparison: 2026-12-01

The reviewed UI revision labels the two mutually exclusive categories **Donaciones de Yoga** and **Donaciones de cortesías**, and labels their sum **Total recaudado**. Yoga includes the legacy Yoga/Pilates/HIIT registration flow; courtesies include FF invitations and Club Amigos. Each event now has four columns: event, Yoga, courtesies, total. Each monetary figure has its payment count immediately below it. Total has a distinct background and an explicit sum label; unresolved type conflicts retain their existing explanation. On narrow screens event rows and unresolved payment rows become readable cards rather than requiring horizontal table scrolling. `Actualización manual` was removed; the actual source-collection timestamp remains visible.

The independent aesthetic alternative is plain HTML/CSS with the Glovox brandbook tokens, GT Cinetype, 20px cards, an orange action surface with ink text, and a neutral total column. A self-contained `brandbook-standalone.html` embeds the CSS and licensed fonts for opening as a single local file. It does not replace global application styling. The scoped starting audit found 74 off-token color uses across the two existing donation TSX files; this task is not a full brand retrofit.

Private local comparison: `.cache/donation-backfill/design-20261201/preview/current.html` and `brandbook.html`, served only at `http://127.0.0.1:3219/`. Both use the same deliberately synthetic financial figures and event names. `theme.css` is the unmodified skill asset; `tokens.css` changes only its `@theme static` wrapper to `:root` for standalone browser CSS. The adjacent licensed fonts stay inside the Glovox workspace. Neither the prototypes nor local test artifacts are production routes or deployment inputs.

The owner selected the brandbook variant and authorized production deployment after this comparison. The release implementation is described below. Scheduling and automatic refresh were deferred at this comparison stage and were subsequently approved and activated. See the [review record](./review-2026-12-01.md) for the independent Claude findings, adjudication and exact validation limits.


### Brandbook production implementation: 2026-12-01

The approved comparison is now implemented in the real server-rendered route, including the collapsed Bosko estimate. The typography is GT Cinetype (regular/bold; mono for source identifiers), with 22px KPI figures, 16px section headings, white 20px cards on the light page ground, neutral total columns and an orange shortcut with ink text. The desktop column matches the comparison's 1100px outer shell, including its 24px gutters. Payment states use readable ink chips and colored dots. Mobile cards, 44px navigation controls, table height caps and inset keyboard focus remain intact.

`brand/theme.css` is the unchanged canonical brandbook asset. `brand/tokens.module.css` adapts only its token block to a CSS-module class; values are identical. `donations.module.css` applies component styles inside the donation scope. No global theme, root font, country gate, permission check, financial query or ingestion behavior changes. The owner's explicit brandbook choice supersedes the older dashboard palette for this route only.

This GitHub repository is public, so licensed font binaries are **not tracked**. `npm run prepare:donation-fonts` fetches three already-published webfont assets from Glovox's Club, checks pinned SHA-256 hashes and caches valid files under the ignored `app/donations/brand/fonts/`. `predev` and `prebuild` run it automatically. `next/font/local` then self-hosts the fonts on the deployed app: browsers do not depend on Club at runtime. A fresh build needs those Club URLs to remain available and fails explicitly on a fetch or integrity error. If the Club asset paths change, update the allowlisted URLs only after comparing the licensed source bytes; never commit the binaries or silently substitute unverified fonts. No new package dependency or credential is needed.

Validation before release: production `npm run build` with the default Turbopack compiler, full lint of the release snapshot, deployment preflight and all 16 donation regression scenarios passed. A clean snapshot without copied font binaries successfully fetched and verified all three faces. The isolated build contains upstream `6061a44`, donation reconciliation/clarity commit `048b989`, and this scoped styling change; unrelated in-progress Club edits are excluded. The snapshot is private under `.cache/donation-backfill/release-20261201`, and the normal development server remains untouched.

Browser verification used the actual built application and BigQuery at desktop 1440×1000, mobile 390×844 and short desktop 1024×600. Computed styles confirmed Cinetype, the page token, 20px cards and 22px figures. No viewport overflow occurred; mobile amounts remain 14px. Both desktop tables fit their containers, short-screen scroll regions stay at or below 70dvh, mobile page 1→2 lands at the pending heading, and the Bosko panel opens. The browser reported no application console errors. Anonymous users, missing grants and Peru retain their existing access behavior. The total remains 7,502 approved payments / CLP 17,125,766, including 3,102 approved unresolved payments / CLP 6,629,933; review detail contains 3,443 all-status records across 69 pages. No new collection or schedule is activated by this release.

### Reviewed recovery and daily producer: 2026-12-01

The owner subsequently approved applying 377 payment-level historical candidates
and activating the independent daily producer. The [recovery execution record](../../scripts/donations/README.md#approved-recovery-applied-2026-12-01)
documents CLP 774,000 associated without changing any financial field. The other
64 approved candidates / CLP 149,000 remain explicitly pending in BigQuery and in
the unresolved notice. Accepted decisions are retained across collections; pending
ones cannot be automatically promoted. Rejected candidate attempts are unchanged.

After the incremental discovery of four new GLO203 donations, the verified view
shows 27 events and 7,506 approved payments / CLP 17,133,766. The unresolved bucket
contains 2,725 approved payments / CLP 5,855,933, including the 64 candidates.
All-status detail contains 3,066 records across 62 pages. The daily producer's
first authenticated Scheduler run succeeded, preserving these figures and every
review decision. Its schedule is 06:45 America/Santiago; the [cloud runbook](../../scripts/donations/cloud/README.md)
records the actual execution and the limits of historical reconciliation.

Validation: 22 donation regression scenarios passed (18 ingestion/recovery and
four reporting/freshness cases). The isolated production build succeeded without
including concurrent Club edits. The application's actual reader reconciled all
financial buckets, 27 events, pending candidates, page boundaries and the unchanged
Bosko allocation. Synthetic local sessions confirmed anonymous/grant/country
gates and the oversized-page clamp. The built UI visibly rendered the 64-payment
notice, the corrected unresolved balance and 62-page detail in the brandbook
layout. No production users or authentication settings were changed.

The source timestamp remains visible without an `Actualización manual` label.
A new warning appears after 36 hours without a successful collection. The source
pipeline and UI are deployed separately; loading the page never runs the producer.

### Approved legacy summary release: 2026-12-01

The owner approved production deployment after reviewing the local version. This
release replaces the unresolved-payment detail with a single **Pagos legacy**
amount card, included in the existing headline totals. There are no payment rows,
counts, review notice or pagination in this card. The event list contains only
associated events and its footer reads **Total, incluidos legacy** on desktop and
mobile. The legacy shortcut and recovered-history/source-collection timestamp
lines are removed. The conditional 36-hour stale-data warning remains.
The owner also requested removing the small recorded-refunds summary line from
this version. Refund records and their exclusion from approved totals are
unchanged.

This is presentation only: provider amounts, event attribution, the 64 pending
review decisions, BigQuery audit detail and the active daily producer are
unchanged. "Legacy" is the display name of the existing unresolved bucket, not a
new provider classification or an automatic event association. The release uses
the existing GitHub `main` to Vercel `glovox/data-glovox` Production integration.
Only this report and its documentation are part of the release.

Local validation passed: isolated production build, changed-file ESLint and
desktop/mobile browser review with real BigQuery data. The event table has 27
associated rows; the legacy region contains only its label, inclusion note and
CLP 5,855,933 amount, with no table. The removed copy is absent, the headline total
remains CLP 17,133,766, and a 390px viewport has no horizontal overflow. No browser
errors were observed. The loopback preview ran at `http://127.0.0.1:3217/donations`
with a private synthetic-session entry at `http://127.0.0.1:3218/session`.
Its managed exec session was `37964`; retained log:
`.cache/donation-backfill/deep-review-20261201/legacy-preview-server.log`.

Production commit `f942ec4393a3df2e37293c3bc8fa88edced9c41c` reached a successful
GitHub Production deployment (`8209031918`) at `2026-12-01T21:25:47Z` through
[the existing Vercel integration](https://vercel.com/glovox/data-glovox/2AHZRZzwG2NM3U7p6bnNeGomYFai).
Authenticated browser verification of `https://data.glovox.io/donations` confirmed
27 associated events, legacy CLP 5,855,933, total CLP 17,133,766, the inclusive
footer, absence of the removed copy/detail, and zero console errors. These are
point-in-time values, not fixed expectations for future daily collections.

The owner's subsequent independent review found no blocking defects in its
synthetic source/geometry evidence. Confirmed improvements and coverage limits
are adjudicated in [gate 3](./review-2026-12-01.md#gate-3-deployed-legacy-summary-review).
They remain proposed, not implemented or required by the review-only scope.
The closeout changes documentation only. The local Next/session fixture and
static comparison server were stopped; ports 3217, 3218 and 3219 were confirmed
closed. Private review artifacts, comparison files and logs were retained.
