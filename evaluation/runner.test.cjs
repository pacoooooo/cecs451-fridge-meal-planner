const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { datedInput, inspectResponse, summarize, runEvaluation } = require("../backend/scripts/evaluate");

const input = { ingredients: [{ name: "rice" }], recipeCount: 1, diet: "none", maxCookingTime: 15 };
const recipe = { name: "rice bowl", ingredients: ["rice", "salt"], cookingTime: 10,
  instructions: ["warm the rice and season."], matchedIngredients: ["rice"], missingIngredients: ["salt"] };
function reply(recipes = [recipe])
{
  return { recipes, model: "mock-model", filters: { recipeCount: 1, diet: "none", maxCookingTime: 15 },
    evaluation: { generatedCount: recipes.length, returnedCount: recipes.length,
      rejectedByTime: 0, rejectedByDiet: 0, rejectedByInventory: 0 } };
}

test("relative expiration dates cross calendar years and leave source cases unchanged", () =>
{
  const source = { ingredients: [{ name: "rice", expiresInDays: 1 }] };
  assert.equal(datedInput(source, new Date(2026, 11, 31, 12)).ingredients[0].expiresOn, "2027-01-01");
  assert.equal(source.ingredients[0].expiresOn, undefined);
});

test("automatic checks reject over-limit recipes and inconsistent filtering counts", () =>
{
  assert.deepEqual(inspectResponse(reply(), input), []);
  const invalid = reply([{ ...recipe, cookingTime: 16 }]);
  invalid.evaluation.generatedCount = 4;
  invalid.filters.recipeCount = 2;
  const issues = inspectResponse(invalid, input);
  assert.ok(issues.includes("displayed time estimate exceeded the limit"));
  assert.ok(issues.includes("filtering counts do not add up"));
  assert.ok(issues.includes("accepted settings do not match the request"));
});

test("generation denominators include failures and empty results, but exclude deliberate invalid inputs", () =>
{
  const runs = [
    { expectedStatus: 200, status: 200, elapsedMs: 100, issues: [], body: reply() },
    { expectedStatus: 200, status: 200, elapsedMs: 200, issues: [], body: reply([]) },
    { expectedStatus: 200, status: 503, elapsedMs: 300, issues: [], body: {} },
    { expectedStatus: 400, status: 400, elapsedMs: 5, issues: [], body: {} }
  ];
  const result = summarize(runs);
  assert.equal(result.apiSuccessRate, 2 / 3);
  assert.equal(result.nonemptyRate, 1 / 3);
  assert.equal(result.medianGenerationLatencyMs, 200);
  assert.equal(result.expectedInvalidInputRejections, 1);
  assert.equal(result.meanMatchedIngredientShare, 0.5);
});

test("http smoke test records actual replies, leaves human review blank, and stops at quota errors", async () =>
{
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "meal-evaluation-test-"));
  const server = http.createServer(async function (request, response)
  {
    response.setHeader("Content-Type", "application/json");
    if (request.url === "/api/health")
    {
      response.end(JSON.stringify({ apiKeyConfigured: true, model: "mock-model" }));
      return;
    }
    let text = "";
    for await (const part of request) text += part;
    const body = JSON.parse(text);
    if (body.recipeCount === 4)
    {
      response.writeHead(400);
      response.end(JSON.stringify({ error: "invalid count" }));
    }
    else if (body.ingredients[0].name === "quota")
    {
      response.writeHead(429);
      response.end(JSON.stringify({ error: "quota reached" }));
    }
    else response.end(JSON.stringify(reply()));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try
  {
    const cases = [
      { id: "ok", expectedStatus: 200, input },
      { id: "bad-count", expectedStatus: 400, input: { ...input, recipeCount: 4 } },
      { id: "quota", expectedStatus: 200, input: { ...input, ingredients: [{ name: "quota" }] } },
      { id: "skipped", expectedStatus: 200, input }
    ];
    const result = await runEvaluation({ url: "http://127.0.0.1:" + server.address().port,
      cases, repeat: 1, outputDirectory: directory });
    assert.equal(result.runs.length, 3);
    assert.equal(result.summary.generationAttempts, 2);
    assert.equal(result.summary.failedChecks, 1);
    assert.match(result.stoppedReason, /quota/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(directory, "results.json"), "utf8")).model, "mock-model");
    const csv = fs.readFileSync(path.join(directory, "manual-review.csv"), "utf8");
    assert.match(csv, /"ok","1","rice bowl","","","","",""/);
  }
  finally
  {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
