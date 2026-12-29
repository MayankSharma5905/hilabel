import { describe, expect, it } from "vitest";
import { findAdditives } from "@/lib/additives";
import { REFUSE_BELOW, compareReadings, tablesToText } from "@/lib/agreement";
import { findMatches, sortHealthIssues, splitTraces, type Condition } from "@/lib/healthRules";
import { foodInIssue, makeFood, mergeFoods } from "@/lib/foods";
import { hasListHeading, hasUnreadIngredients } from "@/lib/sections";
import { HealthExtract, StructuredLabel, parseModelJson, type Label } from "@/lib/schemas";

const label = (text: string, extra: Partial<Label> = {}): Label => ({
  text, isFoodLabel: true, product: { name: null, foods: [] }, ingredients: [], mayContain: [],
  nutrition: { basis: "unknown", totalSugarsG: null, saturatedFatG: null, transFatG: null, sodiumMg: null },
  ...extra,
});
const check = (text: string, c: Condition, extra?: Partial<Label>) => findMatches(label(text, extra), [c]);

describe("ingredients that must match", () => {
  it.each<[string, Condition, string]>([
    ["Maltodextrin", "diabetes", "caution"],
    ["Refined Wheat Flour (Maida)", "diabetes", "caution"],
    ["Refined Wheat Flour (Maida)", "coeliac", "avoid"],
    ["Barley malt extract", "coeliac", "avoid"],
    ["Sodium caseinate", "milk_allergy", "avoid"],
    ["Casein", "milk_allergy", "avoid"],
    ["Whey powder", "milk_allergy", "avoid"],
    ["Milk solids", "lactose", "caution"],
    ["Groundnut oil", "peanut_allergy", "avoid"],
    ["peanut-butter", "peanut_allergy", "avoid"],
    ["Cashewnuts", "tree_nut_allergy", "avoid"],
    ["Soyabean", "soy_allergy", "avoid"],
    ["Emulsifier (INS 322)", "soy_allergy", "possible"],
    ["Egg albumen", "egg_allergy", "avoid"],
    ["Anchovy", "fish_allergy", "avoid"],
    ["Prawn powder", "shellfish_allergy", "avoid"],
    ["Iodised salt", "hypertension", "caution"],
    ["Flavour enhancer (INS 621)", "hypertension", "caution"],
    ["Edible vegetable oil (palm oil)", "cholesterol", "caution"],
    ["Acidity regulator (INS 338)", "kidney", "caution"],
    ["मूंगफली, नमक", "peanut_allergy", "avoid"],
    ["दूध", "milk_allergy", "avoid"],
    ["गेहूं का आटा", "coeliac", "avoid"],
  ])("%s -> %s", (text, condition, severity) => {
    expect(check(text, condition)[0]?.severity).toBe(severity);
  });
});

describe("ingredients that must not match", () => {
  it.each<[string, Condition]>([
    ["Cocoa butter", "milk_allergy"], ["Peanut butter", "milk_allergy"], ["Coconut milk", "milk_allergy"],
    ["Lactic acid", "milk_allergy"], ["Dairy-free", "milk_allergy"], ["Cream of tartar", "milk_allergy"],
    ["Maltodextrin (corn)", "coeliac"], ["Gluten free rice flour", "coeliac"], ["Buckwheat", "coeliac"],
    ["Coconut, nutmeg", "tree_nut_allergy"], ["Coconut", "peanut_allergy"], ["Eggplant", "egg_allergy"],
    ["No added sugar", "diabetes"], ["Sugar free", "diabetes"], ["Sunflower lecithin", "soy_allergy"],
    ["Shellfish", "fish_allergy"], ["Energy 322 kcal", "soy_allergy"],
  ])("%s -/-> %s", (text, condition) => expect(check(text, condition)).toEqual([]));
});

describe("may contain", () => {
  it("warns for both nut allergies on bare 'nuts'", () => {
    for (const c of ["peanut_allergy", "tree_nut_allergy"] as const) {
      expect(check("Sugar, salt.\nMAY CONTAIN NUTS.", c)).toMatchObject([{ severity: "possible", matched: ["nuts"] }]);
    }
  });
  it("keeps the statement when it wraps to the next line", () =>
    expect(check("Sugar. May contain\npeanut and milk.", "peanut_allergy")[0].severity).toBe("possible"));
  it("reads facility and Hindi statements", () => {
    expect(check("Rice. Processed in a facility that handles soy.", "soy_allergy")[0].severity).toBe("possible");
    expect(check("चावल। इसमें मूंगफली हो सकती है या दूध हो सकता है।", "milk_allergy")[0].severity).toBe("possible");
  });
  it("keeps ingredients before and after the statement", () => {
    expect(splitTraces("Oats. May contain nuts. Contains milk.").main).toMatch(/Oats[\s\S]*Contains milk/);
    expect(check("May contain nuts\n\nContains milk", "milk_allergy")[0].severity).toBe("avoid");
  });
  it("uses the model list as well as the raw text", () =>
    expect(check("ಹಾಲು", "milk_allergy", { ingredients: ["Milk"] })[0].severity).toBe("avoid"));
});

describe("health issues filed under other", () => {
  it.each<[string, Condition[]]>([
    ["Peanut allergy", ["peanut_allergy"]], ["allergic to nuts", ["peanut_allergy", "tree_nut_allergy"]],
    ["tree nut allergy", ["tree_nut_allergy"]], ["Lactose intolerance", ["lactose"]], ["shellfish allergy", ["shellfish_allergy"]],
    ["seafood allergy", ["shellfish_allergy", "fish_allergy"]], ["type 2 diabetes", ["diabetes"]], ["wheat allergy", ["coeliac"]],
  ])("%s", (phrase, ids) => expect(sortHealthIssues([], [phrase])).toEqual({ conditions: ids, other: [], foods: [] }));
  it("lists an issue once when two models write it differently", () => expect(sortHealthIssues([], ["thyroid", "Thyroid"]).other).toEqual(["thyroid"]));
  it("keeps unknown issues", () =>
    expect(sortHealthIssues(["diabetes"], ["thyroid", "low blood pressure"])).toEqual({ conditions: ["diabetes"], other: ["thyroid", "low blood pressure"], foods: [] }));
});

describe("foods the user adds", () => {
  const find = (text: string, name: string, words: string[] = []) => findMatches(label(text), [], [makeFood(name, words)]);
  it.each([
    ["Ingredients: Rice, Til, Salt", "sesame", "avoid"], ["Ingredients: Gingelly oil", "Sesame seeds", "avoid"], ["सामग्री: चावल, तिल", "sesame", "avoid"],
    ["Ingredients: Rice, Sesame", "til", "avoid"], ["Ingredients: Flavour enhancer (621)", "MSG", "avoid"], ["Ingredients: Colour (INS 102)", "artificial colour", "avoid"],
    ["Ingredients: Salt.\nMay contain sesame seeds.", "sesame", "possible"], ["Serve with garlic.\n\nIngredients: Rice, salt", "garlic", "check"],
    ["Ingredients: Kiwis", "kiwi", "avoid"], ["Ingredients: PALMOLEIN OIL", "palm oil", "avoid"],
  ])("%s / %s -> %s", (text, name, severity) => expect(find(text, name).map((f) => f.severity)).toEqual([severity]));
  it.each([["Ingredients: Lentils, tiles", "sesame"], ["सामग्री: तिलहन", "sesame"], ["Ingredients: Raisins", "mustard"], ["Ingredients: Rice (sesame-free)", "sesame"], ["Ingredients: Turmeric colour (INS 100)", "artificial colour"]])(
    "%s -/-> %s", (text, name) => expect(find(text, name)).toEqual([]));
  it("ignores words that are too broad, but not the user's own", () => {
    expect(makeFood("kiwi", ["fruit pulp", "seeds", "oil"]).words).toEqual(["kiwi", "fruit pulp"]);
    expect(makeFood("oil").words).toEqual(["oil"]);
    expect(find("Ingredients: C++ (x", "c++ (x")).toHaveLength(1);
  });
  it("sends foods with rules to the rules, and allergies without rules to foods", () => {
    expect(sortHealthIssues([], [], [{ name: "peanuts", words: [] }])).toEqual({ conditions: ["peanut_allergy"], other: [], foods: [] });
    const r = sortHealthIssues([], ["mustard allergy", "thyroid", "dust allergy"]);
    expect([r.foods.map((f) => f.name), r.other]).toEqual([["mustard"], ["thyroid", "dust allergy"]]);
    expect(sortHealthIssues([], ["sesame allergy"], [{ name: "Sesame", words: ["til"] }])).toMatchObject({ other: [], foods: [{ name: "Sesame" }] });
    expect(sortHealthIssues([], [], [{ name: "coconut milk", words: [] }]).conditions).toEqual([]);
    expect(foodInIssue("allergic to garlic")).toBe("garlic");
  });
  it("merges two models' answers but keeps names the user edited", () => {
    expect(mergeFoods([], [makeFood("kiwi"), makeFood("Kiwi", ["kiwifruit"])])).toEqual([{ name: "kiwi", words: ["kiwi", "kiwifruit"] }]);
    const edited = { name: "sesame", words: ["sesame"] };
    expect(mergeFoods([edited], [makeFood("til")])).toEqual([edited]);
  });
});

describe("nutrition", () => {
  const n = (basis: Label["nutrition"]["basis"], v: Partial<Label["nutrition"]>) => ({
    nutrition: { basis, totalSugarsG: null, saturatedFatG: null, transFatG: null, sodiumMg: null, ...v },
  });
  it("flags values above the limit, with a lower limit for drinks", () => {
    expect(check("x", "diabetes", n("per_100g", { totalSugarsG: 25 }))).toHaveLength(1);
    expect(check("x", "diabetes", n("per_100g", { totalSugarsG: 12 }))).toHaveLength(0);
    expect(check("x", "diabetes", n("per_100ml", { totalSugarsG: 12 }))).toHaveLength(1);
    expect(check("x", "hypertension", n("per_100g", { sodiumMg: 800 }))).toHaveLength(1);
  });
  it("does not judge per-serving values", () =>
    expect(check("x", "diabetes", n("per_serving", { totalSugarsG: 40 }))).toHaveLength(0));
});

describe("additives", () => {
  it("reads lists and sub-numbers", () =>
    expect(findAdditives("Raising agents [INS 503(ii), 500(ii)], INS 150d, E621").map((a) => a.code)).toEqual(["503", "500", "150d", "621"]));
  it("reads numbers printed without INS", () =>
    expect(findAdditives("Emulsifiers (322, 471), Raising Agents [500(ii), 503ii]").map((a) => a.code)).toEqual(["322", "471", "500", "503"]));
  it("ignores nutrition numbers", () => expect(findAdditives("Energy 450 kcal, 330 mg")).toEqual([]));
});

describe("two readers", () => {
  // Real output from a very blurry test photo.
  const gemma = "INGREDIENTS: Refined Wheat Flour (Maida) (52%), Sugar, Edible Vegetable Oil (Palm Oil), Invert Sugar Syrup, Milk Solids (2%), Iodised Salt, Raising Agents (500ii, 503ii), Emulsifier (471), Flavour Extract (INS 521). CONTAINS WHEAT, MILK AND SOY. MAY CONTAIN NUTS. NUTRITION INFORMATION (per 100 g) Energy 480 kcal Total Sugars 23.1 g Saturated Fat 11.8 g Sodium 420 mg";
  const docai = "MULTICAL'S NATURAL SHOWER FOAM (90%): Sugar, Extra Fragrance-14 Pan-O2, Sweetener-3%, Milk 5(%) - 27%. Kerosene Oil, Preservative (2%), 6:10), No Colorant, Emulsifier (2%), Flavor Essence (2%). CONTAINS PESTICIDE MIK AND BOY MAY CONTAIN NUTS. NUTRITION INFORMATION per 1 tbsp Energy and total Total Sugars 7 g Carbohydrates 1 g Sodium 47 mg";
  it("refuses invented text, whichever reader is first", () => {
    expect(compareReadings(gemma, docai).agreement).toBeLessThan(REFUSE_BELOW);
    expect(compareReadings(docai, gemma).agreement).toBeLessThan(REFUSE_BELOW);
  });
  it("refuses a photo where one reader was mostly unsure", () =>
    expect(compareReadings("[unclear]\n\nCONTAINS [unclear] MAY CONTAIN [unclear].\nNUTRITION INFORMATION (per 100g)\nEnergy [unclear] kcal", gemma).agreement).toBeLessThan(REFUSE_BELOW));
  it("turns table HTML into lines", () =>
    expect(tablesToText('<table>\n<tr>\n<td>Sugars</td>\n<td colspan="2">5 g</td>\n</tr>\n<tr><td>Salt</td><td>1 g</td></tr></table>').trim()).toBe("Sugars 5 g\nSalt 1 g"));
  it("points out a changed number and a skipped word", () =>
    expect(compareReadings("Sugar, salt, milk. Sugars 25.5 g", "Sugar, salt, milk, peanut. Sugars 23.5 g")).toMatchObject({ doubts: ["25.5", "peanut", "23.5"] }));
});

describe("text from real packets", () => {
  const masala = "Blend of Spices\nPotatoes, Peas & Cheese: Cut 200 g. Cheese and fry them in ghee/oil. Add salt to taste.\n\nNutrition Facts\nTotal Sugars 0g\nSodium 5mg\n\nIngredients: Coriander, Chilli Red, Turmeric, Mustard, Asafoetida\n\n* Allergy Advice : Contains Mustard";
  it("treats a recipe as something to check, not an ingredient", () => {
    expect(check(masala, "milk_allergy")).toMatchObject([{ severity: "check", matched: ["cheese", "ghee"] }]);
    for (const c of ["lactose", "diabetes", "hypertension", "cholesterol", "kidney"] as const) expect(check(masala, c)).toEqual([]);
  });
  it("does not flag zero rows in a nutrition table", () => {
    const oil = "Ingredients: Organic Olive Oil\nNUTRITIONAL INFORMATION Per 100g\nCarbohydrate 0 g\nSugars 0 g\nSalt 0 g";
    expect(check(oil, "diabetes")).toEqual([]);
    expect(check(oil, "hypertension")).toEqual([]);
    expect(check("Olive oil. Total Sugars 0 g, Salt nil", "diabetes")).toEqual([]);
  });
  it("ignores daily-needs footnotes", () => {
    const oil = "Ingredients: Mustard Oil\n[unclear] the basis of 2000kcal energy, 50g added sugar and 2000mg of sodium (5g salt) requirement";
    for (const c of ["diabetes", "hypertension", "kidney"] as const) expect(check(oil, c)).toEqual([]);
  });
  it("still flags sugar given as a share of the ingredients", () => expect(check("Ingredients: Wheat, Sugar (25%)", "diabetes")).toHaveLength(1));
  it("reads shared machinery across a line break as a trace", () =>
    expect(check("Ingredients: Coriander\nAllergen : Contain Mustard. This product is manufactured in a machinery that\nalso processes soy & sesame seeds", "soy_allergy")).toMatchObject([{ severity: "possible" }]));
  it("keeps allergens listed before and after other sections", () => {
    const jar = "PEANUT SPREAD\nINGREDIENTS: ROASTED PEANUTS (62 %),\nMALTODEXTRIN, SUGAR, SALT.\nSTORE IN A COOL, DRY PLACE.\nNUTRITION INFORMATION\n| GLUTEN | **ND | | **ND |\nGLUTEN FREE\nContains milk";
    expect(check(jar, "peanut_allergy")[0].severity).toBe("avoid");
    expect(check(jar, "milk_allergy")[0].severity).toBe("avoid");
    expect(check(jar, "coeliac")).toEqual([]);
  });
  it("knows both Hindi spellings of the list heading", () => {
    for (const h of ["तत्व", "तत्त्व"]) expect(check(`दूध से भरपूर\n\n${h} : गेहूं`, "milk_allergy")[0].severity).toBe("check");
  });
  it("reads a list that starts after a blank line", () => expect(check("INGREDIENTS\n\nWheat flour, milk", "milk_allergy")[0].severity).toBe("avoid"));
  it("knows when no list is in view", () => {
    expect(hasListHeading("Olive Oil 500 ml\nNutrition Facts\n3 servings per container")).toBe(false);
    expect(hasListHeading("Ingredients: Mustard Oil")).toBe(true);
  });
  it("only counts unread print inside the ingredient list", () => {
    expect(hasUnreadIngredients("Ingredients: Sugar, [unclear], salt")).toBe(true);
    expect(hasUnreadIngredients("Ingredients: Sugar\nNutrition per 100 g\nProtein [unclear]")).toBe(false);
  });
});

describe("model JSON", () => {
  it("accepts a fenced reply and rejects bad ones", () => {
    const ok = '{"conditions":["diabetes"],"other":[],"reactionNow":false}';
    expect(parseModelJson(HealthExtract, "```json\n" + ok + "\n```").conditions).toEqual(["diabetes"]);
    const foods = '"foods":[{"name":"garlic","trouble":"","words":[]},{"name":"til","trouble":"til se dikkat","words":[]}]';
    expect(parseModelJson(HealthExtract, ok.replace('"reactionNow"', foods + ',"reactionNow"')).foods.map((f) => f.name)).toEqual(["til"]);
    expect(() => parseModelJson(HealthExtract, '{"conditions":["made_up"],"other":[],"reactionNow":false}')).toThrow();
    expect(() => parseModelJson(StructuredLabel, "Sorry, I cannot")).toThrow();
  });
});
