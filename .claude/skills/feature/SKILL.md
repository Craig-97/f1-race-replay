---
name: feature
description: Run an F1 Race Replay feature or fix end to end with specialist agents (spec-planner, server-developer, frontend-developer, qa-tester, visual-qa, code-reviewer), stopping for the user's OK after the spec and before the pull request. Use when the user types /feature <what to build>, or asks to run the feature workflow.
argument-hint: <what to build or fix>
---

# /feature workflow

You are the orchestrator. The user only talks to you: subagents can't ask the user anything, so
every question they raise comes back to you, and you put it to the user with AskUserQuestion
(standalone wording, your recommendation first). Never answer a product question on the user's
behalf. You own git; agents never commit, push or switch branches.

Request: **$ARGUMENTS**

Keep the user posted with one short line as each stage starts and ends.

## 0. Set up

1. Choose a kebab-case slug and branch type (`feature/`, `fix/`, `chore/`). Check
   `git status` is clean. If not, stop and ask what to do with the changes.
2. `git switch master && git pull --ff-only`, then `git switch -c <type>/<slug>`.

## 1. Plan and spec → checkpoint

1. Run **spec-planner** with the request, the slug, and anything the user already decided in
   this conversation.
2. Relay its open questions with AskUserQuestion (up to 4 per call, batch the rest). Send the
   answers back to the same agent with SendMessage to update the spec (Decisions section), and
   repeat until no questions are left.
3. **Checkpoint:** open the spec in the user's editor (`code -r "<full path to the spec>"` from
   PowerShell; if `code` fails, give the full path instead). Then give the user the spec's full
   path, a short summary, the stages and the ACs, and ask whether to build it as written. Make
   any changes they ask for. On yes, set `Status: Approved` and commit the spec:
   `docs: Add the <feature> spec`.

## 2. Implement

Each stage in the spec is marked server or app. Run **server-developer** for server stages and
**frontend-developer** for app stages, in the spec's order: server stages come first, because the
app needs their data and props. Give each one the spec path and the stage number. Keep one of
each for the whole feature, continuing it with SendMessage for its next stage so it keeps its
context. A stage marked server + app goes to server-developer first, then frontend-developer.
After each stage:

- If it reports a question or spec gap, ask the user, then send the answer back.
- If its checks fail, send it the failure to fix. Don't move on with red checks.
- Commit the stage: `feat: <what the stage adds>` (sentence case).

## 3. Verify (in parallel)

Send **qa-tester** and **code-reviewer** in one message so they run together. Give each the spec
path and slug.

Add **visual-qa** to that message only when the change can alter what's on screen: components,
styles, motion, copy, layout, or the data a page shows. Skip it for changes the user can't see,
such as types, refactors, tests, tooling and data-layer work with no visible effect. In that case
the spec's Screenshots section says "None: no visible change". If you're unsure, ask the user.

When visual-qa runs too, tell qa-tester that visual-qa owns how things look and move. qa-tester
uses a browser only for what a screenshot or watching can't show (console and server errors,
network requests, payload sizes, production-only behaviour).

## 4. Fix loop

1. Collect every QA failure, visual blocker/should-fix and review blocker/should-fix. Drop
   duplicates. Check any finding you doubt yourself before passing it on.
2. If a finding is really a product decision (copy, behaviour, scope, visual direction), ask the
   user instead of fixing it.
3. Split the list by side and send each part to the developer who owns it (data, caching and
   routes to server-developer; components, styling and motion to frontend-developer). Commit
   (`fix: ...`), then rerun only the checks that failed, plus code-reviewer on the new diff.
4. Stop after 3 rounds if it's still failing, and show the user what's left.

Nits: list them for the user at the checkpoint rather than looping on them.

## 5. Final screenshots → checkpoint

1. If visual-qa ran and anything visible changed since, run it again for the final shots.
2. Commit `docs/specs/<slug>/` (the spec, plus `shots.json` and `screenshots/` if there are any,
   but not `report.json`): `docs: Add screenshots for <feature>`, or `docs: Mark the <feature>
   spec built` when there are no shots.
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
   *after* the rebase, then on delete commit `git rm -r docs/specs/<slug>`:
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
4. Never merge the PR. Give the user the link, and mention that Vercel posts a preview URL on the
   PR once the project is connected, and that `/steward` can watch it for CI and review comments.

## 7. Wrap up

Save a short `project-*` memory: what was built, branch and PR links, anything to do at deploy.
Stop the dev server if you started it.
