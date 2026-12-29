import { describe, expect, it } from "vitest";
import { findMatches } from "@/lib/healthRules";
import { addIngredient, editCell, toTable } from "@/lib/labelTable";
import type { Label } from "@/lib/schemas";

const list = (text: string) => toTable(text).ingredients.map((i) => i.value);
const rows = (text: string) => toTable(text).nutrition.rows.map((r) => r.map((c) => c.value));
const asLabel = (text: string): Label => ({ text, isFoodLabel: true, product: { name: null, foods: [] }, ingredients: [], mayContain: [], nutrition: { basis: "unknown", totalSugarsG: null, saturatedFatG: null, transFatG: null, sodiumMg: null } });

describe("ingredient table", () => {
  it("keeps brackets together and stops at the allergy statement", () => {
    const t = toTable("INGREDIENTS: ROASTED PEANUTS (62 %),\nMALTODEXTRIN, VEGETABLE OIL (CONTAINS\nANTIOXIDANT (320)), SUGAR, SALT.\nALLERGEN STATEMENT: CONTAINS\nPEANUTS.\n\nSTORE IN A COOL PLACE");
    expect(t.ingredients.map((i) => i.value)).toEqual(["ROASTED PEANUTS (62 %)", "MALTODEXTRIN", "VEGETABLE OIL (CONTAINS ANTIOXIDANT (320))", "SUGAR", "SALT"]);
    expect(t.ingredients[0].percent).toBe("62%");
    expect(t.allergens.map((a) => a.value)).toEqual(["ALLERGEN STATEMENT: CONTAINS PEANUTS"]);
  });
  it("shows a share only when it belongs to the ingredient", () => {
    const p = (item: string) => toTable(`Ingredients: Water, ${item}`).ingredients[1].percent;
    expect([p("Tomato (10%)"), p("Tomato paste 28%"), p("10.5% Mango pulp")]).toEqual(["10%", "28%", "10.5%"]);
    expect([p("Star anise (Spice Content: Minimum 95%)"), p("Contains 2% or less of: Salt")]).toEqual(["", ""]);
  });
  it.each([
    ["Ingredients: Sugar, Oil (palm, Salt, Milk", ["Sugar", "Oil (palm", "Salt", "Milk"]],
    ["Ingredients\nSugar\nSalt\nMilk solids", ["Sugar", "Salt", "Milk solids"]],
    ["सामग्री: चावल, तिल, नमक।", ["चावल", "तिल", "नमक"]],
    ["INGREDIENTS: (In descending order by weight) Cumin, Salt", ["Cumin", "Salt"]],
    ["INGREDIENTS: MILK SOLIDS, WATER. MAY CONTAIN NUTS.", ["MILK SOLIDS", "WATER"]],
  ])("%s", (text, want) => expect(list(text)).toEqual(want));
  it("says when there is no list", () => expect(toTable("Olive Oil 500 ml\nNutrition Facts\nEnergy 900 kcal")).toMatchObject({ hasList: false, ingredients: [] }));
});

describe("nutrition table", () => {
  it.each([
    ["Nutrition\nFat 11.69g\nEnergy 401.72 Kcal", [["Fat", "11.69g"], ["Energy", "401.72 Kcal"]]],
    ["Nutrition\nTypical values    per 100g    per spoon\nEnergy    2509kJ/606kcal    376kJ", [["Energy", "2509kJ/606kcal", "376kJ"]]],
    ["Nutritional information\nTrans Fat, g — 0\nFat / Lipides 4.0 g — 6 %", [["Trans Fat, g", "0"], ["Fat / Lipides", "4.0 g", "6 %"]]],
    ["Nutrition\n|  | per 100 g | RDA |\n|---|---|---|\n| Sodium | 625 mg | |", [["Sodium", "625 mg", ""]]],
    ["Nutrition per 100 ml: Energy 44 kcal, Total Sugars 11.5 g", [["Energy", "44 kcal"], ["Total Sugars", "11.5 g"]]],
    ["Nutrition\nVitamin D 0mcg 0% • Iron 1mg 4%", [["Vitamin D", "0mcg", "0%"], ["Iron", "1mg", "4%"]]],
  ])("%s", (text, want) => expect(rows(text)).toEqual(want));
});

describe("editing", () => {
  const text = "Ingredients: Rice, Seasame, Salt.\n\nNutrition\n| | per 100 g |\n|---|---|\n| Sugar | |";
  it("changes the text that the allergy check reads", () => {
    const wrong = "Ingredients: Rice, Peanuls, Salt.";
    expect(findMatches(asLabel(wrong), ["peanut_allergy"])).toEqual([]);
    const fixed = editCell(wrong, toTable(wrong).ingredients[1], "Peanuts");
    expect(fixed).toBe("Ingredients: Rice, Peanuts, Salt.");
    expect(findMatches(asLabel(fixed), ["peanut_allergy"])[0].severity).toBe("avoid");
    expect(findMatches(asLabel(addIngredient(wrong, "Peanuts")), ["peanut_allergy"])[0].severity).toBe("avoid");
  });
  it("removes, adds and fills cells without touching the rest", () => {
    expect(list(editCell(text, toTable(text).ingredients[1], ""))).toEqual(["Rice", "Salt"]);
    expect(list(addIngredient(text, "Milk"))).toEqual(["Rice", "Seasame", "Salt", "Milk"]);
    expect(list(addIngredient("No heading here", "Milk"))).toEqual(["Milk"]);
    const filled = editCell(text, toTable(text).nutrition.rows[0][1], "5 g");
    expect(rows(filled)).toEqual([["Sugar", "5 g"]]);
    expect(list(filled)).toEqual(["Rice", "Seasame", "Salt"]);
  });
});

// Read by the app from a real photo of a noodle packet.
const NOODLES = "NUTRITION INFORMATION PER 100g\nEnergy (kcal) 402\nProtein (g) 9.2\nCarbohydrate (g) 58.9\n-Sugar (g) 1.2\nFat (g) 14.4\nCalcium (mg) 160.0\nPotassium (mg) 317.3\n\nSee side panel for:\n\nINGREDIENTS: NO ADDED MSG\nNoodles: Wheat flour, Edible vegetable oil, Salt, Wheat gluten, Mineral (170(i)) and Guar gum.\nMasala TASTEMAKER®: Hydrolysed groundnut protein, Mixed spices (24.9%) of which (Onion powder, Chilli powder, Garlic powder, Coriander, Turmeric, Cumin, Aniseed, Black pepper, Fenugreek, Ginger, Clove, Nutmeg and Cardamom), Noodle powder (Wheat flour, Edible vegetable oil, Salt, Wheat gluten, Mineral (170(i)) and Guar gum), Sugar, Edible starch, Edible vegetable oil, Salt, Aciditying agent (330), Mineral (508), Flavour enhancer (635), Colour (150d) and Raising agent (500(ii)).\n\nCONTAINS PERMITTED NATURAL COLOUR.";
describe("only ingredients in the ingredient table", () => {
  it("splits a real noodle packet into its parts, without the claim beside the heading", () => {
    const t = toTable(NOODLES);
    expect(t.ingredients.filter((i) => i.group === "Noodles").map((i) => i.value)).toEqual(["Wheat flour", "Edible vegetable oil", "Salt", "Wheat gluten", "Mineral (170(i))", "Guar gum"]);
    const rest = t.ingredients.filter((i) => i.group === "Masala TASTEMAKER®");
    expect(rest).toHaveLength(12);
    expect(rest.slice(0, 2).map((i) => [i.value.slice(0, 26), i.percent])).toEqual([["Hydrolysed groundnut prote", ""], ["Mixed spices (24.9%) of wh", "24.9%"]]);
    expect(rest.slice(-2).map((i) => i.value)).toEqual(["Colour (150d)", "Raising agent (500(ii))"]);
    expect(t.nutrition.rows).toHaveLength(7);
    expect(findMatches(asLabel(NOODLES), ["peanut_allergy"])[0].severity).toBe("avoid");
  });
  const LIST = "INGREDIENTS: Refined wheat flour (Maida), Palm oil, Salt, Flavour\nenhancer (635), Sugar";
  const WANT = ["Refined wheat flour (Maida)", "Palm oil", "Salt", "Flavour enhancer (635)", "Sugar"];
  it.each([
    ".\nIT'S EASY TO MAKE\n1. Boil 210 ml of water in a pan.\n2. Break the noodle cake, add to water, add Tastemaker.",
    "\nGOOD TO KNOW\nEach portion of noodles gives you iron, protein, energy.",
    ".\nExample Foods India Limited, 100/101, Trade Centre, New Delhi - 110001",
    ".\nBatch No., Pkd. & MRP ₹: see crimp.",
    ".\nINSTANT NOODLES WITH SEASONING\nTry adding fresh vegetables like carrot, peas and tomato!",
    "\nFor feedback call 1800 103 1947, talk@example.in",
    ".\nCONTAINS WHEAT. MAY CONTAIN MILK\nCook for 2 minutes, stir well.\nServe hot, enjoy!",
  ])("stops before: %s", (after) => {
    const t = toTable(LIST + after);
    expect(t.ingredients.map((i) => i.value)).toEqual(WANT);
    expect(t.allergens.map((a) => a.value)).toEqual(after.includes("CONTAINS") ? ["CONTAINS WHEAT", "MAY CONTAIN MILK"] : []);
  });
  it("goes on after a blank line when the list goes on", () => {
    const t = toTable("INGREDIENTS:\nNoodles: Wheat flour, Palm oil, Salt.\n\nTastemaker: Groundnut protein, Sugar, Milk solids.\n\nOur kitchen, your home, the best taste");
    expect(t.ingredients.map((i) => i.value)).toEqual(["Wheat flour", "Palm oil", "Salt", "Groundnut protein", "Sugar", "Milk solids"]);
  });
  it("keeps names that look like steps or claims", () =>
    expect(list("Ingredients: Cooking oil, Preservative: E211, Natural and artificial flavours, BHT added to preserve freshness, Mustard")).toEqual(["Cooking oil", "Preservative: E211", "Natural and artificial flavours", "BHT added to preserve freshness", "Mustard"]));
  it("does not take a claim for the ingredient", async () => {
    const { makeFood } = await import("@/lib/foods");
    expect(findMatches(asLabel(NOODLES), [], [makeFood("MSG")])).toEqual([]);
  });
});
