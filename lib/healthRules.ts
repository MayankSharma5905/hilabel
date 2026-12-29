import { findAdditives } from "./additives";
import { foodInIssue, makeFood, mergeFoods, wordPattern, type Food } from "./foods";
import type { Label } from "./schemas";
import { splitSections } from "./sections";

/**
 * PROTOTYPE RULES: not yet reviewed by a doctor or dietitian.
 * Code decides what matches; the model only explains the matches.
 */
export const CONDITIONS = {
  diabetes: "Diabetes",
  hypertension: "High blood pressure",
  cholesterol: "High cholesterol",
  kidney: "Kidney disease",
  coeliac: "Coeliac / gluten",
  lactose: "Lactose intolerance",
  milk_allergy: "Milk allergy",
  peanut_allergy: "Peanut allergy",
  tree_nut_allergy: "Tree nut allergy",
  soy_allergy: "Soy allergy",
  egg_allergy: "Egg allergy",
  fish_allergy: "Fish allergy",
  shellfish_allergy: "Shellfish allergy",
} as const;
export type Condition = keyof typeof CONDITIONS;
export const CONDITION_IDS = Object.keys(CONDITIONS) as [Condition, ...Condition[]];

const PHRASES: [RegExp, Condition[]][] = [
  [/\b(?:pea ?nuts?|ground ?nuts?)\b/i, ["peanut_allergy"]],
  [/\b(?:tree ?nuts?|almonds?|cashews?|walnuts?|pistachios?|hazelnuts?)\b/i, ["tree_nut_allergy"]],
  [/(?<!\btree )\bnuts?\b/i, ["peanut_allergy", "tree_nut_allergy"]],
  [/\blactose\b/i, ["lactose"]],
  [/(?<!\b(?:coconut|soya?|almond|oat|rice|cashew) )\b(?:milk|dairy|casein|whey)\b/i, ["milk_allergy"]],
  [/\bsoya?(?:beans?)?\b/i, ["soy_allergy"]],
  [/\beggs?\b/i, ["egg_allergy"]],
  [/\bfish\b/i, ["fish_allergy"]],
  [/\b(?:shell ?fish|prawns?|shrimps?|crabs?|lobsters?|crustaceans?|seafood)\b/i, ["shellfish_allergy"]],
  [/\bsea ?food\b/i, ["fish_allergy"]],
  [/\b(?:c(?:o)?eliac|gluten|wheat)\b/i, ["coeliac"]],
  [/(?<!insipidus )\b(?:diabet\w*|high (?:blood )?sugar)\b(?! insipidus)/i, ["diabetes"]],
  [/\b(?:hypertension|high (?:blood pressure|bp))\b/i, ["hypertension"]],
  [/\bcholesterol\b/i, ["cholesterol"]],
  [/\b(?:kidney|renal|ckd)\b/i, ["kidney"]],
];

/**
 * Puts each issue where code can check it. "Peanut allergy" filed under "other" or "foods" moves to the checked list,
 * and "sesame allergy" filed under "other" becomes a food to look for.
 */
export function sortHealthIssues(conditions: readonly Condition[], other: readonly string[], foods: readonly Food[] = [], saved: readonly Food[] = []) {
  const known = new Set(conditions);
  const isKnown = (phrase: string) => {
    const ids = PHRASES.filter(([pattern]) => pattern.test(phrase)).flatMap(([, list]) => list);
    ids.forEach((id) => known.add(id));
    return ids.length > 0;
  };
  const added = foods.filter((f) => f.name.trim() && !isKnown(f.name)).map((f) => makeFood(f.name, f.words));
  const rest = other.filter((phrase) => {
    if (isKnown(phrase)) return false;
    const food = foodInIssue(phrase);
    if (food) added.push(makeFood(food));
    // Already covered by a food, as in "sesame allergy" beside the food "sesame".
    return !food && !added.some((f) => f.words.some((w) => wordPattern(w).test(phrase)));
  });
  return { conditions: [...known], other: rest.filter((o, i) => rest.findIndex((r) => r.toLowerCase() === o.toLowerCase()) === i).slice(0, 10), foods: mergeFoods(saved, added) };
}

/**
 * avoid = named allergen in the ingredients; possible = "may contain" or unclear source;
 * check = allergen named elsewhere on the packet, such as in a recipe; caution = limit it
 */
export type Severity = "avoid" | "possible" | "check" | "caution";
export interface Finding {
  /** Set for a food the user added. */
  food?: Food;
  /** Missing for a food the user added. */
  condition?: Condition;
  /** The health issue or food, as shown to the user. */
  title: string;
  severity: Severity;
  matched: string[];
  reason: string;
  source: string;
}

interface IngredientRule {
  condition: Condition;
  pattern: RegExp | RegExp[];
  severity: Severity;
  reason: string;
  source: string;
  /** Allergens and gluten are also checked in "may contain" statements. */
  trace?: boolean;
  additives?: string[];
}

const FSSAI = "FSSAI Labelling and Display Regulations 2020, allergen list";
const WHO_SUGAR = "WHO guideline on free sugars, 2015";
const WHO_SODIUM = "WHO guideline on sodium, 2012";
const WHO_FAT = "WHO guideline on saturated and trans fat, 2023";
const KDIGO = "KDIGO kidney disease guideline, 2024";
const UK_FOP = "UK front-of-pack nutrition label guidance, 'high' level";

const MILK =
  /(?<!\b(?:coconut|soya?|soybean|almond|oat|rice|cashew)\s)\bmilk\b|\b(?:whey|casein(?:ate)?s?|(?:sodium|calcium) caseinate|lactose|lactalbumin|ghee|curd|yogh?urt|paneer|khoa|mawa|cheese|butter ?milk|butter ?fat|cream(?! of tartar)|dairy)\b|(?<!\b(?:cocoa|peanut|shea|nut|almond|cashew|mango|kokum)\s)\bbutter\b|दूध|मक्खन|पनीर|दही|मट्ठा/gi;
const PEANUT = /\b(?:pea ?nuts?|ground ?nuts?|monkey nuts?|arachis|moong ?phall?i|mungfali)\b|मूंगफली|मूँगफली/gi;
const TREE_NUT =
  /\b(?:almonds?|cashew(?: ?nuts?)?s?|walnuts?|pistachios?|pista|hazelnuts?|pecans?|macadamias?|brazil nuts?|pine nuts?|badam|kaju|akhrot|tree nuts?|praline|marzipan|nut paste)\b|बादाम|काजू|अखरोट|पिस्ता/gi;
/** A bare "nuts" could mean peanuts or tree nuts, so both allergies are warned. */
const GENERIC_NUTS = /(?<!\b(?:pea|ground|tree|monkey|pine|brazil|cashew)\s)\bnuts?\b/gi;
const SOY = /\b(?:soya?|soya?beans?|tofu|edamame|tempeh|miso)\b|सोया/gi;
const EGG = /\b(?:eggs?|albumen|ovalbumin|mayonnaise|meringue)\b|अंडा|अंडे|अण्डा/gi;
const FISH = /\b(?:fish|anchov(?:y|ies)|tuna|salmon|sardines?|mackerel|cod|isinglass)\b|मछली/gi;
const SHELLFISH =
  /\b(?:shell ?fish|crustaceans?|prawns?|shrimps?|crabs?|lobsters?|crayfish|krill|mollus[ck]s?|oysters?|mussels?|squid|clams?|scallops?)\b|झींगा|केकड़ा/gi;
const GLUTEN =
  /\b(?:wheat|maida|atta|suji|sooji|rava|semolina|barley|rye|oats?|malt(?:ed)?|gluten|seitan|spelt|durum|dalia|triticale|bulgu?r|couscous)\b|गेहूं|गेहूँ|मैदा|आटा|सूजी|जौ/gi;

const allergy = (condition: Condition, pattern: RegExp, what: string): IngredientRule => ({
  condition, pattern, severity: "avoid", trace: true, source: FSSAI,
  reason: `Contains ${what}, which may cause an allergic reaction. This can be serious even in small amounts.`,
});
const nuts = (condition: Condition): IngredientRule => ({
  ...allergy(condition, GENERIC_NUTS, "nuts"),
  reason: "The label says nuts without saying which kind, so it may include the one you are allergic to.",
});

const RULES: IngredientRule[] = [
  allergy("milk_allergy", MILK, "milk protein"),
  allergy("peanut_allergy", PEANUT, "peanut"),
  allergy("tree_nut_allergy", TREE_NUT, "tree nuts"),
  nuts("peanut_allergy"),
  nuts("tree_nut_allergy"),
  allergy("soy_allergy", SOY, "soy"),
  {
    condition: "soy_allergy", pattern: /(?<!\b(?:sunflower|soya?|egg)\s)\blecithin\b/gi, additives: ["322"], severity: "possible",
    source: FSSAI, reason: "Lecithin is often made from soy, and the label may not say the source.",
  },
  allergy("egg_allergy", EGG, "egg"),
  allergy("fish_allergy", FISH, "fish"),
  allergy("shellfish_allergy", SHELLFISH, "shellfish"),
  {
    condition: "coeliac", pattern: GLUTEN, severity: "avoid", trace: true, source: FSSAI,
    reason: "Contains a gluten grain, or oats that may carry gluten. Gluten may damage the gut in coeliac disease.",
  },
  {
    condition: "lactose", pattern: MILK, severity: "caution", source: FSSAI,
    reason: "Contains a milk ingredient that may have lactose, which may cause gas, stomach pain or loose motions.",
  },
  {
    condition: "diabetes", severity: "caution", source: WHO_SUGAR,
    pattern: /(?<!no added )\bsugars?\b(?! alcohols?)|\b(?:jaggery|gur|honey|glucose|dextrose|fructose|sucrose|maltose|molasses|treacle|syrup|golden syrup|fruit juice concentrate)\b|चीनी|शक्कर|गुड़|शहद|ग्लूकोज/gi,
    reason: "Added sugar may raise blood sugar quickly.",
  },
  {
    condition: "diabetes", severity: "caution", source: "International glycaemic index tables, 2021",
    pattern: /\b(?:maltodextrin|maida|refined (?:wheat )?flour|corn ?starch|modified starch|rice flour|tapioca)\b|मैदा/gi,
    reason: "Refined starch may raise blood sugar quickly, even though it is not listed as sugar.",
  },
  {
    condition: "hypertension", severity: "caution", source: WHO_SODIUM,
    pattern: /(?<!no added )\b(?:salt|monosodium glutamate|msg|sodium (?:bicarbonate|benzoate|nitrite|citrate))\b|नमक/gi,
    additives: ["621", "211", "250", "331", "339", "500"],
    reason: "Adds sodium, and too much sodium may raise blood pressure.",
  },
  {
    condition: "cholesterol", severity: "caution", source: WHO_FAT,
    pattern: /\b(?:palm(?:olein| oil| kernel oil| fat)?|coconut oil|vanaspati|hydrogenated|interesterified|shortening|margarine|ghee|lard|tallow|butter ?fat)\b|(?<!\b(?:cocoa|peanut|nut|almond|cashew)\s)\bbutter\b|वनस्पति|पाम/gi,
    reason: "This fat is high in saturated or trans fat, which may raise LDL (bad) cholesterol.",
  },
  {
    condition: "kidney", severity: "caution", source: KDIGO,
    pattern: /\b\w*phosphates?\b|\bphosphoric acid\b/gi, additives: ["338", "339", "340", "341", "450", "451", "452"],
    reason: "Phosphate additives are absorbed easily, and damaged kidneys may not remove the extra.",
  },
  {
    condition: "kidney", severity: "caution", source: KDIGO,
    pattern: /\bpotassium (?:chloride|carbonate|citrate|sorbate)\b/gi, additives: ["508", "501", "340"],
    reason: "Adds potassium, which may build up in the blood when kidneys are weak.",
  },
  {
    condition: "kidney", severity: "caution", source: KDIGO, pattern: /(?<!no added )\bsalt\b|नमक/gi,
    reason: "Extra salt may cause fluid build-up and strain on the kidneys.",
  },
];

type NutrientKey = "totalSugarsG" | "saturatedFatG" | "sodiumMg";
const LIMITS: { key: NutrientKey; per100g: number; per100ml: number; label: string; unit: string; conditions: Condition[]; reason: string }[] = [
  { key: "totalSugarsG", per100g: 22.5, per100ml: 11.25, label: "sugar", unit: "g", conditions: ["diabetes"], reason: "The amount of sugar is high." },
  { key: "saturatedFatG", per100g: 5, per100ml: 2.5, label: "saturated fat", unit: "g", conditions: ["cholesterol"], reason: "The amount of saturated fat is high." },
  // 1.5 g salt per 100 g and 0.75 g per 100 ml, converted to sodium.
  { key: "sodiumMg", per100g: 600, per100ml: 300, label: "sodium", unit: "mg", conditions: ["hypertension", "kidney"], reason: "The amount of sodium is high." },
];

/** Nutrients above the "high" level. Only judged when the label gives values per 100 g or 100 ml. */
export function highNutrients(label: Label) {
  const { basis } = label.nutrition;
  if (basis !== "per_100g" && basis !== "per_100ml") return [];
  return LIMITS.flatMap((l) => {
    const value = label.nutrition[l.key];
    const limit = basis === "per_100g" ? l.per100g : l.per100ml;
    return value !== null && value > limit
      ? [{ ...l, amount: `${value} ${l.unit}`, per: basis === "per_100g" ? "g" as const : "ml" as const, text: `${l.label} ${value} ${l.unit} per 100 ${basis === "per_100g" ? "g" : "ml"}` }]
      : [];
  });
}

const TRACE_START =
  /\b(?:may\s+(?:also\s+)?contain|(?:may have |contains? )?traces? of|(?:made|manufactured|processed|produced|packed)\s+(?:in|on)\s+(?:(?:an?|the|shared|same)\s+)*(?:facility|plant|factory|equipment|line|unit|machinery|machines?|premises)|also\s+(?:processes|handles)|shared equipment|allergen information: may)|हो सकता है|हो सकते हैं/gi;

/** Splits off "may contain" statements: from the phrase to the next full stop or blank line. */
export function splitTraces(text: string): { main: string; traces: string } {
  const traces: string[] = [];
  const parts = text.split(/(?<=[.;।])\s+|\n\s*\n/).map((part) => {
    TRACE_START.lastIndex = 0;
    const m = TRACE_START.exec(part);
    if (!m) return part;
    // Hindi puts the phrase after the food, so the whole sentence is the trace statement.
    const at = /[\u0900-\u097F]/.test(m[0]) ? 0 : m.index;
    traces.push(part.slice(at));
    return part.slice(0, at);
  });
  return { main: parts.join("\n"), traces: traces.join("\n") };
}

/** Removes "gluten-free", "dairy free", "Gluten: not detected" and similar, so the claim does not look like the ingredient. */
const dropFreeClaims = (t: string) =>
  t.replace(/\b[a-z]+[- ]free\b/gi, " ")
    // Only these words: "no added sugar peanuts" still has peanuts.
    .replace(/\bno (?:added |artificial )+(?:msg|monosodium glutamate|colou?rs?|flavou?rs?|preservatives?|sweeteners?)\b/gi, " ").replace(/\bgluten\b[^\p{L}\n\d]*(?:nd|nil|not detected|0(?:\.0+)?)(?![\p{L}\d.])/giu, " ");
/** Removes table rows such as "Total Sugars 0 g". A percentage is kept, as in "Sugar (25%)". */
const dropNutritionRows = (t: string) =>
  t.replace(/\b(?:(?:total|added|of which)\s+)?(?:sugars?|salt|sodium)\b[\s:|,<>-]*(?:\(m?g\)[\s:|<>-]*)?(?:nil\b|\d+(?:\.\d+)?\s*m?g\b)/gi, " ");

function matches(pattern: RegExp | RegExp[], text: string): string[] {
  return [pattern].flat().flatMap((p) => [...text.matchAll(p)].map((m) => m[0].toLowerCase().trim()));
}
const unique = (list: string[]) => [...new Set(list)];

type SearchRule = Omit<IngredientRule, "condition"> & { condition?: Condition; food?: Food; title: string };
const foodRule = (food: Food): SearchRule => ({
  food, title: food.name, severity: "avoid", trace: true, pattern: food.words.map(wordPattern), source: "Added by you",
  reason: "You said this food causes you trouble, and it is in the ingredient list.",
  // "INS 621" is looked for as an additive number, so it is found however the packet writes it.
  additives: food.words.flatMap((w) => /^(?:INS|E)[\s-]?(\d{3})$/i.exec(w)?.[1] ?? []),
});

export function findMatches(label: Label, conditions: readonly Condition[], foods: readonly Food[] = []): Finding[] {
  // The user-checked text is searched directly, so an ingredient the model forgot is still found.
  const raw = splitTraces(dropFreeClaims(label.text));
  const sections = splitSections(raw.main);
  const listed = dropNutritionRows(sections.ingredients);
  const main = [listed, ...label.ingredients.map(dropFreeClaims)].join("\n");
  const traces = [raw.traces, ...label.mayContain.map(dropFreeClaims)].join("\n");
  const additives = findAdditives(listed);
  const findings: Finding[] = [];

  const rules: SearchRule[] = [
    ...RULES.filter((r) => conditions.includes(r.condition)).map((r) => ({ ...r, title: CONDITIONS[r.condition] })),
    ...foods.map(foodRule),
  ];
  for (const rule of rules) {
    const { condition, food, title, source } = rule;
    const hits = unique([
      ...matches(rule.pattern, main),
      ...additives.filter((a) => rule.additives?.includes(a.code.slice(0, 3))).map((a) => `INS ${a.code} (${a.name})`),
    ]);
    if (hits.length) {
      findings.push({ condition, food, title, source, severity: rule.severity, matched: hits, reason: rule.reason });
    }
    const elsewhere = rule.trace && !hits.length ? unique(matches(rule.pattern, sections.rest + "\n" + sections.nutrition)) : [];
    if (elsewhere.length) {
      findings.push({
        condition, food, title, source, severity: "check", matched: elsewhere,
        reason: "This is written on the packet but not in the ingredient list I read. It may only be a recipe or serving idea. Please check the list yourself.",
      });
    }
    const traceHits = rule.trace ? unique(matches(rule.pattern, traces)).filter((h) => !hits.includes(h)) : [];
    if (traceHits.length) {
      findings.push({
        condition, food, title, source, severity: "possible", matched: traceHits,
        reason: "The label says it may contain this, or shares equipment with it. Even traces may cause a reaction.",
      });
    }
  }

  for (const n of highNutrients(label)) {
    for (const condition of n.conditions) {
      if (conditions.includes(condition)) {
        findings.push({ condition, title: CONDITIONS[condition], severity: "caution", matched: [n.text], reason: n.reason, source: UK_FOP });
      }
    }
  }
  const trans = label.nutrition.transFatG;
  if (conditions.includes("cholesterol") && trans !== null && trans > 0) {
    findings.push({
      condition: "cholesterol", title: CONDITIONS.cholesterol, severity: "caution", matched: [`trans fat ${trans} g`], source: WHO_FAT,
      reason: "Trans fat may raise bad cholesterol and heart risk, even in small amounts.",
    });
  }

  const order: Severity[] = ["avoid", "possible", "check", "caution"];
  return findings.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
}
