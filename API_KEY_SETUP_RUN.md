# setup and running the app

you need node.js and npm installed, a gemini api key for your google project,
and an internet connection. the commands below use windows powershell.
on macos or linux, use `npm` instead of `npm.cmd`.

## 1. set up your api key

open [google ai studio](https://aistudio.google.com/apikey), sign in, and
create an api key for your project. each teammate should use their own key.

inside the `backend` folder, copy the included template to `.env`:

```powershell
copy-item .env.example .env
```

open `.env` in your editor and replace the placeholder with your own key.
make sure the filename does not end with `.txt`:

```dotenv
GEMINI_API_KEY=your_key_here
```

the default model in the code is `gemini-3.5-flash-lite`. if that model is
not available to your project, set `GEMINI_MODEL` in the same `.env` file
to a model available to your project that supports structured json output.

keep `.env` private. share `.env.example` as the setup template, and check
github desktop before committing so your actual key is not included.

## 2. start the backend

open a terminal in the main project folder:

```powershell
cd backend
npm.cmd ci
npm.cmd start
```

leave this terminal running. open `http://localhost:3001/api/health` in
your browser. it should show a backend message, the model name, and
`apiKeyConfigured: true`. this checks key presence; it does not prove that
google accepts the key or that recipe generation will succeed.

## 3. start the frontend

open a second terminal in the main project folder:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

leave both terminals running and open `http://localhost:5173`.
the fixed port matches the backend's browser-access setting.

## 4. try a sample

1. add three separate ingredient rows: `eggs`, `spinach`, and `cheese`.
2. leave expiration dates blank, choose 1 recipe and a 15-minute limit,
   and choose no dietary restriction.
3. click **generate recipes**. a returned recipe should show its matched
   and missing ingredients. the result may contain fewer recipes or be empty
   if the generated recipes fail the checks.
4. give a recipe 4 or 5 stars to save it. refresh the page and open saved meals
   to check that the browser kept it.
5. enable the ratings option and generate again to send rating examples.
   a 3-star rating is neutral and is not sent as a preference example.
6. choose a generated meal for the shopping list to see its missing items.

recipe names and instructions vary between calls. these steps reproduce
the workflow, not one guaranteed recipe. see the
[evaluation guide](documentation/evaluation.md) for recorded tests.

## checks and troubleshooting

open another terminal for checks. run backend tests from the `backend` folder:

```powershell
npm.cmd test
```

check the frontend from the `frontend` folder:

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run lint
```

if packages fail to install, check the terminal's registry or network error.
if the page cannot reach the backend, check that it is running on port 3001.
quota, access, model, and timeout errors are reported on the page; the backend
terminal also shows limited error details. do not paste an api key into a
screenshot or error report. use **ctrl+c** in each terminal to stop the app.
