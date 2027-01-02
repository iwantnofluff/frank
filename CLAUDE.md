@AGENTS.md

# Working in this repo with Claude Code

Everything in `AGENTS.md` applies. These are the Claude-specific ways of working on top of it.

## Before starting

- Load the `frank-conventions` skill before writing any code, and `prototype-parity` before touching `app/globals.css` or any authenticated screen.
- For anything larger than a small fix, plan first and get the user's go-ahead before editing.

## Running and checking the app

- The dev server is normally already running at `http://localhost:3000`. Check with `curl` before starting another one, and never kill it.
- Check every change in the real app, not just the tests. Write a throwaway Playwright spec at `tests/e2e/_tmp-*.spec.ts` using the `frank` fixture, save screenshots to the scratchpad, look at them, then delete the spec and the screenshots.
- When checking motion or anything time-based, measure with real timing — Playwright's screenshot default switches animations off.

## Tests

- While working and before each push, run only the specs for the parts of the app a change affects. Run the full Playwright suite once at the end of the day, in the background, and wait for it to finish rather than polling. Prefer `npm run test:local` (12 to 18 minutes for about 670 tests, Jan 2027): it runs against a local copy of the database in Docker and a test copy of the app on port 3100, leaving staging alone. `npx playwright test` runs against staging (about 12 minutes). Docker Desktop must be open for the local run.
- Before a full run, start clean: `npm run test:local -- --stop`, so the run gets a fresh test app, then `sysctl vm.swapusage`. If swap is nearly full, tell the user the Mac is short of memory (closing apps or a restart fixes it) and run with `--workers=2`. Don't build or edit app files while it runs.
- When a full run fails, read the errors before re-running. Pages that never load, sign-ins that time out and failures in parts the change doesn't touch point to a strained machine, not the code. Don't re-run on the same test app, which is worn out by then: stop it, then run the failed spec files whole with `--workers=2`. What passes there was the machine; what fails again is real. On 2 Jan 2027, 6 tests failed in a full run with swap 94% full, 9 failed on a re-run against the same app, and all 25 in those files passed in 49 seconds on a fresh one.
- Never push on "probably the machine": every failed test has to pass on a fresh test app first, and the summary says what failed and why.
- After a migration is applied to staging, rebuild the local test database with `node scripts/e2e-db.mjs` (it copies staging's structure, never its data). `npm run test:local -- --stop` stops the test app.
- A throwaway spec run beside the suite sets `E2E_POOL` to its own name, so it doesn't share the suite's reused test accounts.
- A new table that tests can write to must be added to the teardown sweep in `tests/e2e/fixtures.ts`, in foreign-key order. After a failed teardown, check for and remove orphaned `E2E Test Agency` rows.
- Before regenerating any screenshot baseline, open its diff and confirm the change is intended. `dashboard.png` changes whenever the date rolls over (Last Activity column) — that is expected, not a regression.
- Never assert on a live AI response in a permanent test. Seed the result directly, and check real AI output by hand in a throwaway spec.

## AI features

- Every call to an AI model goes through `runAiTask` in `lib/ai/run-ai-task.ts`, so the agency's monthly cap and usage logging apply. Never call a provider directly.

## Wrapping up a piece of work

- Add an entry to `docs/parity-gaps.md` in the established style: what changed and why, then a "**Verified**:" paragraph with what was actually checked.
- Never commit or push unless the user asks. End the summary by saying whether anything is committed.
- Summaries lead with the outcome in plain language. Explain decisions and trade-offs, not code.
