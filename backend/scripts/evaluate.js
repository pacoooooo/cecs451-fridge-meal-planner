const fs = require("node:fs");
const path = require("node:path");

function datedInput(input, today = new Date())
{
  const result = structuredClone(input);
  result.ingredients = result.ingredients.map(function (item)
  {
    if (!Number.isInteger(item.expiresInDays)) return item;
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + item.expiresInDays);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return { name: item.name, expiresOn: date.getFullYear() + "-" + month + "-" + day };
  });
  return result;
}

function isTextList(value)
{
  return Array.isArray(value) && value.every((item) =>
    typeof item === "string" && item.trim().length > 0);
}

function inspectResponse(body, input)
{
  const issues = [];
  if (!body || !Array.isArray(body.recipes)) return ["missing recipe array"];
  const requestedCount = input.recipeCount ?? 2;
  if (body.recipes.length > requestedCount) issues.push("recipe count exceeded");
  if (body.filters?.recipeCount !== requestedCount ||
      body.filters?.diet !== (input.diet ?? "none") ||
      body.filters?.maxCookingTime !== (input.maxCookingTime ?? null))
  {
    issues.push("accepted settings do not match the request");
  }

  for (const recipe of body.recipes)
  {
    if (!recipe || typeof recipe.name !== "string" || !recipe.name.trim() ||
        !isTextList(recipe.ingredients) || recipe.ingredients.length === 0 ||
        !isTextList(recipe.instructions) || recipe.instructions.length === 0 ||
        !isTextList(recipe.matchedIngredients) || !isTextList(recipe.missingIngredients) ||
        !Number.isInteger(recipe.cookingTime) || recipe.cookingTime <= 0)
    {
      issues.push("invalid recipe fields");
      continue;
    }
    if (input.maxCookingTime != null && recipe.cookingTime > input.maxCookingTime)
    {
      issues.push("displayed time estimate exceeded the limit");
    }
    if (recipe.missingIngredients.length > 2) issues.push("more than two missing ingredients");
    if (recipe.matchedIngredients.length === 0) issues.push("no matched ingredients");
  }

  const counts = body.evaluation;
  const names = ["generatedCount", "returnedCount", "rejectedByTime", "rejectedByDiet", "rejectedByInventory"];
  if (!counts || !names.every((name) => Number.isInteger(counts[name]) && counts[name] >= 0))
  {
    issues.push("missing or invalid filtering counts");
  }
  else if (counts.returnedCount !== body.recipes.length ||
           counts.generatedCount !== counts.returnedCount + counts.rejectedByTime +
             counts.rejectedByDiet + counts.rejectedByInventory)
  {
    issues.push("filtering counts do not add up");
  }
  return issues;
}

function summarize(runs)
{
  const generation = runs.filter((run) => run.expectedStatus === 200);
  const successful = generation.filter((run) => run.status === 200 && run.issues.length === 0);
  const nonempty = successful.filter((run) => run.body.recipes.length > 0);
  const times = generation.map((run) => run.elapsedMs).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const median = times.length === 0 ? null : times.length % 2
    ? times[middle] : (times[middle - 1] + times[middle]) / 2;
  const recipes = successful.flatMap((run) => run.body.recipes);
  const shares = recipes.map((recipe) => recipe.matchedIngredients.length /
    (recipe.matchedIngredients.length + recipe.missingIngredients.length));

  return {
    attemptedRequests: runs.length,
    generationAttempts: generation.length,
    successfulGenerationResponses: successful.length,
    nonemptyGenerationResponses: nonempty.length,
    apiSuccessRate: generation.length ? successful.length / generation.length : null,
    nonemptyRate: generation.length ? nonempty.length / generation.length : null,
    expectedInvalidInputRejections: runs.filter((run) => run.expectedStatus === 400 && run.status === 400).length,
    failedChecks: runs.filter((run) => run.status !== run.expectedStatus || run.issues.length > 0).length,
    medianGenerationLatencyMs: median,
    maxGenerationLatencyMs: times.length ? times[times.length - 1] : null,
    returnedRecipes: recipes.length,
    meanMatchedIngredientShare: shares.length ? shares.reduce((sum, value) => sum + value, 0) / shares.length : null,
    reportedGeneratedRecipes: successful.reduce((sum, run) => sum + run.body.evaluation.generatedCount, 0),
    reportedRejectedRecipes: successful.reduce((sum, run) => sum + run.body.evaluation.generatedCount - run.body.evaluation.returnedCount, 0)
  };
}

function csvCell(value)
{
  return '"' + String(value ?? "").replaceAll('"', '""') + '"';
}

function writeReports(directory, report)
{
  fs.mkdirSync(directory, { recursive: true });
  const csv = [["case", "repeat", "recipe", "diet_ok", "ingredient_matching_ok", "steps_clear_1_to_5", "time_plausible", "notes"]];
  for (const run of report.runs)
  {
    for (const recipe of Array.isArray(run.body?.recipes) ? run.body.recipes : [])
    {
      csv.push([run.id, run.repeat, recipe.name, "", "", "", "", ""]);
    }
  }
  const summary = summarize(report.runs);
  report.summary = summary;
  fs.writeFileSync(path.join(directory, "results.json"), JSON.stringify(report, null, 2) + "\n");
  fs.writeFileSync(path.join(directory, "manual-review.csv"), csv.map((row) => row.map(csvCell).join(",")).join("\n") + "\n");
  const rows = Object.entries(summary).map(([name, value]) => "| " + name + " | " + (value ?? "not measured") + " |");
  const text = [
    "# evaluation run", "", "started: " + report.startedAt,
    "model reported by health: " + report.model,
    "planned requests: " + report.plannedRequests,
    "stopped early: " + (report.stoppedReason || "no"), "",
    "| metric | value |", "| --- | --- |", ...rows, "",
    "latency includes the whole local backend request, including any failed generation attempt.",
    "rates are fractions; multiply by 100 for percentages. empty lists can be valid responses.",
    "these automatic checks measure response consistency, not recipe quality or allergy safety.",
    "complete manual-review.csv after reading the actual recipes in results.json.",
    "a high ingredient-match share does not prove groceries, money, or time were saved.", ""
  ].join("\n");
  fs.writeFileSync(path.join(directory, "summary.md"), text);
  return summary;
}

async function runEvaluation(options)
{
  const baseUrl = options.url.replace(/\/$/, "");
  const healthResponse = await fetch(baseUrl + "/api/health", { signal: AbortSignal.timeout(5000) });
  if (!healthResponse.ok) throw new Error("the backend health check failed");
  const health = await healthResponse.json();
  if (!health.apiKeyConfigured && options.cases.some((testCase) => testCase.expectedStatus === 200))
  {
    throw new Error("add your own key to backend/.env and restart the backend first");
  }
  const report = {
    startedAt: new Date().toISOString(),
    model: health.model,
    plannedRequests: options.cases.length * options.repeat,
    stoppedReason: null,
    runs: []
  };

  // send requests one at a time and keep failures in the evidence
  runsLoop: for (let repeat = 1; repeat <= options.repeat; repeat++)
  {
    for (const testCase of options.cases)
    {
      const input = datedInput(testCase.input);
      const started = performance.now();
      const run = { id: testCase.id, purpose: testCase.purpose, repeat,
        expectedStatus: testCase.expectedStatus, input, status: null, body: null, issues: [] };
      try
      {
        const response = await fetch(baseUrl + "/api/recipes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          signal: AbortSignal.timeout(65000)
        });
        run.status = response.status;
        run.body = await response.json();
        if (run.status === 200) run.issues = inspectResponse(run.body, input);
      }
      catch (error)
      {
        run.error = error.name === "TimeoutError" ? "request timed out" : "request failed: " + error.name;
        run.issues.push(run.error);
      }
      run.elapsedMs = Math.round(performance.now() - started);
      report.runs.push(run);
      options.log?.(run.id + ": http " + run.status + ", " + run.elapsedMs + " ms");
      if (run.status === 429) report.stoppedReason = "quota limit reached; remaining requests were skipped";
      writeReports(options.outputDirectory, report);
      if (report.stoppedReason) break runsLoop;
    }
  }
  return report;
}

async function main()
{
  const args = process.argv.slice(2);
  if (args.includes("--help"))
  {
    console.log("usage: npm run evaluate -- [--repeat 1] [--case vegan,short-time] [--url http://localhost:3001] [--output folder]");
    console.log("the full set makes up to nine real model requests per repeat and three input checks; quota or charges may apply.");
    return;
  }
  const settings = { "--repeat": "1", "--url": "http://localhost:3001", "--case": "", "--output": "" };
  for (let index = 0; index < args.length; index += 2)
  {
    if (!Object.hasOwn(settings, args[index]) || !args[index + 1]) throw new Error("unknown or missing option; use --help");
    settings[args[index]] = args[index + 1];
  }
  const repeat = Number(settings["--repeat"]);
  if (!Number.isInteger(repeat) || repeat < 1 || repeat > 5) throw new Error("repeat must be 1 to 5");
  let cases = JSON.parse(fs.readFileSync(path.join(__dirname, "../../evaluation/cases.json"), "utf8"));
  if (settings["--case"])
  {
    const selected = settings["--case"].split(",");
    if (selected.some((id) => !cases.some((testCase) => testCase.id === id))) throw new Error("unknown case name");
    cases = cases.filter((testCase) => selected.includes(testCase.id));
  }
  const stamp = new Date().toISOString().replaceAll(":", "-").replace(/\.\d+Z$/, "Z");
  const outputDirectory = settings["--output"] ? path.resolve(settings["--output"])
    : path.join(__dirname, "../../evaluation/results", stamp);
  const report = await runEvaluation({ url: settings["--url"], cases, repeat, outputDirectory, log: console.log });
  console.log("saved evaluation files: " + outputDirectory);
  if (report.summary.failedChecks > 0 || report.stoppedReason) process.exitCode = 1;
}

if (require.main === module)
{
  main().catch(function (error)
  {
    console.error("evaluation stopped: " + error.message);
    process.exitCode = 1;
  });
}

module.exports = { datedInput, inspectResponse, summarize, runEvaluation };
