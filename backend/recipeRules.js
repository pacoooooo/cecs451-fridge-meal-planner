const { addIngredientMatches, normalizeIngredient } = require("./ingredientMatching");
const { buildPreferenceProfile, preferenceDetails } = require("./preferences");

// these text checks catch common conflicts, but cannot verify food labels
const meatAndFish = /\b(beef|pork|chickens?|turkeys?|ducks?|goose|geese|lamb|mutton|veal|venison|rabbits?|goat|meats?|bacon|hams?|sausages?|steaks?|pepperoni|salami|prosciutto|pancetta|chorizo|fish|fishes|salmon|tuna|cod|haddock|tilapia|trout|sardines?|anchov(?:y|ies)|shrimps?|prawns?|crabs?|lobsters?|shellfish|clams?|mussels?|oysters?|scallops?|squid|octopus|gelatin|gelatine|lard|tallow|suet|bonito|worcestershire|bone[- ](?:broth|stock)|animal[- ](?:broth|stock|fats?))\b/i;
const animalProducts = /\b(eggs?|yolks?|albumen|milks?|buttermilk|cheeses?|cheddar|mozzarella|parmesan|feta|ricotta|paneer|butters?|ghee|creams?|yogurts?|yoghurts?|whey|casein|honey|mayonnaise|mayo)\b/i;

function fitsDiet(recipe, diet)
{
  if (diet === "none") return true;

  const text = [recipe.name, ...recipe.ingredients, ...recipe.instructions].join(" ");
  const foodText = text
    .replace(/\b(?:vegan|plant[- ]based)\s+(?:cream cheese|chickens?|beef|pork|meats?|bacon|hams?|sausages?|steaks?|fish|eggs?|milks?|cheeses?|cheddar|mozzarella|parmesan|butters?|creams?|yogurts?|yoghurts?|mayonnaise|mayo|honey|gelatin|gelatine)\b/gi, "plant alternative")
    .replace(/\bdairy[- ]free\s+(?:cream cheese|milks?|cheeses?|butters?|creams?|yogurts?|yoghurts?)\b/gi, "plant alternative")
    .replace(/\b(?:almond|oat|soy|soya|coconut|rice|cashew)\s+(?:milks?|creams?|yogurts?|yoghurts?)\b/gi, "plant alternative")
    .replace(/\b(?:peanut|almond|cashew|sunflower|cocoa)\s+butters?\b/gi, "plant spread")
    .replace(/\b(?:egg[- ]free (?:pasta|noodles)|butter beans|butter lettuce|eggplant)\b/gi, "plant food");

  if (meatAndFish.test(foodText)) return false;
  return diet !== "vegan" || !animalProducts.test(foodText);
}

function expirationPriority(recipe, ingredients, today = new Date())
{
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const datesByIngredient = new Map();

  // duplicate names use the nearest upcoming date, regardless of entry order
  for (const ingredient of ingredients)
  {
    if (!ingredient.expiresOn) continue;
    const expiryUtc = Date.parse(ingredient.expiresOn + "T00:00:00Z");
    if (!Number.isFinite(expiryUtc) || expiryUtc < todayUtc) continue;
    if (new Date(expiryUtc).toISOString().slice(0, 10) !== ingredient.expiresOn) continue;

    const name = normalizeIngredient(ingredient.name);
    const previous = datesByIngredient.get(name);
    if (previous === undefined || expiryUtc < previous)
    {
      datesByIngredient.set(name, expiryUtc);
    }
  }

  return recipe.matchedIngredients.reduce(function (score, ingredient)
  {
    const expiryUtc = datesByIngredient.get(normalizeIngredient(ingredient));
    if (expiryUtc === undefined) return score;
    const daysUntilExpiry = Math.floor((expiryUtc - todayUtc) / 86400000);
    return score + (daysUntilExpiry <= 7 ? 8 - daysUntilExpiry : 0);
  }, 0);
}

function filterAndRankRecipes(recipes, ingredients, options = {})
{
  const diet = options.diet ?? "none";
  const maxCookingTime = options.maxCookingTime ?? null;
  const ratingHistory = options.ratingHistory ?? [];
  const today = options.today ?? new Date();
  const profile = buildPreferenceProfile(ratingHistory);
  const names = ingredients.map((item) => item.name);
  const checkedRecipes = [];
  const evaluation = {
    generatedCount: recipes.length,
    returnedCount: 0,
    rejectedByTime: 0,
    rejectedByDiet: 0,
    rejectedByInventory: 0
  };

  // count each rejected recipe once: time first, then diet, then inventory
  for (const recipe of recipes)
  {
    if (maxCookingTime !== null && recipe.cookingTime > maxCookingTime)
    {
      evaluation.rejectedByTime++;
      continue;
    }

    if (!fitsDiet(recipe, diet))
    {
      evaluation.rejectedByDiet++;
      continue;
    }

    const checked = addIngredientMatches(recipe, names);
    if (checked.missingIngredients.length > 2 || checked.matchedIngredients.length === 0)
    {
      evaluation.rejectedByInventory++;
      continue;
    }

    Object.assign(checked, preferenceDetails(checked, profile));
    checkedRecipes.push(checked);
  }

  checkedRecipes.sort(function (first, second)
  {
    const urgencyDifference = expirationPriority(second, ingredients, today) -
      expirationPriority(first, ingredients, today);
    return urgencyDifference || first.missingIngredients.length -
      second.missingIngredients.length || second.preferenceScore - first.preferenceScore;
  });

  evaluation.returnedCount = checkedRecipes.length;
  return { recipes: checkedRecipes, evaluation };
}

module.exports = { fitsDiet, expirationPriority, filterAndRankRecipes };
