# Tower and scrubber upgrades

Status: Approved
Branch: `claude/kind-einstein-4sqqd2`

## Why

The tower shows only gaps, and the scrubber says nothing about where you're about to land. This makes
the tower tell more of the race, the scrubber useful before you let go, and the start louder. It also
stops the pop-up cards covering the track when the race feed already says the same thing.

## Scope

In:

- Two new tower views: tyre age, and places gained or lost.
- Row badges: fastest lap, penalty to serve, under investigation.
- Scrubber preview without spoilers, and finer scrubbing.
- ↑ / ↓ to move to the car ahead or behind.
- "5 laps to go" and "Final lap" cards.
- Pop-up cards hidden while the feed is open, with a switch to turn them off.
- A crowd swell at the race start.

Out (not this time):

- Live speed, gear and pedals; pinning cars at the sector lines (needs a `REPLAY_VERSION` bump).
- Engine sound, 3D and share features.
- A battle view ("Battle for P4"): the user doesn't want it.
- The new tower views and badges in qualifying. Qualifying does get the preview, finer
  scrubbing, ↑ / ↓ and the pop-up changes.

## How it works

### Tower views

The tower's control becomes `Interval | Leader | Tyres | Places`.

- Tyres: laps on the current tyre, "12 laps", "1 lap" or "New"; a dash when unknown.
- Places: against the grid, a green chevron up or a red one down and the number, a dash for none, as
  in the results tables. Screen readers hear "Up 3 places", also as there. A pit-lane start counts from the place OpenF1 lists at time 0.
- PIT, OUT and DSQ tags show as they do now in every view.

### Badges

Between the name and the timing column. The surname gives way to the code when both don't fit
(`TowerName` already does this). At most two show, in this order:

1. Penalty: "5s", "10s", "DT" (drive-through) or "SG" (stop-go), from race control's "PENALTY FOR
   CAR", until its "PENALTY SERVED" message or the chequered flag. Two waiting penalties add up.
2. Under investigation: "!" from "UNDER INVESTIGATION" until a penalty or "NO FURTHER" message for
   the same cars. "Will be investigated after the race" ends the wait, as nothing more is coming.
3. Fastest lap: a purple stopwatch on the holder of the quickest lap completed so far, from lap 2.

Each has a spoken label and a tooltip. Retired and disqualified cars show none.

### Scrubber preview

- Hovering with a mouse, or dragging with any pointer, shows a small panel above the bar at the
  pointer, kept inside the screen. Keyboard use doesn't: the value text already says it.
- Always: the lap ("Lap 23 of 58") and the race clock. Qualifying: the part and its time left.
- Only up to the furthest moment reached so far: also the leader, the pinned driver's place, and
  the nearest key moment's text within 6px. Beyond it nothing else shows, so the preview can't
  spoil the race. A jump ahead counts as reached. Leaving the page resets it.
- Finer scrubbing: moving the pointer more than 40px from the bar while dragging slows it, to 1/2,
  1/4, then 1/8 speed every further 40px. The panel says "Fine" while it does.

### ↑ / ↓

With a driver's panel open, ↑ moves to the car ahead and ↓ to the car behind in the tower. It stops
at either end. With no driver selected the keys scroll the page as usual, and they leave alone the
scrubber, radio groups and a focused scrolling area. Added to the shortcut list as "Car ahead /
behind".

### Lap cards

"5 laps to go" as the leader starts that lap and "Final lap" as they start the last, as feed events
with cards. Not in races under 10 laps, and "5 laps to go" is left out under a red flag. A race
stopped early never reaches them.

### Pop-up cards

- While the feed is open no card shows over the map, "Coming up" included, on any screen size.
  Closing the feed doesn't bring back what was missed.
- The feed's header gets a "Pop-up cards" switch beside "Auto-play radio": on by default, saved in
  the browser, shared by tabs. Off hides event cards at all times. "Coming up" still shows with the
  feed closed, since it answers a press of the moment buttons and is nowhere else.
- Radio still plays by itself when that switch is on. With cards off, its Stop button is in the
  feed, and M stops it.

### Crowd swell

- A stadium crowd fades in under the revs, peaks at lights out and dies away over about 8 s.
- Follows the start sounds' rules: sound on, 1× or 2×, playing, not scrubbing. A pause, seek or
  mute fades it out within 0.1 s. Started part-way, it joins at the right point.
- Races and sprints only; not the home page.
- The file is `roar.m4a` from osadavc/vegas-gp-2026-replay (used with the owner's permission, which
  the user confirmed), cut to about 14 s and under 150 KB. It is fetched on Play, only when sound is
  on and the start is still to come. If it can't load or decode, the start sounds as it does today.
- Credit in the README: Roman Kurochkin, Tbilisi stadium (archive.org `aporee_56023_64048`). Marked public
  domain there (Public Domain Mark 1.0).

## Motion

- Badges: opacity and scale 0.8 to 1 over 0.15 s ease-out. No exit.
- Scrubber panel: 0.1 s fade; it follows the pointer by `transform` with no easing.
- Reduced motion: no movement, only fades.

## Data and rendering

No new OpenF1 requests, no payload change, no `REPLAY_VERSION` bump and no data rebuild. All of it
is worked out in the browser from the timeline. No route's rendering or caching changes. The only
new download is the crowd file, a static asset.

## Stages

1. **Pop-up cards** (app): feed-open rule, switch, `lib/preferences`, `useEventCard`, `FeedPanel`.
2. **Race facts** (app): pure helpers in `src/lib/replay` with tests: badges, tyre age,
   places, lap cards. `TowerView` and `shareTower` carry what the tower shows.
3. **Tower** (app): the four views and badges.
4. **Keys** (app): ↑ / ↓ in the store and `useReplayShortcuts`, and the shortcut list.
5. **Scrubber** (app): furthest moment in the store, preview panel, finer scrubbing.
6. **Crowd** (app): the file, `lib/audio`, `useStartSounds`, README credit and features.

## Acceptance criteria

- **AC1** With the feed open no card shows over the map; with it closed they show as before.
- **AC2** "Pop-up cards" off hides event cards, survives a reload, and leaves "Coming up" working.
- **AC3** Tyres and Places show the right figure for every car, before and after a pit stop.
- **AC4** A penalty badge appears with its message and goes when served; an investigation badge goes
  when decided; the fastest-lap badge is on one car at most and moves with the record.
- **AC5** Beyond the furthest moment reached, the preview shows only the lap (or part) and time.
- **AC6** Dragging away from the bar slows scrubbing; letting go plays on from the shown moment.
- **AC7** ↑ / ↓ move the selection only with a driver selected; otherwise the page scrolls.
- **AC8** "5 laps to go" and "Final lap" show once each, at the leader's lap start.
- **AC9** The crowd peaks at lights out at 1× and 2×, follows mute, pause and seek, and a failed
  download changes nothing else.
- **AC10** All of it works at 375px with no sideways scroll, and by keyboard and screen reader.

## QA notes

Pit-lane starts, no grid, retirements, races ended under a red flag, sprints, two penalties at once, one investigation naming
several cars, long surnames with two badges at 375px, scrubbing to both ends, blocked storage,
reduced motion, every speed, qualifying unchanged except as listed.

## Screenshots

| Shot           | Route    | Viewport | Motion | Steps                                  |
| -------------- | -------- | -------- | ------ | -------------------------------------- |
| tyres-badges   | the same | both     | off    | Tyres view with a penalty and a record |
| places         | the same | desktop  | off    | Places view, mid-race                  |
| preview-seen   | the same | desktop  | off    | Hover behind the playhead              |
| preview-unseen | the same | desktop  | off    | Hover ahead of the furthest moment     |
| preview-drag   | the same | mobile   | off    | Drag the scrubber                      |
| feed-open      | the same | both     | off    | Open the feed as an event passes       |

## Open questions

None.

## Decisions

- 2026-12-25: Build the tower views, badges, scrubber preview, ↑ / ↓ and crowd swell.
- 2026-12-25: Include the lap cards and finer scrubbing too.
- 2026-12-25: Cards hide while the race feed is open, and can be turned off.
- 2026-12-25: Use the Vegas repo's crowd sound; its owner allows it.
- 2026-12-25: No battle view.
- 2026-12-25: The crowd recording's licence checked on archive.org: Public Domain Mark 1.0.
- 2026-12-25: An investigation badge goes after 25 minutes with no decision: 17 of the 218 in the
  committed races never got a message, and the slowest that did took 20 minutes.
- 2026-12-25: The crowd is an MP3 (136 KB, 13.5 s) rather than `roar.m4a`, as every browser can
  decode one.
- 2026-12-25 (from review): A penalty badge goes as the car leaves the stop it is served at, not with
  "PENALTY SERVED", which comes two to seven minutes later as a rule and never came in 2024. The
  message says which stop it was; without one it is the next, as for 48 of the 51 that have one.
- 2026-12-25 (from review): An update or correction replaces the investigation it is about, and a
  penalty worded differently ends one too, unless it is for track limits or speeding.
- 2026-12-25 (from review): Places shows no change until lights out.
