import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidRecipe, isValidRecipeResponse, recipeId, loadSavedMeals, saveMeals,
  createRatingHistory, buildShoppingList, retainPurchasedItems
} from "../src/mealHelpers.js";

const recipe = {
  name: "spinach rice",
  ingredients: ["rice", "spinach", "olive oil", "salt"],
  cookingTime: 15,
  instructions: ["cook the rice and spinach with the oil and salt."],
  matchedIngredients: ["rice", "spinach"],
  missingIngredients: ["olive oil", "salt"]
};

function memoryStorage(initial = null)
{
  let value = initial;
  return {
    getItem() { return value; },
    setItem(key, next) { value = next; }
  };
}

const requested = { recipeCount: 2, diet: "vegetarian", maxCookingTime: 15 };

function reply(changes = {})
{
  return {
    recipes: [recipe],
    message: "",
    model: "offline-test-model",
    filters: { ...requested },
    personalization: { enabled: false, ratedMealsUsed: 0 },
    ...changes
  };
}

test("a recipe response keeps the submitted count, diet, and time", () =>
{
  assert.equal(isValidRecipeResponse(reply(), requested), true);
  for (const filters of [
    { ...requested, recipeCount: 3 },
    { ...requested, diet: "vegan" },
    { ...requested, maxCookingTime: 30 }
  ])
  {
    assert.equal(isValidRecipeResponse(reply({ filters }), requested), false);
  }
});

test("fewer recipes and empty filtered results are valid", () =>
{
  assert.equal(isValidRecipeResponse(reply({ recipes: [] }), requested), true);
  assert.equal(isValidRecipeResponse(reply(), requested), true);
  assert.equal(isValidRecipeResponse(reply({ recipes: [recipe, recipe, recipe] }), requested), false);
});

test("a displayed estimate must meet the submitted time limit", () =>
{
  const slow = { ...recipe, cookingTime: 16 };
  assert.equal(isValidRecipeResponse(reply({ recipes: [slow] }), requested), false);
  const unlimited = { ...requested, maxCookingTime: null };
  assert.equal(isValidRecipeResponse(reply({ filters: unlimited, recipes: [slow] }), unlimited), true);
});

test("malformed recipe or preference fields are rejected before rendering", () =>
{
  for (const changed of [
    { ...recipe, ingredients: [] },
    { ...recipe, matchedIngredients: null },
    { ...recipe, preferenceNote: { text: "bad stored value" } },
    { ...recipe, preferenceScore: "high" }
  ])
  {
    assert.equal(isValidRecipe(changed), false);
    assert.equal(isValidRecipeResponse(reply({ recipes: [changed] }), requested), false);
  }
});

test("personalization metadata and status text have readable values", () =>
{
  assert.equal(isValidRecipeResponse(reply({ message: {} }), requested), false);
  assert.equal(isValidRecipeResponse(reply({ personalization: { enabled: true, ratedMealsUsed: 11 } }), requested), false);
  assert.equal(isValidRecipeResponse(reply({ personalization: { enabled: "yes", ratedMealsUsed: 2 } }), requested), false);
});

test("new browsers start with no saved meals", () =>
{
  assert.deepEqual(loadSavedMeals(memoryStorage()), { meals: [], message: "" });
});

test("unreadable stored data does not crash the meal page", () =>
{
  for (const value of ["{invalid json", "{}", "null"])
  {
    const saved = loadSavedMeals(memoryStorage(value));
    assert.deepEqual(saved.meals, []);
    assert.match(saved.message, /could not be loaded/);
  }
});

test("valid saved meals survive when malformed entries are skipped", () =>
{
  const entries = [
    { recipe, rating: 4 },
    { recipe: { ...recipe, name: "bad note", preferenceNote: {} }, rating: 3 },
    { recipe, rating: 6 }
  ];
  const saved = loadSavedMeals(memoryStorage(JSON.stringify(entries)));
  assert.deepEqual(saved.meals, [{ recipe, rating: 4 }]);
  assert.match(saved.message, /skipped/);
});

test("duplicate saved dishes keep one rating but different instructions keep separate versions", () =>
{
  const reordered = { ...recipe, name: " SPINACH RICE ", ingredients: [...recipe.ingredients].reverse() };
  const otherVersion = { ...recipe, instructions: ["cook everything in a different order."] };
  assert.equal(recipeId(recipe), recipeId(reordered));
  assert.notEqual(recipeId(recipe), recipeId(otherVersion));
  const stored = JSON.stringify([
    { recipe, rating: 2 }, { recipe: reordered, rating: 5 }, { recipe: otherVersion, rating: 4 }
  ]);
  const saved = loadSavedMeals(memoryStorage(stored));
  assert.equal(saved.meals.length, 2);
  assert.equal(saved.meals[0].rating, 5);
});

test("ratings can be saved and loaded in the same browser storage", () =>
{
  const storage = memoryStorage();
  const meals = [{ recipe, rating: 5 }];
  assert.match(saveMeals(meals, storage), /Changes saved/);
  assert.deepEqual(loadSavedMeals(storage).meals, meals);
});

test("blocked or full browser storage produces a useful message", () =>
{
  const unavailable = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("full"); }
  };
  assert.deepEqual(loadSavedMeals(unavailable).meals, []);
  assert.match(saveMeals([{ recipe, rating: 5 }], unavailable), /session only/);
});

test("rating requests exclude neutral meals and unrelated recipe details", () =>
{
  const history = createRatingHistory([
    { recipe, rating: 3 },
    { recipe: { ...recipe, name: "favorite rice" }, rating: 5 }
  ]);
  assert.deepEqual(history, [{ name: "favorite rice", ingredients: recipe.ingredients, rating: 5 }]);
  assert.equal("instructions" in history[0], false);
  assert.equal("matchedIngredients" in history[0], false);
});

test("rating requests stay within the backend history limits", () =>
{
  const longRecipe = {
    ...recipe,
    name: "a".repeat(200),
    ingredients: Array.from({ length: 25 }, () => "b".repeat(150))
  };
  const history = createRatingHistory(Array.from({ length: 15 }, () => ({ recipe: longRecipe, rating: 1 })));
  assert.equal(history.length, 10);
  assert.equal(history[0].name.length, 120);
  assert.equal(history[0].ingredients.length, 20);
  assert.equal(history[0].ingredients[0].length, 100);
});

test("shopping lists combine aliases and keep the associated meal names", () =>
{
  const meals = [
    { ...recipe, name: "salad", missingIngredients: [" TOMATOES ", "salt", "salt"] },
    { ...recipe, name: "rice bowl", missingIngredients: ["tomato", "onions"] }
  ];
  const before = JSON.stringify(meals);
  assert.deepEqual(buildShoppingList(meals), [
    { name: "onion", recipes: ["rice bowl"] },
    { name: "salt", recipes: ["salad"] },
    { name: "tomato", recipes: ["salad", "rice bowl"] }
  ]);
  assert.equal(JSON.stringify(meals), before);
});

test("purchased checks are removed when their ingredients leave the shopping plan", () =>
{
  const purchased = { tomato: true, onion: true, salt: false };
  assert.deepEqual(retainPurchasedItems(purchased, [{ name: "tomato" }, { name: "salt" }]), { tomato: true });
  assert.deepEqual(retainPurchasedItems(purchased, []), {});
  assert.deepEqual(purchased, { tomato: true, onion: true, salt: false });
});
