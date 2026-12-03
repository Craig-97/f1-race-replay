# Start lights and sounds

Status: Built
Branch: `feature/start-lights`

## Why

The start is the most dramatic moment of a race, and right now the replay counts down to it with
a line of text ("Lights out in 0:08"). Five red lights over the track map, plus engine and beep
sounds made in the browser, turn the first ten seconds of every replay into an actual race start.
The lights follow replay time, so they stay correct at every speed, when paused and when
scrubbing. The Motion work on the lights is meant to be the best-looking part of the app.

## Scope

In:

- A start-light gantry (five light columns) over the top of the track map during the lead-in,
  driven by the replay clock: lights come on one a second, hold, and all go out at
  `timeline.lightsOut`. Then the gantry slides away.
- Motion: the gantry slides in, each light springs on with a slight overshoot while its glow fades
  in, all five go out together, and the gantry slides off. Animation durations shrink at high
  speeds so the sequence still fits in its replay time.
- Reduced motion: lights switch on and off with no spring, glow fade or slide.
- Sounds made with the Web Audio API (no audio files): a beep for each light, an engine rev
  that builds toward lights out, and a launch sound at lights out. They play only at 1× and 2×,
  only during playback, and only after the visitor has pressed Play or Unmute.
- A mute button, on by default (sound on), usable by keyboard. Its setting is saved in
  `localStorage` and shared by every replay.
- 375px layout.
- The replay opens (and resets) at 1× instead of 10×, so the first Play gives the start with
  sound.
- An `M` shortcut to mute and unmute, listed in "Keyboard shortcuts".

Also in this branch (not start-light work, found while building it):

- **Pit window fix.** OpenF1's pit `date` is when the car leaves the pit lane, not when it
  enters (checked against lap timing: across 68 stops at 2025 Abu Dhabi and 2026 Qatar, `date` ≈
  out-lap start + lane time − 1–4 s). The tower showed PIT only once the car had rejoined, for
  the next ~22 s. It is fixed in the player, so already-cached timelines are corrected without a
  rebuild: `decodeTimeline` makes the span `{ from: time − lane, to: time }`, and the docs
  (`types.ts`, `build.ts`) call the stored time the "pit exit time".
- **Timing tower fits a 1080p desktop without scrolling.** From `lg` up the tower column spans
  the full height of the replay grid (the top bar sits only above the map column), and its rows
  share the tower's free height, each between 28px and today's 36px, scrolling only if even
  28px rows don't fit. Phones keep today's one-column layout. `TowerSkeleton` has the same
  layout, so nothing shifts when it swaps.
- **Surnames in the tower.** The tower shows each driver's surname, in capitals, instead of the
  three-letter code, and falls back to the code for a row where the surname wouldn't fit (never
  cut off with an ellipsis). The timing column has a fixed width, so the name column is the same
  width on every row and a name doesn't flip as the gap text changes. Screen readers hear the
  full name once. The payload's `ReplayDriver` gains `surname` ("Verstappen", "Hülkenberg",
  "De Vries"), from OpenF1's `last_name`, else the capitalised words of `full_name`, else its
  last word, cased like `driverName` (`driverSurname` in `src/lib/season/driverName.ts`, which
  the race classification now shares). `REPLAY_VERSION` goes to 3; a v2 payload gets the
  player's "This page is out of date" message instead of breaking it, and each deploy rebuilds
  cached timelines anyway (the build ID is part of every `'use cache'` key).
- **Track status on the map.** While the status is a Safety Car, Virtual Safety Car or red flag,
  the track is tinted in the flag's colour (yellow for SC and VSC, red for red), by overlay copies
  of the track line that only fade in and out (opacity), under the start tick and the cars. When
  the race goes back to green from SC, VSC or red, the track flashes green for about 1.1 s, at any
  speed, when the replay plays through the change (not on a seek, a scrub or going backwards, and
  not into the chequered flag). The store counts seeks (`seekId`) so the flash can tell a seek
  from a frame that stepped the clock by seconds at 60×. A new period starting during the flash
  cancels it. With reduced motion the tint switches instantly and the flash is a static green
  for the same time.

Measured at 1920 wide (tower `clientHeight` against `scrollHeight`): before, 74px (20 cars) and
150px (22 cars) of overflow at 947px high, and 110px and 186px at 911px.

Out (not this time):

- New OpenF1 data, or changes to the timeline payload or route handlers (`lightsOut` is already
  in `DecodedTimeline`), apart from the drivers' surnames above.
- Sound anywhere else in the replay (overtakes, pit stops, chequered flag).
- A volume slider (mute only).
- A real random hold. The hold is fixed per race (see Decisions), because render can't use
  `Math.random` and scrubbing must show the same sequence every time.
- A "warm-up / formation" phase or any sound before the first light.

## How it works

Route: `/races/[year]/[slug]/replay`. Everything below happens inside the map panel of
`ReplayLayout`, in `ReplayMap` (track map, approximate-positions note, `PlayOverlay`), plus a
sound hook in `ReplayEngine`.

### The timing (pure helpers, replay seconds from t0)

`L` = `timeline.lightsOut` (always 10, because t0 is `LEAD_IN_MS` before lights out, but the code
must read it and not assume 10). `H` = the hold, fixed per race (Decisions):
`0.2 + (sessionKey % 15) × 0.2` s, which gives 0.2–3.0 s; for 2025 Abu Dhabi, session 9839, that
is 3.0 s).

| Moment        | Replay time        | 9839 example |
| ------------- | ------------------ | ------------ |
| Gantry enters | `F − 0.6`          | 2.4          |
| Light n on    | `F + (n − 1)`, n=1…5 | 3, 4, 5, 6, 7 |
| Lights out    | `L`                | 10           |
| Gantry leaves | `L + 1`            | 11           |

where `F = L − H − 4` (light 1). If `F − 0.6 < 0` (cannot happen with today's lead-in, but the
helper must not break), the times stay as calculated and t=0 simply opens part-way in.

What the clock time `t` shows:

- `t < F − 0.6` or `t ≥ L + 1`: no gantry.
- `F − 0.6 ≤ t < L`: gantry shown with `lit = clamp(floor(t − F) + 1, 0, 5)` columns lit.
- `L ≤ t < L + 1`: gantry shown, all dark ("out").

This is worked out from the clock alone, so every seek, pause, restart or speed change shows the
right state: seeking to t=5.5 on 9839 shows three lit columns, and seeking back to 0 or pressing
"Replay from start" runs the sequence again. The race clock already turns from "Lights out in
0:01" to "0:00:00" at `t = L`, the same moment the lights go out.

### The gantry (`StartLights`)

- Sits centred at the top of the map panel (`absolute`, `top-3 sm:top-5`, horizontally centred),
  above the track map and cars, below nothing (the Play overlay only shows at t=0, when the
  gantry is hidden). `pointer-events-none` and `aria-hidden`: the race clock already tells
  screen readers "Lights out in 0:0X".
- A dark bar (`rounded-xl`, `bg-black/85`, `border border-line-strong`, `backdrop-blur-md`) with
  five columns. Each column is a rounded housing (`bg-row`, `border-line`) with two round lamps
  stacked, and both lamps in a column light together (as on a real gantry). Lit lamps are
  `--color-signal` red; unlit lamps are a dark red-grey (`bg-white/6`) so the five positions read
  even when dark.
- Sizes: phones, housing `w-8`, lamps `size-5`, gap `1.5`, bar padding `px-3 py-2.5` (bar about
  208px wide); `sm` and up, housing `w-12`, lamps `size-8`, gap `2.5`, padding `px-4 py-3`
  (about 312px). At 375px the bar has to leave room for the mute button in the panel's top-right
  corner.
- Each lamp has a glow layer behind it: an absolutely positioned circle about 2.2× the lamp,
  filled with a static `radial-gradient` of signal red fading to transparent. Only its
  `opacity` and `scale` animate.
- No new design token: signal red is the "live" accent, and the start lights are as live as it
  gets.

### Sound

- Made in `src/lib/audio/` with the Web Audio API. Nothing is sampled or copied from broadcast or
  official audio, and no audio files ship.
  - **Beep** (each light coming on): a soft, rounded tone, not a beep: a 360 Hz sine plus a
    quieter 180 Hz sine (40% level) through a 900 Hz low-pass, 10 ms attack, exponential decay
    to silence over 0.18 s, at a peak gain of 0.28 (well under the rev's 0.5).
  - **Engine rev** (from the gantry entering to lights out): two detuned sawtooths at `f`
    (0 and +17 cents) plus a square at `f / 2` (−8 cents), through a soft-clip `WaveShaperNode`
    and a low-pass `BiquadFilterNode` (cutoff `2.5 × f`), with a low rumble (looping white noise
    through a 400 Hz low-pass, gain 0.3) added under them and an 18 Hz tremolo (depth 0.15) over
    the lot. `f` and its gain follow `revLevelAt(timing, t)`, which goes 0 → 1 from `F − 0.6` to
    `L` with an ease-in curve: `f = 55 + 135 × level` Hz, gain `0.5 × level`. These are set
    every clock change with `setTargetAtTime` (time constant 0.08 s), so the rev follows pauses,
    seeks and speed changes by itself.
  - **Launch** (at lights out): an engine roar off the line, 1.3 s, fading out smoothly. Five
    detuned voices (three sawtooths at −14, +11 and +26 cents, two squares an octave down at −6
    and +9 cents) through the soft clip and a low-pass. The pitch climbs fast (75 → 215 Hz in
    0.35 s), steps down at one upshift (165 Hz at 0.45 s), climbs again (245 Hz at 0.95 s) and
    eases to 190 Hz, while the low-pass opens (350 Hz → 1.4 kHz, back to 900 Hz at the upshift,
    2 kHz, then 600 Hz). Under it, a low rumble (noise through a 400 Hz low-pass, gain 0.5) and
    a faint wheelspin hiss (noise through a 2.5 kHz band-pass, gain 0.06, 0.3 s, soft attack).
    It plays in wall time, and a pause waits for it to finish before the context is suspended.
    At that moment the engine-rev voice drops to 0.
  - Master gain 0.35. Muting ramps it to 0 over 80 ms; unmuting ramps it back.
- **When it is audible:** sound on (not muted) **and** speed 1× or 2× **and** `playing` **and**
  not `scrubbing`. If any of these stops being true, the rev fades out within 0.1 s. A launch
  voice that has already started keeps going unless the visitor mutes.
- **Beeps and launch fire only on playback crossings.** If one clock change goes from `prev` to
  `t` with `0 < t − prev ≤ 1` (a frame is at most 250 ms × 2×), each light time in `(prev, t]`
  beeps and `L` in `(prev, t]` launches. A seek (a bigger jump, or a jump backwards) plays
  nothing, so seeking into the sequence never plays old beeps. Scrubbing pauses the clock anyway.
- **Unlocking.** One `AudioContext` per mounted replay, made the first time the visitor presses
  Play or turns sound on (`playing` false → true, or muted → unmuted). The store and preference
  subscriptions run synchronously inside that click or keydown, so the browser treats the
  context as user-started. Later Play presses call `resume()`. While paused the context is
  suspended. Once the replay plays on past the start (the gantry has left) it is suspended too,
  until the clock goes back before that point. It is closed on unmount (`useResetReplayOnHide`
  already runs on hide). Nothing is ever created on page load.
- Reduced motion doesn't change the sound.

### Mute button (`SoundToggle`)

- Icon-only, styled like the Play overlay's floating controls:
  `rounded-full bg-bg/80 backdrop-blur-md border border-line-strong`, the icon `text-muted`
  turning `text-text` on hover. Focus ring from `base.css` (the panel clips with
  `overflow-hidden`, so use `focus-visible:focus-ring-inset` if the outside ring gets cut off).
  Size: 44×44 (`size-11`) from `sm` up; below `sm` it is drawn at 32px (`size-8`) with an
  invisible 44px tap area around it (a `before:` pseudo-element with negative inset).
- Placement: absolute in the map panel's top-right corner,
  `top-2 right-2 sm:top-3 sm:right-3`.
- **When it is shown:** only while the start can still play, the same window as the gantry's
  `open` state: from t=0 (paused on the grid) until `L + 1`. It springs in on `y` and `opacity`
  (the gantry's springs) when the replay opens and springs away at `L + 1`, and it comes back
  whenever the replay is before `L + 1` again (seek or restart). When it is gone, `M` still
  mutes. If it has focus (from Tab or a click) when it would leave, it stays until focus moves
  on (a window switch doesn't count), so focus never drops to `body`. Reduced motion: it appears and goes instantly.
- Accessible name `Mute sound` (constant), `aria-pressed={muted}`, and
  `aria-describedby` pointing to sr-only text: "Start sounds play at 1× and 2×." A matching
  `title` for pointer users: "Mute sound" / "Unmute sound".
- Icons: new `SoundOnIcon` (speaker with two waves) and `SoundOffIcon` (speaker with a cross) in
  `components/ui`, decorative, `currentColor`. They swap the same way `PlayPauseButton`'s do:
  `AnimatePresence`, opacity 0 → 1 and scale 0.8 → 1 with `PLAY_ICON_SPRING`, and duration 0
  with reduced motion.
- Saved in `localStorage` under `f1-replay.sound.v1` (`'on' | 'off'`; anything else counts as
  `'on'`). Read through `useSyncExternalStore` with server snapshot `'on'`; it listens to the
  `storage` event so other tabs follow. Wrap reads and writes in `try`/`catch`, because storage
  can be blocked; if it is, the setting simply isn't remembered.
- Tab order: the map panel comes before the controls in the DOM, so Tab now goes back link →
  **Mute sound** → Play → speed → scrubber… `ReplayStageKeyboard.test.tsx` must be updated.
- The `M` key toggles mute anywhere on the replay page (with the
  same rules as the other shortcuts in `useReplayShortcuts`: not while typing, not with
  Ctrl/Alt/Cmd), and `ShortcutsDisclosure` gets a row `M`: "Mute / unmute sound".

### Mobile (375px)

Same layout, smaller gantry (sizes above). The gantry (about 208px) and the mute button (32px
drawn, 44px tap area, 8px inset) fit side by side in the roughly 341px panel without overlapping. The map panel's
height doesn't change, and no new row is added to the controls, so the sticky controls bar is
untouched.

## Motion

All values go in `~/constants/motion` as named transitions. Every transition below is divided by
`speedFactor = max(1, speed / 2)` (both `visualDuration` and tween `duration`). That leaves 1×
and 2× unchanged, makes them 5× shorter at 10× and 30× shorter at 60×, so each animation fits
inside the replay time it stands for. Put this in a small helper beside the component
(`forSpeed(transition, speed)`).

| What | From → to | Transition | Trigger |
| ---- | --------- | ---------- | ------- |
| Gantry enters | `y: '-140%', opacity: 0` → `y: 0, opacity: 1` | `GANTRY_ENTER_SPRING`: spring, bounce 0.2, visualDuration 0.5 | `t` reaches `F − 0.6` (mount in `AnimatePresence`) |
| Lamp core on | `scale: 0.4, opacity: 0` → `scale: 1, opacity: 1` | scale: `LIGHT_ON_SPRING` spring, bounce 0.35, visualDuration 0.3 (overshoots to about 1.08); opacity: tween 0.08 s ease-out | column's `lit` turns true |
| Lamp glow on | `scale: 0.6, opacity: 0` → `scale: 1, opacity: 1` | scale: `LIGHT_ON_SPRING`; opacity: tween 0.35 s ease-out | same, same moment as the core |
| All out | core and glow `opacity` → 0 (scale stays) | tween 0.08 s ease-out, all ten lamps at once | `t` reaches `L` |
| Gantry leaves | → `y: '-140%', opacity: 0` | y: `GANTRY_EXIT_SPRING` spring, bounce 0, visualDuration 0.4; opacity tween 0.3 s ease-out (exit fade, so ease-out is fine) | `t` reaches `L + 1` (unmount, `exit`) |

- Only `transform` and `opacity` animate. The glow is a static gradient whose opacity changes. No
  `filter`, `box-shadow` or colour animation.
- React renders only when the shown state changes. `useStartLights` follows the clock with
  `useMotionValueEvent(clock, 'change', …)` and stores a primitive key (`'hidden'`, `'lit-0'` …
  `'lit-5'`, `'out'`) in `useState`, so it re-renders about 8 times per start and never per
  frame. Lamps use `initial={false}` plus `animate` driven by `lit`, so a lamp mounted already
  lit (after a seek into the sequence while the gantry was hidden) still springs on with the
  rest.
- **Interruptions:** Motion springs carry their velocity. A seek out and back mid-entrance
  reverses the gantry where it is. A seek from lit-1 to lit-4 springs columns 2–4 on together.
  A seek back to lit-2 makes 3–5 go out with the 0.08 s fade. Pausing freezes the state; any
  spring already running finishes in wall time.
- **Reduced motion:** `useReducedMotion()` gives every transition above `{ duration: 0 }`. The
  gantry appears and disappears in place, lamps and glow switch instantly, and nothing
  overshoots or fades. (`MotionConfig reducedMotion="user"` alone would still run the opacity
  fades, so this has to be explicit.)
- The mute icon swap is described under the mute button.

## Data and rendering

- OpenF1: none. No new requests and no payload change. `lightsOut` and `sessionKey` already sit
  in `DecodedTimeline`.
- Route `/races/[year]/[slug]/replay`: no change to its static shell, caching, `<Suspense>`
  boundaries, `generateStaticParams` or metadata. Everything new renders under `ReplayStage`,
  which is already a client component and only renders the map once the client-fetched timeline
  has arrived, so none of it is in the server HTML.
- New client pieces: `StartLights` (with `StartLightsLamp` if it helps) and `SoundToggle` in
  `components/replay`, `SoundOnIcon` and `SoundOffIcon` in `components/ui`, and the hooks
  `useStartLights`, `useStartSounds` and `useSoundMuted`.
- `src/lib/audio/` is browser-only (it touches `AudioContext`). It's imported only by
  `useStartSounds`, it's a few KB, so it doesn't need lazy loading. It must not run any Web Audio
  code at import time.
- No route handlers, metadata or OG images change.

**Server stages: none.**

## Stages

1. **Start-light timing** (app): `src/lib/replay/startLights.ts`, exported from the
   `lib/replay` barrel, with `startLights.test.ts`:
   - `startLightsTiming(timeline)` returns `{ hold, firstLight, lightsOut, enter, leave }` (hold
     `0.2 + (sessionKey % 15) × 0.2`);
   - `startLightsAt(timing, time)` returns `{ shown: boolean; lit: 0–5; out: boolean }`;
   - `revLevelAt(timing, time)` returns 0–1;
   - `startCues(timing, { from, to })` returns the `'beep' | 'launch'` cues crossed in
     `(from, to]`, or `[]` for jumps over 1 s or backwards.

   Add `GANTRY_ENTER_SPRING`, `GANTRY_EXIT_SPRING` and `LIGHT_ON_SPRING` to
   `src/constants/motion.ts`. Tests cover every boundary (enter, each light, `L`, `L + 1`),
   seeks, and a hold near both ends.
2. **The gantry** (app): `src/hooks/useStartLights/` (clock → state key, as described under
   Motion), and `src/components/replay/StartLights/` (`StartLights.tsx`, `constants.ts` for class
   strings and sizes, `forSpeed` helper, `index.ts`). Mounted in `ReplayMap` between `TrackMap`
   and `PlayOverlay`. Tests: hidden at t=0, the right lit count after `seek`, all dark at `L`,
   gone after `L + 1`, back again after `restart`.
3. **Mute setting and button** (app): `src/lib/preferences/sound.ts` (`subscribe`,
   `getSoundSnapshot`, `setSoundMuted`, key `f1-replay.sound.v1`, storage errors caught),
   `src/hooks/useSoundMuted/` (`useSyncExternalStore`, returns `{ muted, toggleMuted }`),
   `SoundOnIcon` and `SoundOffIcon` in `components/ui` (exported from its barrel), and
   `src/components/replay/SoundToggle/`, mounted in `ReplayMap`. Update
   `ReplayStageKeyboard.test.tsx` for the new Tab stop. Add the
   `M` shortcut to `useReplayShortcuts` (plus a test) and the row to `ShortcutsDisclosure`.
4. **Sound engine** (app): `src/lib/audio/startSounds.ts`. `createStartAudio()` returns
   `{ unlock, suspend, setMuted, setRev(level, audible), beep, launch, close }` and builds the
   voices described under Sound. Plus `src/hooks/useStartSounds/`, mounted in `ReplayEngine`. It
   subscribes to the store (`playing`, `scrubbing`, `speed`), the clock (`clock.on('change')`) and
   the sound preference, all with `getState` / snapshots and no React state, so it never
   re-renders. It calls `unlock` synchronously on Play and on unmute, and `close` on unmount.
   Tests use a small fake `AudioContext` on `globalThis`: no context before Play; a beep for each
   crossed light at 1× and 2×; nothing at 5×+, when muted, or after a seek; launch once at `L`.
5. **Opening speed** (app): `opening()` in `replayStore.ts`
   returns `speed: 1`. Update the `reset` doc comment ("paused on the grid at 1×") and the tests
   that expect `speed: 10` (`replayStore.test.ts`, `ReplayStage.test.tsx`).

## Acceptance criteria

- **AC1** With the replay paused at t=0, no gantry is shown. Only the Play overlay is over the
  map.
- **AC2** At 1× after pressing Play, the gantry slides down into the top of the map panel
  0.6 s (replay time) before the first light, then one column lights each second, five in all.
- **AC3** All five columns go dark in the same frame, at `timeline.lightsOut`: the frame the race
  clock changes from "Lights out in 0:01" to "0:00:00" (allowing one frame).
- **AC4** One second (replay time) after lights out, the gantry slides up out of the panel and is
  removed from the DOM.
- **AC5** At 2×, 5×, 10×, 30× and 60× the same states happen at the same replay times, so the
  wall-clock sequence is 2, 5, 10, 30 and 60 times shorter, and no animation outlasts its state.
- **AC6** Pausing mid-sequence keeps the number of lit columns. Resuming carries on from there.
- **AC7** Seeking (scrubber drag, scrubber keys, ← / →) to a time inside the sequence shows
  exactly `clamp(floor(t − F) + 1, 0, 5)` lit columns. Seeking before the gantry's entrance hides
  it. "Replay from start" (and Home, then Play) plays the whole sequence again.
- **AC8** With motion on, a light coming on visibly overshoots (scale above 1, then settles to 1)
  and its glow fades in. Every animated property is `transform` or `opacity` (checked in
  DevTools or by code review).
- **AC9** With `prefers-reduced-motion: reduce`, the lights and gantry switch instantly: no
  slide, no scale overshoot, no glow fade. The lit count still follows AC2–AC7.
- **AC10** On a first visit (nothing saved), the mute button shows the sound-on icon and
  `aria-pressed="false"`. At 1× or 2×, pressing Play from the grid plays a beep for each light,
  a rev that builds until lights out, and a launch sound at lights out.
- **AC11** At 5×, 10×, 30× and 60× no sound plays at all. Switching from 1× to 5× during the rev
  fades it out within about 0.1 s.
- **AC12** Pausing or holding the scrubber silences the rev within about 0.1 s. Seeking into or
  past the sequence plays no beeps or launch for the lights skipped over.
- **AC13** No `AudioContext` is created before the visitor presses Play or Unmute, and the
  browser console shows no autoplay warning on load.
- **AC14** The mute button is shown from t=0 until `L + 1` (springing in, and away with the
  gantry) and again whenever the replay is before `L + 1`; `M` still mutes when it is gone, and a
  focused button stays until it loses focus. It can be reached with Tab, toggled with Enter and Space, shows a visible
  focus ring, and is announced as "Mute sound, toggle button, pressed/not pressed". Muting during
  the sequence silences everything within about 0.1 s.
- **AC15** The mute setting survives a reload and applies to other races' replays
  (`localStorage['f1-replay.sound.v1']`). If storage throws, the button still works for the
  page's lifetime.
- **AC16** At 375×667 the mute button is drawn at 32px with a 44px tap area, the gantry and the
  mute button don't overlap each other, the page has no
  horizontal overflow, and the controls bar is unchanged.
- **AC17** The gantry and mute button never block the track map's pointer use apart from the
  button's own 44px area (the gantry is `pointer-events-none`), and the gantry is hidden from
  screen readers.
- **AC18** `M` toggles mute anywhere on the replay page except
  in text fields, and "Keyboard shortcuts" lists it.
- **AC19** The replay opens at 1×, and returns to 1× after leaving the page and coming back
  (`reset`). The speed control shows 1× selected.
- **AC20** `npm run typecheck`, `lint`, `format:check`, `npx vitest run` and `npm run build` pass.
- **AC21** A pit stop shows PIT from `exit − lane time` through the exit time, and not after it
  (decode and tower tests); a timeline built before this fix is corrected with no rebuild.
- **AC22** At 1920×911 and 1920×947 the tower has no scrollbar with 20 or 22 cars (shortcuts
  closed): the tower column starts at the top beside the header and its bottom edge lines up with
  the controls bar's bottom edge (the shortcuts row sits under both), and rows are between 28px
  and 36px, all the same height, and stay that height while rows reorder. Opening the shortcuts
  grows the bottom row, so the map and the tower shrink together and stay aligned. (Only if 28px rows still don't fit, at about
  1024×768, does it scroll.)
- **AC23** At 375px the layout is unchanged: one column, 36px rows, no horizontal overflow. The
  skeleton and the loaded player have the same tower layout, so nothing shifts when they swap.
- **AC24** The timeline payload is version 3 and each `drivers[]` entry has a `surname`
  (OpenF1's last name, else the full name's capitalised words, else its last word, cased like
  `driverName`), which decoding carries through. A version 2 payload shows "This page is out of
  date. Reload it to get the latest version." rather than breaking the player (build, decode,
  route, `driverName` and player error tests).
- **AC25** The tower shows each driver's surname in capitals in the name column (the code only
  for a row where it would not fit, never an ellipsis), every row's name column is the same
  width, the row's accessible name has the full name once (not the surname as well), and at 375px
  every surname fits.

- **AC26** While the status is a Safety Car or Virtual Safety Car the track is tinted yellow, and
  while it is a red flag red, faded in and out over about 0.35 s; green and the chequered flag
  leave the track as it is. The tint is an overlay under the cars, and only its opacity animates.
- **AC27** When the clock plays through a change from SC, VSC or red back to green, at any speed
  (including a 60× frame that steps over a second), the track flashes green for about 1.1 s. No
  flash after a seek (scrubber, ← / →, lap jumps, restart), while scrubbing, going backwards or
  into the chequered flag; a new SC, VSC or red flag during the flash cancels it. With reduced
  motion the tint is instant and the flash is a static green for the same time.

## QA notes

- Every speed, including changing speed in the middle of the sequence (lights stay correct, and
  sound stops or starts at the 2× / 5× boundary).
- Seek with every input: scrubber drag (the clock waits, so the lit count follows the drag),
  scrubber arrow keys, ← / → (10 s steps land exactly on `L`, which should show the "out" state),
  Shift + ← / →, and Home / End.
- Pause exactly at `L` and exactly at `L + 1`. Restart from the ended state.
- Fast toggling: Play/Pause quickly during the rev (no clicks or pops: gains ramp and never jump),
  and mute/unmute quickly.
- Hide the tab during the sequence: playback pauses and sound stops. Come back and play again.
- Navigate away and back (Next keeps the page alive hidden): the replay resets, no sound keeps
  playing, and the `AudioContext` is closed.
- Safari (desktop and iOS): sound starts after Play. iOS's silent switch may mute Web Audio;
  that's expected, not a bug.
- Approximate-positions race (bottom-left note) at 375px: no overlap with the gantry or button.
- Screen reader: no announcement for each light. The race clock still reads "Lights out in…",
  and the mute button reads its name, pressed state and description.
- Keyboard: Space on the focused mute button toggles mute and must not also play or pause
  (`useReplayShortcuts` already leaves Space on buttons alone).
- Reduced motion with sound on: sounds unchanged.

## Screenshots

Race: 2025 Abu Dhabi, `/races/2025/abu-dhabi/replay` (session 9839, hold 3.0 s under the
per-race hold, so lights at t = 3–7, out at 10, gantry gone at 11). For the three-lights shot,
set 1×, press Play, wait about 5.5 s and press Space, which pauses at about t=5.5 (race clock
"Lights out in 0:05").

| Shot | Route | Viewport | Motion | Steps |
| ---- | ----- | -------- | ------ | ----- |
| grid-mute-button-desktop | `/races/2025/abu-dhabi/replay` | desktop | off | wait for `role=button[name='Mute sound']` |
| grid-mute-button-mobile | same | mobile | off | same |
| three-lights-desktop | same | desktop | off | click `role=radio[name='1×']`, click `role=button[name='Play']`, wait 5500, press Space |
| three-lights-mobile | same | mobile | off | same |
| five-lights-glow-desktop | same | desktop | on | click 1×, click Play, wait 7600, press Space, wait 500 |
| five-lights-glow-mobile | same | mobile | on | same |
| lights-out-desktop | same | desktop | off | press ArrowRight (seeks to t=10, the "out" state, paused) |
| muted-desktop | same | desktop | off | click `role=button[name='Mute sound']` |
| muted-mobile | same | mobile | off | same |
| shortcuts-mobile | same | mobile | off | click `text=Keyboard shortcuts` |

## Open questions

None: all four were answered (see Decisions).

## Decisions

Made by the user on 2026-12-03, each one the recommended answer:

1. **Opening speed:** the replay opens (and resets) at **1×**, so the first Play gives the real
   ten-second start with sound. Built in stage 5.
2. **Mute button placement:** a 44px round button in the **map panel's top-right corner**, on
   every screen size.
3. **Hold before lights out:** fixed per race, **`0.2 + (sessionKey % 15) × 0.2` s** (0.2–3.0 s),
   the same on every rewatch and seek.
4. **`M` shortcut:** **yes**, toggles mute, listed in "Keyboard shortcuts" as "Mute / unmute
   sound". Built in stage 3.

Added after QA, by the user:

5. **Mute button visibility:** shown only while the start can play (t=0 to `L + 1`), springing in
   and away with the gantry, and back whenever the replay is before `L + 1` again. `M` still
   mutes without it, and a focused button (Tab or click) stays until focus moves on.
6. **Mute button size on phones:** drawn at 32px below `sm` with an invisible 44px tap area; 44px
   from `sm` up.
