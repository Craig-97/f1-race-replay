# <Feature name>

Status: Draft | Approved | Built
Branch: `feature/<slug>`

## Why

What this adds for the visitor, in two or three sentences.

## Scope

In:

-

Out (not this time):

-

## How it works

The user-facing behaviour, step by step, for desktop and mobile. Name the route, the exact
labels, and where each control sits. Point at the existing component each piece reuses.

## Motion

What moves, from where to where, spring or tween (with values), what triggers it, what happens
when it's interrupted, and what it does with reduced motion. "None" if nothing animates.

## Data and rendering

- OpenF1 endpoints used (with filters), and the shape we turn them into.
- Per route: what's in the static shell, what is cached (`'use cache'` + `cacheLife` /
  `cacheTag`), what streams behind which `<Suspense>`, which params `generateStaticParams` lists,
  and which components are client components.
- Route handlers, metadata and OG images, if any.

"None" if nothing changes.

## Stages

1. **<Stage>** (server | app): what it does, files it touches. Server stages come first.
2. ...

## Acceptance criteria

- **AC1** ...
- **AC2** ...

## QA notes

Edge cases to test beyond the ACs: retirements, pit-lane starts, safety cars and red flags,
missing samples, first and last lap, scrubbing to the ends, every playback speed, empty and
loading states, long names at 375px, keyboard and screen reader, reduced motion.

## Screenshots

Only when the change alters what's on screen; otherwise "None: no visible change".

| Shot | Route | Viewport | Motion | Steps |
| ---- | ----- | -------- | ------ | ----- |
|      |       | desktop  | off    |       |
|      |       | mobile   | off    |       |

## Open questions

1. **Question?** Recommended: ... Alternatives: ...

## Decisions

Answers to the open questions, with the date, once the user has made them.
