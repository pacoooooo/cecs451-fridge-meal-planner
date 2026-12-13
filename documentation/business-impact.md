# business impact and scalability

## target user and problem

our first target user is a budget-conscious home cook with limited cooking
experience. they have ingredients at home but need help choosing a meal,
working out what is missing, and using ingredients before they are forgotten.

usda estimates that 31% of food available at the retail and
consumer levels went uneaten in **2010**, about 133 billion pounds [1]. this
is background evidence, not a measurement of our users or our app's impact.

## existing products and our position

| product | relevant features described by its provider | what this means for our project |
| --- | --- | --- |
| supercook | finds recipes using ingredients entered into a pantry [2] | ingredient-based recipe discovery already exists |
| samsung food+ | personalized recipes, shopping lists, and food-list search that prioritizes ingredients expiring soon [3] | expiration priority and ai personalization are also existing features |
| our prototype | generated recipes, matched and missing ingredients, date-based ranking, rating examples, and a combined shopping list | we can demonstrate a small, explainable workflow, but have not established a unique market gap |

our possible focus is a simple workflow for inexperienced cooks, with visible
reasons for recipe order and clear missing ingredients. this is a hypothesis
to test with users. we have not shown that people prefer our app to these
products or would pay for it.

## value we can demonstrate

the prototype can show which listed ingredients match, which additional
items are needed, and how dates and ratings affect recommendations. saved
meals let users keep recipes they rated in the same browser. the shopping
list combines missing ingredient names from selected meals.

these are implemented behaviors. reduced grocery spending, less food waste,
faster decisions, repeat use, and customer demand remain unmeasured benefits.
ingredient counts are not the same as grocery cost, ingredient quantities,
or the amount of food actually used.

## small user comparison

before claiming business impact, run a small comparison with 3–5 volunteers:

1. give each person two similar ingredient lists and the same diet/time
   constraints. ask them to choose one meal they would actually consider making.
2. use ordinary recipe searching for one task and our app for the other.
   alternate which method comes first to reduce practice effects.
3. record time until a meal is chosen, additional ingredient names needed,
   clarity from 1–5, and whether they would use the app again. include people
   who cannot find an acceptable meal and record errors or waiting time.
4. report every observation, the small sample size, and differences between
   the tasks. do not claim statistical proof from this convenience sample.

| result to collect | ordinary search | our app |
| --- | --- | --- |
| number of completed tasks | not collected | not collected |
| median decision time | not collected | not collected |
| median additional ingredient count | not collected | not collected |
| median clarity rating, 1–5 | not collected | not collected |
| failed or abandoned tasks | not collected | not collected |

record willingness to use again as a count with its denominator. a claim
about reduced food waste would need a longer household study tracking what
was discarded; this short task cannot establish that result.

## cost and business model

a possible model is a limited free allowance with an optional paid plan.
this is a proposal, not a working payment system or validated revenue model.
free competing products and manual ingredient entry may make adoption difficult.
other barriers include slow requests, inaccurate recipes, privacy concerns,
and limited dietary checks that cannot establish allergy safety.

google's standard paid pricing for `gemini-3.5-flash-lite` lists $0.30 per
million input tokens and $2.50 per million output tokens, including thinking
tokens [4]. verify the selected model, account tier, and current rates before
using these figures in a budget.

`model cost = input tokens / 1,000,000 × input rate + output tokens / 1,000,000 × output rate`

for illustration, **assuming** 2,000 billed input tokens and 1,000 billed
output tokens, one request would cost about $0.0031. **assuming** 1,000 users
make 20 requests each per month, model cost would be about $62 per month.
these are planning assumptions, not measured usage or a bill. hosting,
support, failed/repeated requests, and other costs are additional.

## scaling limits and next steps

the current application makes one model request for each generation. api
quotas, provider availability, and response time would limit a public service.
browser storage keeps saved meals on one browser/device; there is no account
sync or shared household storage.

before wider use, we would add request limits, usage monitoring, and load
testing. cached results would need to match ingredients, current dates,
diet/time/count settings, and rating preferences, then pass the current
checks again. private rating histories should not be shared between users.
users can turn rating-based recommendations off before sending a request.

we should improve reliability and test demand before promising savings or
paid features.

## references

1. [usda economic research service: food loss](https://ers.usda.gov/data-products/food-availability-per-capita-data-system/food-loss)
2. [supercook: recipe by ingredient](https://www.supercook.com/ios/)
3. [samsung food+](https://samsungfood.com/food-plus/)
4. [google gemini api pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)

sources checked december 12, 2026. product and pricing details can change.
