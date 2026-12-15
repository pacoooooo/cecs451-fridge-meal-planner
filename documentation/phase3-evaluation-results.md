# phase 3 evaluation results

## what we tested

we ran the fixed evaluation set once on december 13, 2026. the recorded model
was `gemini-3.5-flash-lite`. the set contained nine generation requests and
three invalid-input checks. it produced 12 recipes across eight requests.
the non-food request correctly returned an empty list.

the source evidence includes the
[automatic summary](../evaluation/results/2026-12-13T11-09-56Z/summary.md),
[exact inputs and outputs](../evaluation/results/2026-12-13T11-09-56Z/results.json),
and [manual review sheet](../evaluation/results/2026-12-13T11-09-56Z/manual-review.csv).
this summary uses the full run, not the earlier single-case test or browser example.

## measured results

| measure | result |
| --- | --- |
| requests completed | 12 of 12 |
| generation responses passing the automatic checks | 9 of 9 |
| food-input requests returning at least one recipe | 8 of 8 |
| non-food request | 1 empty response, as expected |
| invalid count, invalid date, and empty input | all 3 rejected with http 400 |
| median generation request time | 1.106 seconds |
| slowest generation request | 1.372 seconds |
| returned recipes | 12 |
| average matched ingredient share per recipe | 91.8% |
| displayed estimates exceeding their selected limit | 0 of 12 recipes |
| requests returning more than the selected maximum | 0 of 9 requests |
| recipes with more than two missing ingredients | 0 of 12 |
| generated recipes removed by the backend | 0 of 12 |

generation request times exclude the three deliberate invalid-input checks.
all automatic checks passed. this measures response consistency, not 100%
recipe accuracy or guaranteed dietary safety.

the average matched ingredient share means the average of each recipe's
matched names divided by its total listed ingredient names. it does not
measure quantities, money saved, or food waste reduced. the ingredient lists
contained 57 names in total: 53 matched and 4 missing. this pooled count is
different from averaging the 12 individual recipe shares.

## results by case

| case | http status | recipes returned / requested maximum | request time |
| --- | ---: | ---: | ---: |
| everyday | 200 | 2 / 2 | 1.138 s |
| vegetarian | 200 | 1 / 2 | 1.018 s |
| vegan | 200 | 1 / 2 | 0.911 s |
| short time | 200 | 1 / 1 | 0.954 s |
| sparse ingredients | 200 | 1 / 1 | 1.276 s |
| expiration priority | 200 | 2 / 3 | 1.308 s |
| ratings off | 200 | 2 / 2 | 1.106 s |
| ratings on | 200 | 2 / 2 | 1.372 s |
| non-food | 200 | 0 / 1 | 0.565 s |
| invalid count | 400 | not applicable | 0.002 s |
| invalid date | 400 | not applicable | 0.002 s |
| empty input | 400 | not applicable | 0.002 s |

the recipe count is an upper limit. returning fewer recipes is allowed.
the overall nonempty rate is 8/9, or 88.9%, because it includes the non-food
case, where an empty response was the expected result.

## review of the recipe text

the following observations first came from an ai-assisted inspection of the
saved inputs and outputs. on december 14, 2026, francisco sesmas reviewed the
criteria and all 12 judgments and confirmed that they were accurate. the
[completed text review](recipe-review.md) and
[review table pdf](../evaluation/results/2026-12-13T11-09-56Z/recipe-review.pdf)
record that verification. this is a human-verified ai-assisted review, not
a cooking test or an independent user study.

all 12 matched/missing ingredient lists agreed with the supplied inventory
when checking the listed names. the three vegetarian outputs and six vegan
outputs had no obvious conflicting named foods in their ingredient lists
or steps. this small set does not test every ingredient or packaged product.

we found several limitations:

- **total time:** the short-time fried rice reports five minutes in total,
  but its last step alone says to cook for five minutes after earlier heating
  and preparation. the estimate does not clearly allow for all the steps.
- **ingredient form:** four chickpea recipes assume ready-to-use chickpeas,
  while the input only says `chickpeas`. the recipes should clarify the
  assumed preparation state, such as cooked or canned.
- **quantities:** both expiration-case recipes leave out useful amounts for
  major ingredients. other outputs also use vague amounts. the prompt asks
  for quantities, but the current response checks do not enforce completeness.
- **meal usefulness:** the sparse-input case returns sliced apple with
  cinnamon. that fits the available ingredient, but it is a snack and may
  not meet a user's expectation of a complete meal.

## what the ranking examples show

the expiration-case order agrees with the implemented urgency rule: the
first recipe scores 11 and the second scores 10 using the saved dates.
both recipes use spinach, the earliest-dated ingredient, so this is limited
evidence rather than a controlled comparison against recipes without it.

the ratings-on request used one five-star example and returned preference
scores of 0.5 for both recipes. the ratings-off scores were zero. however,
the paired outputs use the same ingredient sets, and the two ratings-on
scores are tied. this does not establish that personalization improved
recipe quality or changed the ordering.

no generated recipes were removed in this live run. the controlled software
tests demonstrate rejection behavior; this live batch does not show a
before/after improvement from filtering.

## limits and next improvements

this is one run of a small, team-created test set. it does not represent all
users, ingredients, api conditions, or model outputs. the original generated
manual-review csv remains blank; the separate completed review records
francisco sesmas's verification of the ai-assisted criteria and judgments.
the clarity scores originated in the ai-assisted draft and were confirmed
by one reviewer, so they are not independent user-study ratings. recipes were
not cooked or tasted, and no grocery savings, decision-time improvement, or
food-waste reduction was measured.

next improvements should clarify ingredient forms and quantities, improve
total-time estimates, repeat the evaluation, and collect real user feedback.
keep the raw results, including the empty response, alongside this summary.

## short paragraph for the report or presentation

we tested nine recipe-generation requests and three invalid-input cases.
all requests returned the expected status, and all eight food-input cases
returned recipes. the non-food case correctly returned none. across the 12
recipes, the average matched ingredient share was 91.8%, and median request
time was 1.106 seconds. all displayed time fields met the selected limits,
but text review found a five-minute recipe whose steps did not clearly fit
that total. we also found missing quantities and assumptions about prepared
ingredients. these results show that the basic workflow works on this small
test set, while recipe quality and real user benefits still need evaluation.
