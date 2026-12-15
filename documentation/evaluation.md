# evaluation

phase 3 needs evidence of how the system works. passing code tests is useful,
but it does not show that generated recipes are good or that users save money.

## completed run

we completed the fixed set on december 13, 2026: nine generation requests and
three invalid-input checks. the run produced 12 recipes across all eight
food-input cases. the non-food case correctly returned none.

read the [completed results and limitations](phase3-evaluation-results.md).
the recorded evidence includes the [automatic summary](../evaluation/results/2026-12-13T11-09-56Z/summary.md),
[exact inputs and outputs](../evaluation/results/2026-12-13T11-09-56Z/results.json),
and [original manual review template](../evaluation/results/2026-12-13T11-09-56Z/manual-review.csv).
the original generated template remains blank. the completed review is saved
separately in the [recipe text review](recipe-review.md) and
[review table pdf](../evaluation/results/2026-12-13T11-09-56Z/recipe-review.pdf).
francisco sesmas reviewed the criteria and confirmed all 12 ai-assisted
judgments on december 14, 2026. this was one person's text review, not an
independent user study or cooking test.

the commands below explain how to repeat the checks. model outputs and timing
can change between runs.

## 1. run the offline checks

from the backend folder:

```powershell
npm.cmd test
```

from the frontend folder:

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run lint
```

from the main project folder, check the evaluation tool itself:

```powershell
node --test evaluation/runner.test.cjs
```

the backend tests use fixed examples and mock model replies. they cover
filtering, count limits, ranking, duplicate dates, input validation, and api
failures. frontend tests cover response checks, saved meals, rating history,
and the combined shopping list. these are software checks, not live ai results.

## 2. collect real recipe results

start the backend using your own key as explained in [setup](../API_KEY_SETUP_RUN.md).
leave it running. open another terminal in the backend folder:

```powershell
npm.cmd run evaluate
```

the fixed set in `evaluation/cases.json` makes up to **nine model requests**
and three invalid-input checks. requests run one at a time. quota limits or
account charges may apply. the tool stops on a quota error and records what
was skipped. it does not retry failed requests.

to try only one case first:

```powershell
npm.cmd run evaluate -- --case vegan
```

to repeat the full set three times:

```powershell
npm.cmd run evaluate -- --repeat 3
```

the output folder is printed when the run finishes. it is under
`evaluation/results/` and contains:

| file | contents |
| --- | --- |
| `results.json` | exact submitted test inputs, returned recipes/errors, model name, latency, filter counts, and token usage when available |
| `summary.md` | automatic measurements from those requests |
| `manual-review.csv` | blank fields for a person to review the actual recipes |

the cases cover everyday ingredients, vegetarian/vegan requests, a short time
limit, sparse ingredients, expiration dates, ratings on/off, non-food input,
and invalid count/date/empty input. relative dates are resolved and saved as
actual dates, so later readers can see precisely what was submitted.

## 3. explain the measurements

- **api success rate:** generation requests with http 200 and valid response
  fields/settings divided by all attempted generation requests.
- **nonempty rate:** successful generation requests returning at least one
  recipe divided by all attempted generation requests. failures remain in the denominator.
- **latency:** median and maximum elapsed time for generation attempts,
  including failed attempts. these are request times, not cooking times.
- **matched ingredient share:** matched names divided by matched plus missing
  names, averaged across recipes from successful responses. quantities are not measured.
- **rejections:** generated and removed recipe counts reported by the backend.
  each rejected recipe is counted once: time, then diet, then inventory.

invalid-input cases have their own count and do not inflate the generation
success rate. report attempted versus planned requests when a run stops early.
with small samples, show counts alongside percentages.

## 4. review quality and limitations

for a new run, read every returned recipe and fill in `manual-review.csv`. check dietary
conflicts, matched/missing ingredient labels, clear steps, and whether the
time estimate seems plausible. name the reviewer and explain their criteria
in the presentation. a plausibility review is not measured cooking time.

for the non-food case, inspect any returned recipe as a failure of food-input
handling even if the automatic response checks pass. automatic checks cannot
decide every question about ingredient meaning, hidden components, or safety.

compare ratings-on and ratings-off examples cautiously: different generations
can vary for reasons other than feedback. fixed ranking tests show the
algorithm's behavior; a small pair of live outputs cannot prove improved taste.

show an actual failure or empty result, not only the best example. include
rejected counts so zero displayed conflicts is not mistaken for zero model errors.
these tests do not establish allergy safety, real grocery savings, or less food waste.

## current verification record

see [verification notes](verification.md) for the checks run while preparing
the update and the later checks on the team's windows installation. the live
evaluation is complete for the recorded small set; a real-user business
comparison has not been collected. use the recorded measurements and their
limits when discussing performance in the final video.
