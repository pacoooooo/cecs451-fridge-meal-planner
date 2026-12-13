# evaluation run

started: 2026-12-13T11:09:56.861Z
model reported by health: gemini-3.5-flash-lite
planned requests: 12
stopped early: no

| metric | value |
| --- | --- |
| attemptedRequests | 12 |
| generationAttempts | 9 |
| successfulGenerationResponses | 9 |
| nonemptyGenerationResponses | 8 |
| apiSuccessRate | 1 |
| nonemptyRate | 0.8888888888888888 |
| expectedInvalidInputRejections | 3 |
| failedChecks | 0 |
| medianGenerationLatencyMs | 1106 |
| maxGenerationLatencyMs | 1372 |
| returnedRecipes | 12 |
| meanMatchedIngredientShare | 0.9178571428571428 |
| reportedGeneratedRecipes | 12 |
| reportedRejectedRecipes | 0 |

latency includes the whole local backend request, including any failed generation attempt.
rates are fractions; multiply by 100 for percentages. empty lists can be valid responses.
these automatic checks measure response consistency, not recipe quality or allergy safety.
complete manual-review.csv after reading the actual recipes in results.json.
a high ingredient-match share does not prove groceries, money, or time were saved.
