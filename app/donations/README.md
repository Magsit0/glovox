# Donation dashboard

Route: `/donations`. The page reads BigQuery using `BIGQUERY_SERVICE_ACCOUNT` and the existing dashboard permission. It makes no Mercado Pago, FF or Club request and performs no ingestion or database write. The standalone historical loader uses its separate writer credential; see the [ingestion runbook](../../scripts/donations/README.md).

## Sources and ownership

All assets are in `root-emissary-313321.comunidadGlovox` (US):

- `donations_by_event`: event rows and headline totals.
- `donation_payments`: recovered date coverage, refunds, chargebacks and historical Bosko estimate.
- `donation_unmapped_payments`: paginated review detail, including unresolved and conflicting evidence.
- `donation_ingestion_runs`: last source collection timestamp, not the time someone opened the page.

The query module is `lib/queries/donations.ts`; financial aggregation and pagination helpers are in `lib/donations/report.ts`. The server-rendered table is `app/donations/report.tsx`. The existing Bosko CSV remains client-side and receives only its required fields. No contact, card or payer identity fields are selected.

The shared collector currently supplies Chile/CLP data. All queries explicitly select live CLP payments. Accounts scoped to Peru see an unavailable-source message before any donation query runs; Chile and unscoped users retain access under their existing dashboard grant. Adding another country/collector requires an explicit source mapping, including a country policy for payments without events. No new public endpoint or IAM grant is introduced.

## Metric contract

- **Quantity** counts distinct provider payments already deduplicated by `(collector_id, payment_id)` during ingestion. It does not count tickets, registrations, people or carried-over invitation credit.
- **Amount** is approved gross CLP, before provider commissions. Only `live_mode=true` and `status=approved` contribute. Yoga and courtesies each show quantity and amount per event; the footer and KPIs use the same event rows.
- **Without event** remains inside the headline total and has a visible event-table bucket. Conflicting evidence is separately labeled. An unresolved type also remains in the overall total, with a note explaining why it is not assigned to either subtype.
- **Review detail** includes every status, 50 payments per page, newest first, with a deterministic collector/payment tie-breaker. The reason, provider ID, source reference, source app and status remain visible. Rejected/cancelled/refunded rows are never counted as approved. `page` is validated and clamped, then passed through named LIMIT/OFFSET parameters. Pagination does not prefetch BigQuery queries.
- **Refunds** show the provider's recorded refunded amount separately (including partial refunds) and the count of fully refunded payments. Fully refunded payments are already excluded from approved gross: do not subtract all refunds again. Chargebacks are also separate.
- **Coverage** uses the earliest/latest recovered payment creation date. The source collection time is shown in `America/Santiago`, without a manual-update badge (removed at the owner’s request). Earlier missing history is not presented as zero activity.
- **Failure** displays unavailable data and a retry link; there is no hardcoded Yoga value or silent zero fallback. Empty data has its own state.

This delivery deliberately has no event/date/status filters: it shows the full recovered CLP history and the complete event reconciliation. Pagination changes only the unresolved detail, never the headline totals. Future filters must follow the repository's searchable multiselect/clear convention.

## Jardín Bosko

The existing section is retained in a collapsible panel, now sourced from BigQuery. Its historical policy is unchanged: approved legacy `DONATION` courtesies of at least CLP 2,000, oldest first, until gross reaches `3,598,186 / (1 - 0.0319)`. The fixed 3.19% fee, per-payment rounding and estimated net allocation are explicitly labeled, including the CSV. This is not the provider's actual fee or proof of a transfer to the project. It is a subset of the headline donations and must not be added again.

## Manual refresh and deferred automation

Use the collection and apply commands in the [ingestion runbook](../../scripts/donations/README.md). A successful verified apply updates the existing reporting views; reload `/donations` to read the new data. The page is dynamically rendered without a persistent application data cache. No cron, scheduler, webhook, polling or incremental ingestion is enabled by this change.

Before scheduling production ingestion, move/own the standalone pipeline in the ingestion repository, define updated-time discovery and reconciliation, and add monitoring for failed runs, stale data and growing unresolved totals. The generated governance catalog is intentionally not hand-edited.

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

Application deployment does not collect or apply donation data. The recorded historical load and manual-refresh policy remain unchanged.


### Local clarity and brand comparison: 2026-12-01

The pending local UI revision labels the two mutually exclusive categories **Donaciones de Yoga** and **Donaciones de cortesías**, and labels their sum **Total recaudado**. Yoga includes the legacy Yoga/Pilates/HIIT registration flow; courtesies include FF invitations and Club Amigos. Each event now has four columns: event, Yoga, courtesies, total. Each monetary figure has its payment count immediately below it. Total has a distinct background and an explicit sum label; unresolved type conflicts retain their existing explanation. On narrow screens event rows and unresolved payment rows become readable cards rather than requiring horizontal table scrolling. `Actualización manual` was removed; the actual source-collection timestamp remains visible.

The independent aesthetic alternative is plain HTML/CSS with the Glovox brandbook tokens, GT Cinetype, 20px cards, an orange action surface with ink text, and a neutral total column. A self-contained `brandbook-standalone.html` embeds the CSS and licensed fonts for opening as a single local file. It does not replace global application styling. The scoped starting audit found 74 off-token color uses across the two existing donation TSX files; this task is not a full brand retrofit.

Private local comparison: `.cache/donation-backfill/design-20261201/preview/current.html` and `brandbook.html`, served only at `http://127.0.0.1:3219/`. Both use the same deliberately synthetic financial figures and event names. `theme.css` is the unmodified skill asset; `tokens.css` changes only its `@theme static` wrapper to `:root` for standalone browser CSS. The adjacent licensed fonts stay inside the Glovox workspace. Neither the prototypes nor local test artifacts are production routes or deployment inputs.

Visual changes remain local and uncommitted pending owner comparison. No production UI deployment, scheduling or automatic refresh is part of this revision. See the [review record](./review-2026-12-01.md) for the independent Claude findings, adjudication and exact validation limits.
