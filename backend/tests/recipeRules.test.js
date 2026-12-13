const test = require("node:test");
const assert = require("node:assert/strict");
const { fitsDiet, expirationPriority, filterAndRankRecipes } = require("../recipeRules");

function recipe(name, ingredients, cookingTime = 10)
{
  return { name, ingredients, cookingTime, instructions: ["prepare the ingredients and serve."] };
}

const today = new Date(2026, 11, 12, 12);

test("common animal foods are removed even when only mentioned in the steps", function ()
{
  for (const food of ["steak", "steaks", "sausages", "chicken", "bone broth", "animal stock"])
  {
    const meal = recipe("rice bowl", ["rice"]);
    meal.instructions = ["add " + food + " to the rice."];
    assert.equal(fitsDiet(meal, "vegetarian"), false, food);
    assert.equal(fitsDiet(meal, "vegan"), false, food);
  }
});

test("vegan checks reject eggs, dairy, and honey while vegetarian allows them", function ()
{
  for (const food of ["one egg", "eggs", "cheeses", "buttermilk", "cream", "honey"])
  {
    const meal = recipe("simple dish", [food]);
    assert.equal(fitsDiet(meal, "vegan"), false, food);
    assert.equal(fitsDiet(meal, "vegetarian"), true, food);
  }
});

test("explicit plant alternatives avoid false matches on animal-food words", function ()
{
  for (const food of ["oat milk", "vegan cheeses", "vegan parmesan", "vegan cream cheese", "plant-based sausage", "peanut butter", "cocoa butter", "butter beans", "butter lettuce", "eggplant", "egg-free pasta"])
  {
    const meal = recipe("simple dish", [food]);
    meal.instructions = ["warm the " + food + " and serve."];
    assert.equal(fitsDiet(meal, "vegan"), true, food);
  }
});

test("a plant alternative does not hide a separate animal ingredient", function ()
{
  assert.equal(fitsDiet(recipe("simple dish", ["oat milk", "butter"]), "vegan"), false);
  assert.equal(fitsDiet(recipe("simple dish", ["vegan cheese", "steak"]), "vegetarian"), false);
  assert.equal(fitsDiet(recipe("simple dish", ["steak"]), "none"), true);
});

test("expiration scores use only today through seven days ahead", function ()
{
  const meal = { matchedIngredients: ["spinach"] };
  const score = (date) => expirationPriority(meal, [{name:"spinach", expiresOn:date}], today);
  assert.equal(score("2026-12-12"), 8);
  assert.equal(score("2026-12-19"), 1);
  assert.equal(score("2026-12-20"), 0);
  assert.equal(score("2026-12-11"), 0);
  assert.equal(score(null), 0);
  assert.equal(score("2026-02-31"), 0);
});

test("duplicate aliases use the earliest upcoming date regardless of input order", function ()
{
  const meal = {matchedIngredients:["tomato"]};
  const inventory = [
    {name:"tomatoes", expiresOn:"2026-12-13"},
    {name:"tomato", expiresOn:"2026-12-19"},
    {name:"TOMATO", expiresOn:"2026-12-11"}
  ];
  assert.equal(expirationPriority(meal, inventory, today), 7);
  assert.equal(expirationPriority(meal, inventory.slice().reverse(), today), 7);
});

test("unmatched expiration dates do not boost a recipe", function ()
{
  assert.equal(expirationPriority({matchedIngredients:["rice"]}, [{name:"spinach",expiresOn:"2026-12-12"}], today), 0);
});

test("rejection counts are disjoint and add up to generated recipes", function ()
{
  const meals = [
    recipe("too slow and incompatible", ["steak"], 40),
    recipe("incompatible", ["rice", "steak"]),
    recipe("no inventory match", ["banana"]),
    recipe("rice with salt", ["rice", "salt"])
  ];
  const result = filterAndRankRecipes(meals, [{name:"rice",expiresOn:null}], {diet:"vegan",maxCookingTime:15,today});
  assert.deepEqual(result.recipes.map((meal) => meal.name), ["rice with salt"]);
  assert.deepEqual(result.evaluation, {generatedCount:4,returnedCount:1,rejectedByTime:1,rejectedByDiet:1,rejectedByInventory:1});
});

test("inventory checks allow two missing ingredients, reject three, and deduplicate aliases", function ()
{
  const meals = [
    recipe("two missing", ["egg", "eggs", "salt", "spinach"]),
    recipe("three missing", ["eggs", "salt", "spinach", "cheese"])
  ];
  const result = filterAndRankRecipes(meals, [{name:"EGG",expiresOn:null}], {today});
  assert.equal(result.recipes.length, 1);
  assert.deepEqual(result.recipes[0].matchedIngredients, ["egg"]);
  assert.deepEqual(result.recipes[0].missingIngredients, ["salt", "spinach"]);
  assert.equal(result.evaluation.rejectedByInventory, 1);
});

test("time limit is inclusive and can be disabled", function ()
{
  const meals = [recipe("at limit", ["rice"], 15), recipe("over limit", ["rice"], 16)];
  const inventory = [{name:"rice",expiresOn:null}];
  assert.deepEqual(filterAndRankRecipes(meals, inventory, {maxCookingTime:15,today}).recipes.map((meal) => meal.name), ["at limit"]);
  assert.equal(filterAndRankRecipes(meals, inventory, {maxCookingTime:null,today}).recipes.length, 2);
});

test("expiration priority comes before missing ingredients and preference scores", function ()
{
  const meals = [
    recipe("liked", ["rice", "tomato"]),
    recipe("urgent", ["rice", "spinach", "salt"]),
    recipe("neutral", ["rice", "beans"]),
    recipe("two missing", ["rice", "salt", "pepper"])
  ];
  const inventory = [
    {name:"rice",expiresOn:null}, {name:"tomato",expiresOn:null},
    {name:"beans",expiresOn:null}, {name:"spinach",expiresOn:"2026-12-13"}
  ];
  const ratingHistory = [{name:"tomato dish",ingredients:["tomato"],rating:5}];
  const result = filterAndRankRecipes(meals, inventory, {ratingHistory,today});
  assert.deepEqual(result.recipes.map((meal) => meal.name), ["urgent","liked","neutral","two missing"]);
  assert.equal(meals[0].preferenceScore, undefined);
});

test("ratings break an otherwise equal tie and neutral ratings have no effect", function ()
{
  const meals = [recipe("tomato", ["tomato"]), recipe("beans", ["beans"])];
  const inventory = [{name:"tomato",expiresOn:null},{name:"beans",expiresOn:null}];
  const options = (rating) => ({ratingHistory:[{name:"tomato dish",ingredients:["tomato"],rating}],today});
  assert.deepEqual(filterAndRankRecipes(meals,inventory,options(1)).recipes.map((meal) => meal.name), ["beans","tomato"]);
  assert.deepEqual(filterAndRankRecipes(meals,inventory,options(5)).recipes.map((meal) => meal.name), ["tomato","beans"]);
  assert.equal(filterAndRankRecipes(meals,inventory,options(3)).recipes[0].preferenceScore, 0);
});

test("positive ratings never restore a recipe rejected by diet", function ()
{
  const meals = [recipe("steak rice", ["rice","steak"]), recipe("plain rice", ["rice"])];
  const result = filterAndRankRecipes(meals,[{name:"rice",expiresOn:null}],{
    diet:"vegan",ratingHistory:[{name:"favorite steak",ingredients:["steak"],rating:5}],today
  });
  assert.deepEqual(result.recipes.map((meal) => meal.name), ["plain rice"]);
  assert.equal(result.evaluation.rejectedByDiet, 1);
});
