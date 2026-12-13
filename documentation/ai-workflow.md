# ai workflow

## model and our contribution

we use the google gemini api through `@google/genai` and
`ai.models.generateContent`. the default model name in the source is
`gemini-3.5-flash-lite`. `GEMINI_MODEL` can override it; availability depends
on the configured google project. the app needs `GEMINI_API_KEY` in the
backend environment.

gemini is a pretrained model. we did not train it or collect a recipe
training dataset. our work is the interface, prompt construction, input and
response checks, ingredient comparison, ranking, ratings, shopping list,
and evaluation.

## inputs and outputs

`POST /api/recipes` accepts these fields:

| field | value |
| --- | --- |
| `ingredients` | 1 to 50 objects with a `name` and optional `expiresOn` date in `YYYY-MM-DD` format |
| `recipeCount` | whole number from 1 to 3; default 2 |
| `diet` | `none`, `vegetarian`, or `vegan`; default `none` |
| `maxCookingTime` | whole number from 5 to 180 minutes, or `null` for no time limit |
| `ratingHistory` | up to 10 rated-meal examples; an empty list disables rating examples |

each generated recipe must contain `name`, `ingredients`, `cookingTime`,
and `instructions`. the backend adds `matchedIngredients`,
`missingIngredients`, `preferenceScore`, and `preferenceNote`.
the response also includes the model name, accepted filters,
personalization status, and filter counts for evaluation.

`GET /api/health` shows whether the backend is running and whether a key is
configured. it does not make a gemini request.

## prompt and checks

the full prompt is visible in `backend/server.js`. it asks gemini to use
available ingredients, respect diet and total-time settings, use at most
two additional ingredients, list seasonings, and give clear steps with
quantities. dates are ranking hints. ingredient and rated-meal data should
be treated as data rather than instructions.

when enabled, saved ratings ask the model to favor dishes similar to
higher-rated meals and vary away from lower-rated ones. the frontend sends
meal names, ingredient names, and ratings rather than complete saved recipes.
neutral 3-star ratings are excluded from these examples.

the json schema controls response structure. our backend also checks actual
field values. it removes recipes in this order: over the estimated time
limit, failing dietary text checks, then failing inventory checks. inventory
checks require at least one matched ingredient and at most two missing ones.
filter counts use this order so one rejected recipe is counted once.

## ranking

1. **expiration priority:** each matched ingredient dated today through seven
   days away adds `8 - daysUntilExpiry` points. duplicate names and aliases use
   the earliest upcoming date. past dates receive no boost.
2. **missing ingredients:** tied recipes with fewer missing items appear first.
3. **rating preference:** remaining ties use the higher ingredient preference score.

for ratings, the weight is `(rating - 3) / 2`. shared ingredient names provide
weak positive or negative evidence, and common staples such as salt and
water are ignored. evidence for an ingredient is divided by its count plus
one, which reduces the effect of a single meal. the recipe score averages
its ingredient scores with nonzero evidence. a dish rating does not prove
the user likes or dislikes every ingredient in it.

## limits

the requested count is an upper limit. the model or filters may return fewer
recipes, including none. json validation does not prove that a recipe will
taste good, that its quantities are right, or that the cooking time is accurate.
ingredient matching recognizes only the aliases listed in the code.
dietary checks are text rules, not allergy checks or product certification.
neither dates nor rating scores establish food safety.

timeouts, quota limits, unavailable models, malformed responses, and other api
failures produce messages instead of sample recipes. no results, user time
savings, or food-waste reductions should be claimed without recorded evidence.
see [evaluation](evaluation.md) for the method and results.
