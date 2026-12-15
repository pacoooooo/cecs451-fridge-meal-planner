# verification notes

## checks completed on the team's computer

the team ran these checks on the windows installation on december 13, 2026,
before the phase 3 work was merged into `main`. the tested implementation is
[snapshot 9aa06e4](https://github.com/pacoooooo/cecs451-fridge-meal-planner/tree/9aa06e4a5bdee15d448e17206a7b318f5df57225).

| check | actual result |
| --- | --- |
| backend `npm.cmd test` | 21 tests passed |
| frontend `npm.cmd test` | 15 tests passed |
| frontend `npm.cmd run build` | production build completed |
| frontend `npm.cmd run lint` | zero warnings and zero errors |
| full live evaluation | nine generation requests and three invalid-input checks completed; all automatic checks passed |

the passing software tests use controlled examples and mock model replies.
the separate live run used the configured gemini service and returned 12
recipes. it recorded a median generation request time of 1.106 seconds and
an average matched ingredient share of 91.8% per recipe. these measurements
do not establish recipe quality, allergy safety, or real user benefit.

see the [evaluation results and limitations](phase3-evaluation-results.md),
[raw automatic summary](../evaluation/results/2026-12-13T11-09-56Z/summary.md),
and [saved inputs and outputs](../evaluation/results/2026-12-13T11-09-56Z/results.json).

## earlier preparation checks

the following records describe the separate environment used to prepare the
update on december 12, 2026. its starting repository commit was
`5b71930d615f71fd92444966de5f9a12d8341f67`; that is the earlier baseline,
not the final phase 3 implementation. its runtime was node.js 24.24.0 and
npm 11.21.3.

| check | result in that preparation environment |
| --- | --- |
| backend `npm test` | 21 tests passed |
| frontend `npm test` | 15 tests passed |
| `node --test evaluation/runner.test.cjs` from the project root | 4 tests passed |
| javascript syntax for the evaluation runner | passed |
| `git diff --check` | passed |
| dependency installation | blocked by registry http 403 for locked packages |
| full frontend build and lint | unavailable there; later completed on the team's windows installation |
| live gemini evaluation | unavailable there; later completed on the team's windows installation |

the 40 preparation tests were controlled software checks. backend route
tests used mock sdk replies, and the evaluation-runner smoke test used a
local mock http server. they did not measure gemini recipe quality.

## issues addressed in phase 3

- the form and backend accept 1-3 as the maximum recipe count, build a separate
  response schema, and check the returned count.
- dietary checks have regression cases for common animal foods and explicit
  plant alternatives. the text rules remain incomplete and heuristic.
- duplicate ingredient names use the earliest upcoming valid expiration date.
- saved ratings can guide the prompt and break ranking ties after expiration
  priority and missing-ingredient count.
- a new request clears old results and shopping selections. purchased checks
  follow the current shopping items.

## limits and remaining review

the live evaluation is one small run. on december 14, 2026, francisco sesmas
reviewed the criteria and confirmed all 12 ai-assisted recipe judgments.
see the [completed text review](recipe-review.md) and its
[review table pdf](../evaluation/results/2026-12-13T11-09-56Z/recipe-review.pdf).
the original blank csv template is retained separately. no recipes were
cooked or tasted, and a real-user business comparison has not been collected. an actual input-to-output
video demo must be checked separately; passing software tests does not
verify the presentation video.
