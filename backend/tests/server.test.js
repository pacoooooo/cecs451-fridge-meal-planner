const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const backend = path.resolve(__dirname, "..");
const meal = {
  name: "rice bowl", ingredients: ["rice", "salt"], cookingTime: 10,
  instructions: ["warm the rice, add salt, and serve."]
};

// run the real route with a fake model so no key or internet is needed
function makeServer(hasKey = true)
{
  const routes = {};
  const middleware = [];
  const requests = [];
  const logs = [];
  let reply = {text:JSON.stringify({recipes:[meal]})};
  const app = {
    use(handler) { middleware.push(handler); },
    get(route,handler) { routes["GET " + route] = handler; },
    post(route,handler) { routes["POST " + route] = handler; },
    listen(port,handler) { handler(); }
  };
  const express = () => app;
  express.json = () => () => {};
  class MockGemini
  {
    constructor()
    {
      this.models = {
        generateContent: async function (request)
        {
          requests.push(request);
          if (reply instanceof Error) throw reply;
          return reply;
        }
      };
    }
  }
  const context = {
    require(name)
    {
      if (name === "express") return express;
      if (name === "cors") return () => () => {};
      if (name === "dotenv") return {config(){}};
      if (name === "@google/genai") return {GoogleGenAI:MockGemini};
      if (name.startsWith("./")) return require(path.join(backend,name));
      return require(name);
    },
    __dirname:backend,
    process:{env:hasKey ? {GEMINI_API_KEY:"offline-test-key"} : {}},
    console:{log(...values){logs.push(values);},error(...values){logs.push(values);}},
    AbortSignal
  };
  vm.runInNewContext(fs.readFileSync(path.join(backend,"server.js"),"utf8"),context);

  function response()
  {
    return {statusCode:200,status(value){this.statusCode=value;return this;},json(value){this.body=value;return this;}};
  }

  return {
    requests,
    logs,
    setReply(value) { reply = value; },
    async post(fields = {})
    {
      const result = response();
      await routes["POST /api/recipes"]({body:{ingredients:[{name:"rice",expiresOn:null}],...fields}},result);
      return result;
    },
    health()
    {
      const result = response();
      routes["GET /api/health"]({},result);
      return result;
    },
    parseError(type)
    {
      const result = response();
      middleware.find((handler) => handler.length === 4)({type},{},result,() => {});
      return result;
    }
  };
}

test("invalid controls, dates, and ratings are rejected before a model call", async function ()
{
  const server = makeServer();
  const invalid = [
    {recipeCount:0}, {recipeCount:4}, {recipeCount:1.5}, {recipeCount:"2"},
    {diet:"keto"}, {maxCookingTime:4}, {maxCookingTime:181},
    {ingredients:[]}, {ingredients:[{name:"rice",expiresOn:"2026-02-31"}]},
    {ratingHistory:[{name:"dish",ingredients:["rice"],rating:6}]}
  ];
  for (const input of invalid)
  {
    const result = await server.post(input);
    assert.equal(result.statusCode,400,JSON.stringify(input));
  }
  assert.equal(server.requests.length,0);
});

test("recipe count controls both prompt and schema without mutating earlier requests", async function ()
{
  const server = makeServer();
  const first = await server.post({recipeCount:1});
  const second = await server.post({recipeCount:3});
  const defaults = await server.post();
  assert.equal(first.body.filters.recipeCount,1);
  assert.equal(second.body.filters.recipeCount,3);
  assert.equal(defaults.body.filters.recipeCount,2);
  assert.equal(server.requests[0].config.responseJsonSchema.properties.recipes.maxItems,1);
  assert.equal(server.requests[1].config.responseJsonSchema.properties.recipes.maxItems,3);
  assert.equal(server.requests[2].config.responseJsonSchema.properties.recipes.maxItems,2);
  assert.match(server.requests[0].contents,/Suggest up to 1 realistic recipes/);
  assert.match(server.requests[1].contents,/Suggest up to 3 realistic recipes/);
});

test("too many model recipes and malformed recipe fields return a clear processing error", async function ()
{
  const server = makeServer();
  server.setReply({text:JSON.stringify({recipes:[meal,meal]})});
  assert.equal((await server.post({recipeCount:1})).statusCode,502);
  server.setReply({text:JSON.stringify({recipes:[{...meal,cookingTime:0}]})});
  assert.equal((await server.post()).statusCode,502);
  server.setReply({text:"invalid json"});
  assert.equal((await server.post()).body.code,"invalid_recipe_response");
});

test("route returns accepted filters and separate reasons for removed recipes", async function ()
{
  const server = makeServer();
  server.setReply({text:JSON.stringify({recipes:[
    {...meal,name:"too slow",cookingTime:30},
    {...meal,name:"steak rice",ingredients:["rice","steak"]},
    meal
  ]})});
  const result = await server.post({recipeCount:3,diet:"vegan",maxCookingTime:15});
  assert.equal(result.statusCode,200);
  assert.equal(result.body.filters.recipeCount,3);
  assert.equal(result.body.filters.diet,"vegan");
  assert.equal(result.body.filters.maxCookingTime,15);
  assert.deepEqual(result.body.evaluation,{generatedCount:3,returnedCount:1,rejectedByTime:1,rejectedByDiet:1,rejectedByInventory:0});
  assert.deepEqual(result.body.recipes[0].matchedIngredients,["rice"]);
  assert.deepEqual(result.body.recipes[0].missingIngredients,["salt"]);
});

test("all-filtered responses are successful empty results, not made-up replacement recipes", async function ()
{
  const server = makeServer();
  server.setReply({text:JSON.stringify({recipes:[{...meal,name:"steak rice",ingredients:["rice","steak"]}]})});
  const result = await server.post({diet:"vegan"});
  assert.equal(result.statusCode,200);
  assert.equal(result.body.recipes.length,0);
  assert.equal(result.body.evaluation.rejectedByDiet,1);
  assert.equal(server.requests.length,1);
  assert.match(result.body.message,/No recipes passed/);
});

test("usage includes only available nonnegative token counts", async function ()
{
  const server = makeServer();
  server.setReply({text:JSON.stringify({recipes:[meal]}),usageMetadata:{
    promptTokenCount:50,candidatesTokenCount:20,thoughtsTokenCount:-1,
    totalTokenCount:70,secret:"should not be copied"
  }});
  const result = await server.post();
  assert.equal(result.body.usage.promptTokenCount,50);
  assert.equal(result.body.usage.candidatesTokenCount,20);
  assert.equal(result.body.usage.totalTokenCount,70);
  assert.equal(result.body.usage.thoughtsTokenCount,undefined);
  assert.equal(result.body.usage.secret,undefined);
  server.setReply({text:JSON.stringify({recipes:[meal]})});
  assert.equal((await server.post()).body.usage,undefined);
});

test("missing key, quota, timeout, and provider failures keep useful error codes", async function ()
{
  const missing = makeServer(false);
  assert.equal((await missing.post()).body.code,"missing_api_key");
  assert.equal(missing.requests.length,0);
  const server = makeServer();
  for (const [status,expected,code] of [[429,429,"quota_limit"],[503,503,"service_unavailable"],[401,502,"access_rejected"]])
  {
    server.setReply(Object.assign(new Error("simulated provider failure"),{status}));
    const result = await server.post();
    assert.equal(result.statusCode,expected);
    assert.equal(result.body.code,code);
  }
  server.setReply(Object.assign(new Error("timed out"),{name:"APIConnectionTimeoutError"}));
  assert.equal((await server.post()).body.code,"request_timeout");
  assert.equal(JSON.stringify(server.logs).includes("offline-test-key"),false);
});

test("health and json middleware report setup status and malformed requests", function ()
{
  const server = makeServer(false);
  assert.equal(server.health().body.apiKeyConfigured,false);
  assert.equal(server.parseError("entity.parse.failed").statusCode,400);
  assert.equal(server.parseError("entity.too.large").statusCode,413);
});
