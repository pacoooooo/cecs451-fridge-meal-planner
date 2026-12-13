function isTextList(value)
{
  return Array.isArray(value) && value.every((item) =>
    typeof item === "string" && item.trim().length > 0
  );
}

export function isValidRecipe(recipe)
{
  return recipe &&
    typeof recipe.name === "string" && recipe.name.trim().length > 0 &&
    Number.isInteger(recipe.cookingTime) && recipe.cookingTime > 0 &&
    isTextList(recipe.ingredients) && recipe.ingredients.length > 0 &&
    isTextList(recipe.instructions) && recipe.instructions.length > 0 &&
    isTextList(recipe.matchedIngredients) &&
    isTextList(recipe.missingIngredients) &&
    (recipe.preferenceNote === undefined || typeof recipe.preferenceNote === "string") &&
    (recipe.preferenceScore === undefined || Number.isFinite(recipe.preferenceScore));
}

export function isValidRecipeResponse(data, requested)
{
  return Boolean(data &&
    typeof data.model === "string" && data.model.trim().length > 0 &&
    typeof data.message === "string" &&
    data.filters &&
    data.filters.recipeCount === requested.recipeCount &&
    data.filters.diet === requested.diet &&
    data.filters.maxCookingTime === requested.maxCookingTime &&
    data.personalization && typeof data.personalization.enabled === "boolean" &&
    Number.isInteger(data.personalization.ratedMealsUsed) &&
    data.personalization.ratedMealsUsed >= 0 && data.personalization.ratedMealsUsed <= 10 &&
    Array.isArray(data.recipes) && data.recipes.length <= requested.recipeCount &&
    data.recipes.every((recipe) => isValidRecipe(recipe) &&
      (requested.maxCookingTime === null || recipe.cookingTime <= requested.maxCookingTime))
  );
}

const RATINGS_KEY = "fridge-meal-planner-ratings-v1";

export function recipeId(recipe)
{
  // keep separate ratings for different versions of a dish
  return JSON.stringify([
    recipe.name.trim().toLowerCase(),
    recipe.ingredients.map((item) => item.trim().toLowerCase()).sort(),
    recipe.instructions,
    recipe.cookingTime
  ]);
}

export function loadSavedMeals(storage)
{
  try
  {
    const mealStorage = storage ?? window.localStorage;
    const stored = mealStorage.getItem(RATINGS_KEY);
    if (stored === null) return { meals: [], message: "" };
    const entries = JSON.parse(stored);
    if (!Array.isArray(entries)) throw new Error("Invalid saved meals");

    const meals = entries.filter((entry) => entry && isValidRecipe(entry.recipe) &&
      Number.isInteger(entry.rating) && entry.rating >= 1 && entry.rating <= 5);
    // recompute identities and remove duplicate saved meals
    const unique = new Map(meals.map((entry) =>
      [recipeId(entry.recipe), { recipe: entry.recipe, rating: entry.rating }]));
    return {
      meals: [...unique.values()],
      message: unique.size !== entries.length
        ? "Some duplicate or unreadable saved meals were skipped." : ""
    };
  }
  catch
  {
    return { meals: [], message: "Saved meals could not be loaded from this browser." };
  }
}

export function saveMeals(meals, storage)
{
  try
  {
    const mealStorage = storage ?? window.localStorage;
    mealStorage.setItem(RATINGS_KEY, JSON.stringify(meals));
    return "Changes saved in this browser.";
  }
  catch
  {
    return "Browser storage is unavailable or full. Changes are available for this session only.";
  }
}

// send only the small part of saved meals needed for recommendations
export function createRatingHistory(meals)
{
  return meals.filter((entry) => entry.rating !== 3).slice(0, 10).map((entry) => ({
    name: entry.recipe.name.slice(0, 120),
    ingredients: entry.recipe.ingredients.slice(0, 20).map((name) => name.slice(0, 100)),
    rating: entry.rating
  }));
}

const aliases = {
  egg: 'eggs', tomatoes: 'tomato', onions: 'onion', carrots: 'carrot',
  potatoes: 'potato', lemons: 'lemon', limes: 'lime', apples: 'apple',
  bananas: 'banana', avocados: 'avocado', cucumbers: 'cucumber',
  zucchinis: 'zucchini', mushrooms: 'mushroom', peppers: 'pepper',
  'bell peppers': 'bell pepper', 'garlic cloves': 'garlic',
  'green onions': 'scallion', 'chicken breasts': 'chicken breast',
  'chicken thighs': 'chicken thigh'
};

export function buildShoppingList(recipes)
{
  const items = new Map();
  for (const recipe of recipes)
  {
    for (const ingredient of recipe.missingIngredients)
    {
      const raw = ingredient.toLowerCase().trim().replace(/\s+/g, ' ');
      const name = Object.hasOwn(aliases, raw) ? aliases[raw] : raw;
      if (!items.has(name)) items.set(name, { name, recipes: [] });
      const item = items.get(name);
      if (!item.recipes.includes(recipe.name)) item.recipes.push(recipe.name);
    }
  }
  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function retainPurchasedItems(purchased, shoppingList)
{
  const retained = {};
  for (const item of shoppingList)
  {
    if (purchased[item.name] === true) retained[item.name] = true;
  }
  return retained;
}
