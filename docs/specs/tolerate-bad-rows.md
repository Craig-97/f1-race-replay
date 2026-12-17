# Tolerate a few bad OpenF1 rows

Status: Approved
Branch: `fix/tolerate-bad-rows`

## Why

Audit item RB-04. Only `weather` skips rows that don't match its schema. One odd row among the
~450,000 location samples of a race, or one new gap format in `intervals`, fails the whole
response and so the whole replay. A handful of bad samples should be dropped with a warning; a
format change (many bad rows) should still fail loudly.

## Scope

In:

- Skip bad rows for `location`, `intervals`, `position`, `race_control` and `pit`, as weather does
  (`parseGoodRows` in `src/lib/openf1/client.ts`), with a warning naming how many were skipped.
- Fail with an `OpenF1Error` when more than 1% of a response's rows are bad.
- Weather keeps its current rule: any number of bad rows skipped, all bad gives no readings.

Out (not this time):

- `sessions`, `meetings`, `session_result`, `drivers`, `laps`, `stints` and the championship
  feeds stay strict: one bad row fails the response.
- Anything outside `src/lib/openf1` (other audit PRs own `src/lib/data`, `replay`, `track`, `cron`).

## How it works

Nothing the visitor sees changes, except that a replay with a few malformed samples now builds.

`schemas.ts` replaces the `SKIP_BAD_ROWS` set with `MAX_BAD_ROW_SHARE`, the share of a response's
rows that may be skipped per endpoint (`weather: 1`, the five feeds above `0.01`). The client's
existing row-by-row parse uses it:

- Allowed bad rows = 1% of the rows, rounded down, but at least one, so a short `pit` or
  `race_control` response can lose one odd row.
- Never every row, unless the share is 1 (weather): a response whose rows are all bad is a format
  change, not a stray row. So a one-row response with a bad row fails.
- Within the allowance: the good rows are returned and one `console.warn` says
  `Skipped n of N OpenF1 <endpoint> rows from <url> (first three issues)`.
- Over it: `OpenF1Error` `Unexpected OpenF1 <endpoint> data: n of N rows bad (first three issues)`,
  which the callers already treat like any other OpenF1 failure.
- A body that isn't an array still fails as before.

## Motion

None.

## Data and rendering

No endpoint, cache or route changes. The same requests, parsed more leniently.

## Stages

1. **Tolerant feeds** (server): `src/lib/openf1/schemas.ts`, `client.ts`, `client.test.ts`.

## Acceptance criteria

- **AC1** For each of `location`, `intervals`, `position`, `race_control` and `pit`, a response
  with bad rows within 1% (at least one allowed) resolves to its good rows and warns once with the
  skipped count.
- **AC2** For each of those five, a response with more bad rows than allowed rejects with an
  `OpenF1Error` whose message names the endpoint and the bad-row count.
- **AC3** A response whose every row is bad rejects for those five feeds, even when it is short.
- **AC4** Weather behaves as before: bad readings skipped, all bad resolves to `[]`.
- **AC5** Strict endpoints (e.g. `laps`, `drivers`, `session_result`) still reject on one bad row
  with the existing message.
- **AC6** A clean response logs no warning.

## QA notes

Boundaries: exactly 1% bad (passes), one more (fails); 100 rows with 1 bad and 2 bad; 1 and 2 row
responses. Non-array body. The warning is a single line, not one per row.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: Threshold is 1% of the response, at least one row, never all rows (except weather).
  Requests are per session or per driver window, so the share is per response, not per race.
- 2026-12-17: Weather keeps its unlimited allowance: it's optional, and RB-02 already builds
  without it.
- 2026-12-17: Too many bad rows throws `OpenF1Error`, the same error the strict parse throws, so
  callers need no change.
- 2026-12-17: `laps` and `stints` stay strict, as the audit lists only the five feeds.
