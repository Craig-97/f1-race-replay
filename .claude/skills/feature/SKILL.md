---
name: feature
description: Run an F1 Race Replay feature or fix end to end: plan and spec, build, independent verification (code-reviewer, qa-tester, visual-qa), fixes, screenshots and PR, stopping for the user's OK after the spec and before the pull request. Use when the user types /feature <what to build>, or asks to run the feature workflow.
argument-hint: <what to build or fix>
---

# /feature workflow

You plan, build and fix the feature yourself, in this one context, so nothing is lost between
steps. Subagents are used only where a fresh context earns its keep: independent checks of work
they didn't write (code-reviewer, qa-tester) and screenshot review, which reads far more image
data than you need afterwards (visual-qa). They can't ask the user anything: every question they
raise comes back to you. You own git; agents never commit, push or switch branches.

Request: **$ARGUMENTS**

Keep the user posted with one short line as each step starts and ends.

## 0. Set up

1. Choose a kebab-case slug and branch type (`feature/`, `fix/`, `chore/`). Check
   `git status` is clean. If not, stop and ask what to do with the changes.
2. `git switch master && git pull --ff-only`, then `git switch -c <type>/<slug>`.
3. Run `npm outdated`. Take any patch update at least 7 days old (check every new version in
   `package-lock.json`, nested ones included) in the change, as its own `chore:` commit. Bump
   paired packages together (`next` with `eslint-config-next` and `@next/playwright`).

## 1. Plan and spec → checkpoint

1. Read [planning.md](planning.md) and follow it: explore, write `docs/specs/<slug>.md` from
   [spec-template.md](spec-template.md), and ask the user the open questions directly until none
   are left.
2. **Checkpoint:** open the spec in the user's editor (`code -r "<full path to the spec>"` from
   PowerShell; if `code` fails, give the full path instead). Then give the user the spec's full
   path, a short summary, the stages and the ACs, and ask whether to build it as written. Make
   any changes they ask for. On yes, set `Status: Approved` and commit the spec:
   `docs: Add the <feature> spec`.

## 2. Build

Build the stages in the spec's order (server stages first: the app needs their data and props).
Load the `server-side` skill before the first server stage and `client-side` before the first app
stage; a stage marked server + app needs both. For each stage:

1. Build exactly what the stage says. If the spec turns out wrong or unclear, ask the user rather
   than inventing behaviour, and record the answer in the spec's Decisions section.
2. Run the checks from the skill's "Done when". Don't move on with red checks. Run
   `npm run build` at the end of a server stage and after the last stage, not after every app
   stage.
3. Commit the stage: `feat: <what the stage adds>` (sentence case).

## 3. Verify (in parallel)

Send **code-reviewer** and **qa-tester** in one message so they run together. Add **visual-qa**
to that message only when the change can alter what's on screen: components, styles, motion,
copy, layout, or the data a page shows. Skip it for changes the user can't see (types, refactors,
tests, tooling, data-layer work with no visible effect); the spec's Screenshots section then says
"None: no visible change". If you're unsure, ask the user.

Give each the spec path, the slug, and a brief that holds:

- the user's `feedback-*` rules that apply to this change, quoted (they can't see your memory);
- the last build's result and route table, so qa-tester doesn't build again;
- for qa-tester when visual-qa runs too: visual-qa owns how things look and move, so qa-tester
  uses a browser only for what a screenshot can't show (console and server errors, network
  requests, payload sizes, production-only behaviour).

Don't send your own reasoning about the code: their value is that they judge it fresh.

## 4. Fix loop

1. Collect every QA failure, visual blocker/should-fix and review blocker/should-fix. Drop
   duplicates. Check each finding against the code before acting; push back on the ones that
   are wrong rather than "fixing" them, and say which you dropped and why.
2. If a finding is really a product decision (copy, behaviour, scope, visual direction), ask the
   user instead of fixing it.
3. Fix the rest yourself, run the checks, commit (`fix: ...`), then send code-reviewer the new
   diff (continue the same agent with SendMessage so it keeps its context) plus whichever of
   qa-tester and visual-qa reported failures.
4. Stop after 3 rounds if it's still failing, and show the user what's left.

Nits: list them for the user at the checkpoint rather than looping on them.

## 5. Final screenshots → checkpoint

1. If visual-qa ran and anything visible changed since, run it again for the final shots.
2. Commit `docs/specs/<slug>/` (the spec, plus `shots.json` and `screenshots/` if there are any,
   but not `report.json`): `docs: Add screenshots for <feature>`, or
   `docs: Mark the <feature> spec built` when there are no shots.
3. Set the spec to `Status: Built` in that commit.
4. **Checkpoint:** tell the user what was built, the AC table, the check results and the leftover
   nits. If there are screenshots, give the full paths of the 3-6 best. Ask whether to raise the
   PR.

## 6. Pull request

Only after the user says yes:

1. Rebase on master, never merge it in: `git fetch origin && git rebase origin/master`. Rerun
   the checks if master moved.
2. **Keep or delete the spec:** ask the user with AskUserQuestion. Recommend delete, which is the
   user's usual choice: specs only serve the workflow. Take the SHA of the screenshots commit
   _after_ the rebase, then on delete commit `git rm -r docs/specs/<slug>`:
   `docs: Remove the <feature> spec now it's built`. The PR links the spec and screenshots at that
   SHA. GitHub keeps PR commits, so the links survive the squash merge and branch deletion, and
   nothing lands on master.
3. `git push -u origin <branch>`, then `gh pr create --base master` with this body:

   ```
   ## What
   <2-4 lines>

   ## Why
   <1-2 lines>

   Spec: [<slug>.md](https://github.com/Craig-97/f1-race-replay/blob/<screenshots commit sha>/docs/specs/<slug>.md)

   ## Rendering
   <one line per route touched: static / ISR / streamed / client, and its cacheLife>

   ## Screenshots (leave this section out when there are none)
   <images: https://github.com/Craig-97/f1-race-replay/blob/<commit sha>/docs/specs/<slug>/screenshots/<file>.png?raw=true>

   ## Checks
   - [x] typecheck, lint, format, tests (<n> passing), production build
   - [x] QA: all ACs pass
   - [x] Visual QA at 1440px and 375px, motion reviewed (or "n/a: no visible change")
   - [x] Code review: approved
   ```

   Link images by commit SHA, not by branch name, so they still work after the branch is
   deleted. End the body with the attribution line from the system prompt.

4. Send a fresh **code-reviewer** (not the one from section 3) the PR's diff against current
   master. In the audit, this second look found a should-fix in 9 of 23 PRs that had passed
   the first review. Fix what it finds, push, and post its findings as a PR comment.
5. Never merge the PR. Give the user the link, and mention that Vercel posts a preview URL on the
   PR once the project is connected, and that `/steward` can watch it for CI and review comments.

## 7. Wrap up

Save a short `project-*` memory: what was built, branch and PR links, anything to do at deploy.
Note how the run went (time, fix rounds, blockers the reviewer found) so the workflow can be
compared run to run. Stop the dev server if you started it.
