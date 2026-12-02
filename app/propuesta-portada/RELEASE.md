# Home proposal release evidence — 2026-12-02

## Delivered source and publication

Commit `eef218c8508a39e02c3b3da2107b8d34b5f4bc51` introduced the standalone V2
proposal. Commit `9855582f89353632d13728d8c92ac42454f682dc` removed the version
badge and made the route available to all accounts admitted by the existing
Data Glovox sign-in policy, as explicitly requested by the owner.

Both commits are on `Magsit0/glovox` main. The GitHub main → Vercel
`glovox/data-glovox` integration published the final behavior in
[deployment DrguXWd2XeVTmDsPyZBjTS8E4rXH](https://vercel.com/glovox/data-glovox/DrguXWd2XeVTmDsPyZBjTS8E4rXH).
GitHub Production deployment `8229344393` reached success at
2026-12-02 14:45:20 UTC. The requested URL is
[`https://data.glovox.io/propuesta-portada`](https://data.glovox.io/propuesta-portada).

The delivery uses an isolated integration worktree because the owner's primary
checkout contains unrelated Club work. Its code, staged state and local branch
were preserved. No schema migration, data producer, dashboard grant or role change
is part of this release.

## Verified coverage

- Final behavior commit `9855582` passed the complete local preflight: deploy
  source check, ESLint, TypeScript and the production Next.js build. It also
  passed Vercel's production build. Earlier local attempts encountered an
  intermittent existing Google Fonts URL parsing failure; the final preflight
  passed without an application or dependency workaround.
- The scoped brand audit reported zero off-token color hits.
- Direct proxy and route-handler checks exercised authenticated users with empty,
  restricted, scoped and unrestricted permissions. All could read the proposal;
  anonymous requests could not. Unrelated dashboard/admin permission checks and
  the strict route-prefix boundary remained intact. These checks used simulated
  sessions and the actual source modules, without changing account permissions.
- All ten runtime files (seven UI assets and three generated fonts) were verified
  in the production function trace. Asset bodies matched the local sources;
  unknown paths and traversal attempts were rejected by the allowlist.
- Authenticated production browser checks verified the final title
  `Glovox Data · Dashboards` and no version badges. The UI flow was checked for
  29 destinations, search, Enter selection and the route preview dialog.
  Favorites persisted after reload and the temporary verification favorite was
  removed afterward.
- Desktop and 390px mobile checks showed no horizontal overflow. The first mobile
  dashboard row started at 233px. Browser warning/error inspection was empty for
  the proposal. The footer still opened the existing home.
- Credential-free production GET requests to the page, script, SVG and font
  redirected to sign-in. SVG requests were checked separately because image
  extensions bypass the proxy matcher; the handler's session guard protected them.
- Original V1 files matched the saved pre-review hashes. Neither local prototype
  was overwritten by production integration or the shared-access update.

## Evidence limits and future iteration

The browser used an existing authorized session. A second person's live account
was not impersonated; cross-account coverage comes from the source-level session
cases above and the existing sign-in policy. No business data or real dashboard
flow is part of this mockup. Actual iOS keyboard behavior, screen-reader user
testing and evidence-based taxonomy decisions remain outside this delivery.

The owner sent the proposal to Slack and chose to wait for feedback. That feedback
and any resulting UI changes belong to a future iteration, not unfinished release
work. No Slack monitoring, automated follow-up or notifications were configured.

Private review packets, raw logs, account lookup results and screenshots are not
published in this document or committed to the repository. Product behavior and
implementation contracts have one canonical home in [README.md](README.md).
