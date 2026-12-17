# Cron skips failing races; padded replay keys 404

Status: Approved

Audit items RB-01 and SV-09. Runs alongside the other audit PRs.

## Decisions

- A 5xx or a thrown request ends the run only after 3 failures in a row (an outage). Any
  success, cached answer, 404 or 409 resets the streak.
- A request that throws (out of time, network down) still ends the run at once: the deadline
  or the network is gone, so more requests would fail too.
- Summary `failed` becomes `number[]` (every race that failed, omitted when none); `stopped`
  is `'failure'` only when the run ended on failures.
- Route accepts `/^[1-9]\d{0,6}$/`; anything else is 404 before any lookup. The `"0"`
  fallback key from `generateStaticParams` stays a 404.

## Acceptance criteria

1. A race that returns 5xx is skipped and the next older race is still requested.
2. Three failures in a row stop the run with `stopped: 'failure'` and all three in `failed`.
3. A non-failure between failures resets the count.
4. `/api/replays/0009165`, `0`, `-1`, `1.5`, `12345678` and `abc` answer 404 without calling `getReplayTimeline`; `9165` works.

## Screenshots

None: no visible change.
