# verification notes

checks run while preparing the phase 3 update, december 12, 2026.
reference github commit: `5b71930d615f71fd92444966de5f9a12d8341f67`.
runtime used here: node.js 24.24.0 and npm 11.21.3.

| check | actual result |
| --- | --- |
| backend `npm test` | 21 tests passed |
| frontend `npm test` | 15 tests passed |
| `node --test evaluation/runner.test.cjs` from the project root | 4 tests passed |
| javascript syntax for the evaluation runner | passed |
| `git diff --check` | passed |
| dependency installation | blocked by registry http 403 for locked packages |
| full frontend build and lint | not verified here because dependency installation was blocked |
| live gemini evaluation | not run; no actual user api key was available here |
| recorded end-to-end browser demo | not recorded here |
| real-user business comparison | not collected |

the 40 passing tests are controlled software checks. backend route tests use
mock sdk replies, and the evaluation-runner smoke test uses a local mock http
server. none of those tests measures gemini recipe quality or real user benefit.

## issues addressed

- recipe count had become fixed at two. the form and backend now accept 1–3,
  build a separate response schema, and check the accepted count.
- common dietary words such as steak, sausages, and plural cheeses could pass
  earlier text checks. these cases and explicitly named plant alternatives
  now have regression tests. the list is still incomplete and heuristic.
- duplicate ingredient names with different dates depended on input order.
  ranking now uses the earliest upcoming valid date for each normalized name.
- documentation said ratings did not affect recommendations even though
  rating examples and preference tie-breaking were implemented. the docs
  now explain the actual behavior.
- old shopping selections could remain after a failed new request. the
  request now clears them, and purchased checks follow the current items.

## still needed on the team's computer

run the build, lint, and actual app with its installed dependencies. then
use [the evaluation command](evaluation.md), review the recipes, and save the
real result folder. record a live input-to-output demo and finish the final
report/video using those results. failed and empty requests belong in the
evidence too.
