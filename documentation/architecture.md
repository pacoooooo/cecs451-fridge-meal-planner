# system architecture

## overview

our app has three main parts: a react frontend, a node.js and express
backend, and the google gemini api. the frontend is the page the user sees.
the backend handles recipe requests and checks results. gemini generates
recipe ideas from the ingredients and preferences.

## how the parts work together

![system architecture diagram](diagramv2.png)

1. the user enters ingredients, optional expiration dates, a recipe count,
   a time limit, and a dietary preference.
2. the frontend sends the settings to `POST /api/recipes`. if enabled,
   it also sends examples from up to 10 saved, non-neutral ratings.
3. the backend checks the input and creates a prompt and recipe json schema.
4. gemini returns recipe names, ingredients, estimated times, and instructions.
5. the backend checks the response, applies time and dietary checks, and
   requires at least one matched ingredient and no more than two missing items.
6. recipes are ranked by expiration priority, then fewer missing ingredients,
   then the preference score from ratings. the frontend displays the results.
7. the user can rate and save a meal in the browser or select generated meals
   to combine their missing ingredients into a shopping list.

## main files

| file | purpose |
| --- | --- |
| `frontend/src/App.jsx` | handles the form, recipe cards, ratings, and browser storage |
| `frontend/src/App.css` | controls the page layout and appearance |
| `frontend/src/mealHelpers.js` | prepares rating examples and combines shopping-list items |
| `backend/server.js` | validates requests, calls gemini, and returns results or errors |
| `backend/recipeRules.js` | applies dietary checks, expiration priority, filtering, and ranking |
| `backend/ingredientMatching.js` | compares ingredient names using a small alias list |
| `backend/preferences.js` | builds ingredient preference scores from meal ratings |

## data and storage

ingredients and dates come from the user. recipes come from gemini. our
matching and ranking rules are stored in code; there is no separate recipe
dataset or trained model created by the team.

saved recipes and ratings use browser storage on the current device.
clearing browser data removes them. shopping selections last for the current
page session and are reset when a new recipe request starts.

the backend reads `GEMINI_API_KEY` from `backend/.env`. the browser does not
receive the key. ingredient data and, when enabled, rating examples are sent
to google. the frontend runs at `http://localhost:5173`, and the backend runs
at `http://localhost:3001`.

## design choices and limits

keeping the backend separate lets us handle the api key and recipe checks
in one place. small helper files keep the rules easier to read and test.
the app does not need an account or shared database for this prototype.

expiration priority gives more weight to matched ingredients dated from
today through the next seven days. it does not judge food safety.
dietary checks use known text patterns and can miss ingredients or reject
suitable meals. cooking times are ai estimates. saved ratings guide the
prompt and break ranking ties; they do not override the other checks.

see [ai workflow](ai-workflow.md) for the exact inputs and ranking rules,
[evaluation](evaluation.md) for the testing commands, and
[completed evaluation results](phase3-evaluation-results.md) for recorded evidence.
