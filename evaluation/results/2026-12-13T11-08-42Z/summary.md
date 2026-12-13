# evaluation run

started: 2026-12-13T11:08:42.630Z
model reported by health: gemini-3.5-flash-lite
planned requests: 1
stopped early: no

| metric | value |
| --- | --- |
| attemptedRequests | 1 |
| generationAttempts | 1 |
| successfulGenerationResponses | 1 |
| nonemptyGenerationResponses | 1 |
| apiSuccessRate | 1 |
| nonemptyRate | 1 |
| expectedInvalidInputRejections | 0 |
| failedChecks | 0 |
| medianGenerationLatencyMs | 1486 |
| maxGenerationLatencyMs | 1486 |
| returnedRecipes | 2 |
| meanMatchedIngredientShare | 1 |
| reportedGeneratedRecipes | 2 |
| reportedRejectedRecipes | 0 |

latency includes the whole local backend request, including any failed generation attempt.
rates are fractions; multiply by 100 for percentages. empty lists can be valid responses.
these automatic checks measure response consistency, not recipe quality or allergy safety.
complete manual-review.csv after reading the actual recipes in results.json.
a high ingredient-match share does not prove groceries, money, or time were saved.
