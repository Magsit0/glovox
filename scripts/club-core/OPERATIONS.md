# Core pipeline operations

Canonical producer source lives in `scripts/club-core`, versioned with the dashboard but
deployed independently to GCP. See the [release record](../../app/club/RELEASE.md) for
verified cloud state; a Git push alone does not deploy this function.

## Diagnostics and freshness

The producer logs JSON `status`, `stage`, and a static `reason`; successful runs
also log run ID and aggregate counts. Never add driver messages, connection strings,
member records or email values to logs. Reasons identify empty/duplicate tables,
count drops, missing flags, alias conflicts, unknown owners and hard-deleted members.
Infrastructure failures use `upstream_failure` plus the stage. Investigate the named
stage with aggregate checks and least-privilege metadata access.

Before release, verify the existing operator/notification route and monitoring in GCP.
Monitor these conditions:

- Function `club-core-daily` ERROR logs with `status=failed` or `retention_failed`.
- Last `_runs.published_at` older than 36 hours, checked periodically with `verify.sql`
  or a read-only scheduled monitor. HTTP Scheduler acknowledgement is insufficient.
- Dimension bytes scanned approaching the reader's 1 GB per-query cap.

A retention failure returns published/200 because all new dimension tables are already
visible. Investigate and retry only cleanup after confirming the latest manifest;
do not repeatedly invoke the whole producer to repair cleanup. An extraction/load/
publication failure returns 500 and preserves the previous manifest; Scheduler retries.
Do not relax validation checks to suppress an alert.

## Snapshot retention

After successful publication, a transaction updates the same `_lock` row, selects the
latest 14 published runs plus all runs extracted within 36 hours, and removes older
version rows and manifests. Unpublished orphan loads older than 36 hours are removed.
The grace protects bounded in-flight loads/readers; conflicts with another publication
abort cleanup safely. The latest run is always retained. No source/Neon records are
changed. Longer historical audit needs require a separate authorized design.

Before enabling retention, dry-run/review the generated SQL, inspect aggregate ages
and sizes, and check the latest manifest and all three row counts. After its first
separately authorized execution, verify latest IDs/counts remain unchanged, historical
aliases still exist in the latest referral-code snapshot, and orphan storage shrinks.
Unit tests assert the transaction/predicate structure. The corrected script was also
validated in a BigQuery dry run; rehearsal evidence uses temporary synthetic tables only.
No persistent Club table was cleaned during the review.

## Hard deletion recovery

`hard_deleted_member` or an alias with a missing owner deliberately stops publication.
A member's absence alone does not authorize restoring personal data or deleting history.

1. Confirm the missing-ID count and deletion intent with the data owner using protected
   source access. Never place names, email or member IDs in public logs or review packets.
2. If the deletion was accidental, the source owner decides whether to restore the source
   record. Re-run the read-only validation after restoration; do not invent an app identity.
3. For an intentional deletion, prepare a reviewed migration for the affected IDs. Decide
   explicitly whether aliases must remain attributable to a non-identifying tombstone or
   become unresolved. A legal erasure may require removing identifying data from every
   retained snapshot and archive, not just the current view; obtain the owner's direction.
4. Prepare the exact replacement member/alias contract, tests, and affected aggregate counts.
   A tombstone must have no identifying name/Instagram and cannot count as current membership.
   An unresolved alias must not be reassigned to another member. Preserve sales totals and
   expose lost attribution transparently. Check downstream app schema and policy first.
5. Only after approval, pause the exact Scheduler job for the maintenance window, coordinate
   the source/published-history migration atomically using the publication lock, and verify
   all three tables against one manifest. Maintain an access-restricted recovery copy only
   when the deletion policy permits it. Do not remove prior manifests to bypass the guard.
6. Validate a fresh extraction, publish once, verify aliases/counts and permitted views, then
   re-enable the existing schedule. Record aggregate evidence and the decision in operations
   history. No general-purpose deletion bypass is included in the normal producer.

## Rollout compatibility notes

The first UTC-normalized publication changes source hashes for timestamps previously
serialized without offsets; `changed_at` will advance for those rows even when the source
values have not changed. This is a serialization transition, not a mass membership edit.
`events.country` now preserves source null instead of defaulting to CL. Record these
changes with any downstream consumers before an authorized rollout; the dashboard uses
the separate central country authority and handles both old and new timestamp payloads.

A read-only aggregate compatibility check on 2026-12-01 verified the current published
baseline: 10,335 members, 10,473 aliases and 108 events. Every payload ID matched its row
ID with an explicit JSON string-type check, every row had a nonempty hash and timestamp, and every alias had a string code/owner
and a supported kind. No rows were changed. Repeat these checks on the latest pinned run
before each producer rollout using `verify-baseline.sql`; this
observation is time-bound. The query returns only aggregate counts and performs no writes.

Alias `kind` describes origin (`current` source code or numeric `legacy` alias), not current
activation. Retained previous codes may still carry `kind=current`; activation/expiry remain
unknown. Do not use this field to decide whether a code may be redeemed.

Explicit account policy lists remain reference inputs for local research/warehouse tools
and must be kept aligned with the source eligibility view. Production consumers trust the
derived eligibility flags, not those ID lists directly. No policy migration is included.

Read-only Cloud Monitoring inspection on 2026-12-01 found no Club/freshness alert coverage.
Notification routing requires an explicitly chosen recipient. The release record tracks
this acceptance item. Until configured, use the aggregate checks and dashboard freshness
warning; these do not deliver operational notifications. A future alert setup must cover
failed runs, retention failures and 36-hour publication absence, and verify receipt.

## Diagnostic reason reference and baseline recovery

| Reason | Meaning | First action |
|---|---|---|
| `invalid_previous_manifest` | Latest manifest counts are malformed, missing, non-integer or non-positive | Compare protected manifest metadata with publication evidence; do not use an empty baseline |
| `incomplete_previous_<table>` | Latest version row count or unique IDs disagree with its manifest | Check concurrent maintenance and aggregate counts for the pinned run |
| `corrupt_previous_<table>` | A payload is invalid JSON/non-object, its ID differs from the stored row ID, its hash/timestamp is missing, or an alias lacks a valid code/owner/kind | Inspect only affected protected rows and their recorded backup/hash; never log payloads |
| `invalid_referral_code` / `empty_referral_code` | Source code is not a string or normalizes to empty | Source owner repairs the account/code contract; do not invent a replacement alias |
| `concurrent_publication` | Another run advanced the manifest before this run committed | Let the ordinary bounded retry reread the new manifest; uncommitted rows remain invisible |
| `publication_count_mismatch_<table>` | Loaded candidate rows failed the atomic count/uniqueness assertion | Preserve the existing manifest, inspect the load job/counts, then retry with a new run |
| `upstream_failure` | Other provider failure in the reported stage; message intentionally suppressed | Inspect authorized provider job/connection diagnostics without copying secrets to logs |

A damaged baseline stops both new extraction and the consumer's validation. The dashboard
may retain its previous in-process source with a warning; a cold process is unavailable.
This condition needs operator recovery, not repeated retries or a validation bypass:

1. Pause the exact Scheduler job only during an owner-approved maintenance window. Record
   the damaged run ID, all three manifest counts and aggregate discrepancies privately.
2. Prefer restoring that exact version from a verified, access-restricted recovery source.
   Validate row IDs, payload IDs, source hashes, alias ownership, counts and all three tables
   together before planning any write. Follow any applicable deletion/erasure decision.
3. If exact restoration is impossible, identify the last independently verified baseline and
   reconcile every later member and alias against protected source/audit evidence. An older
   snapshot alone is not proof that retired aliases or deleted accounts can be discarded.
   Stop for the data owner's decision if that history cannot be reconstructed.
4. Prepare a separate reviewed repair transaction under `_lock`, or a complete new publication
   using the verified baseline plus a fresh read-only extraction and the normal safety checks.
   A new publication must assert that the current manifest is still the identified damaged
   run and must publish all three dimensions atomically. Do not alter counts to fit damaged
   rows, delete manifests to bypass checks, or call the normal extractor with empty history.
5. After the authorized repair, verify producer baseline loading, consumer counts/attribution,
   and a fresh successful daily publication. Resume the existing schedule, confirm the alert
   clears, and record aggregate recovery evidence. The normal deployment does not perform baseline repair writes.
