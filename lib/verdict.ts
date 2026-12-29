import type { Food } from "./foods";
import { findMatches, highNutrients, type Condition, type Finding } from "./healthRules";
import { toTable } from "./labelTable";
import type { LanguageCode } from "./languages";
import { reasonText, type Reason, type Substance, type Topic } from "./reasons";
import type { Label } from "./schemas";
import { hasUnreadIngredients } from "./sections";

/**
 * red: matches an allergy or a food the user avoids. orange: small amounts, now and then.
 * green: nothing of concern in a label that could be read in full. grey: could not be checked fully.
 * waiting: nothing found yet, but the user has not said if they have a health issue. Never shown as green.
 */
export type Level = "red" | "orange" | "green" | "grey" | "waiting";
export interface Verdict { level: Level; reasons: Reason[]; healthKnown: boolean }
export interface Health {
  conditions: readonly Condition[];
  foods: readonly Food[];
  other: readonly string[];
  /** The user said they have no health issue. */
  noIssue: boolean;
}

/**
 * Foods that matter when they are among the first three ingredients, which make up most of a product.
 * The third value: look inside brackets too, as in "Vegetable oil (palm)". Salt inside a relish is not a main ingredient.
 */
const HEAVY: [Substance, RegExp, boolean][] = [
  ["sugar", /(?<!no added )\b(?:sugars?|glucose|fructose|dextrose|syrup|jaggery)\b(?! free)|चीनी|शक्कर|गुड़/i, false],
  ["palmOil", /\bpalm(?:olein)?\b(?! (?:sugar|fruit))|पाम/i, true],
  ["hydrogenatedFat", /(?<!non[- ])\bhydrogenated\b|\bvanaspati\b|\bshortening\b|वनस्पति घी/i, true],
  ["salt", /\bsalt\b|नमक/i, false],
];

const NUTRIENT = { totalSugarsG: "sugar", saturatedFatG: "saturatedFat", sodiumMg: "sodium" } as const;
const topicOf = (f: Finding): Topic => f.condition ?? f.food ?? { text: f.title };

/** Fixed rules, so that the same label always gets the same colour. The model never chooses it. */
export function verdict(label: Label, { conditions, foods, other, noIssue }: Health): Verdict {
  const findings = findMatches(label, conditions, foods);
  const hasIssue = conditions.length + foods.length + other.length > 0;
  const healthKnown = hasIssue || noIssue;
  const items = toTable(label.text).ingredients.map((i) => i.value);
  const noList = label.ingredients.length === 0;
  const partial = hasUnreadIngredients(label.text);

  const serious = findings.filter((f) => f.severity === "avoid" || f.severity === "possible");
  // Something that must be cleared up first. For an allergy, "small amounts" would be the wrong advice here.
  const strict = foods.length > 0 || conditions.some((c) => c.endsWith("_allergy") || c === "coeliac");
  const blocked: Reason[] = [
    ...findings.filter((f) => f.severity === "check").map((f) => ({ kind: "outside" as const, topic: topicOf(f), found: f.matched.slice(0, 1) })),
    ...(strict && noList ? [{ kind: "noList" as const }] : []),
    ...(strict && !noList && partial ? [{ kind: "partial" as const }] : []),
  ];

  const high = highNutrients(label);
  const trans = label.nutrition.transFatG;
  const limits: Reason[] = [
    ...high.map((n) => ({ kind: "high" as const, what: NUTRIENT[n.key], amount: n.amount, per: n.per })),
    ...(trans !== null && trans > 0 ? [{ kind: "trans" as const, amount: `${trans} g` }] : []),
    ...HEAVY.filter(([, pattern, inside]) => items.slice(0, 3).some((i) => pattern.test(inside ? i : i.split(/[([]/)[0]))).map(([what]) => ({ kind: "main" as const, what })),
    ...findings.filter((f) => f.severity === "caution" && !high.some((n) => f.matched[0] === n.text) && !f.matched[0].startsWith("trans fat")).map((f) => ({ kind: "limit" as const, topic: topicOf(f), found: f.matched.slice(0, 2) })),
  ];
  const unlisted: Reason[] = other.map((text) => ({ kind: "ask", topic: { text } }));
  if (serious.length) {
    // One reason for each health issue; the surest one comes first. The card is the only place that lists the rest, so nothing is left out.
    const main: Reason[] = serious.filter((f, i) => serious.findIndex((g) => g.title === f.title) === i)
      .map((f) => ({ kind: f.severity === "avoid" ? "has" : "may", topic: topicOf(f), found: f.matched.slice(0, 1) }));
    return { level: "red", healthKnown, reasons: [...main, ...blocked, ...limits, ...unlisted] };
  }
  if (blocked.length) return { level: "grey", healthKnown, reasons: [...blocked, ...limits, ...unlisted] };
  if (limits.length) return { level: "orange", healthKnown, reasons: [...limits, ...unlisted] };
  if (!healthKnown) return { level: "waiting", healthKnown, reasons: [] };

  // Green needs a full reading: silence from a photo that did not show something is not good news.
  const n = label.nutrition;
  const judged = (n.basis === "per_100g" || n.basis === "per_100ml") && n.totalSugarsG !== null && n.saturatedFatG !== null && n.sodiumMg !== null;
  const missing: Reason[] = [
    ...unlisted,
    ...(noList ? [{ kind: "noList" as const }] : partial ? [{ kind: "partial" as const }] : []),
    ...(judged ? [] : [{ kind: "amounts" as const }]),
  ];
  if (missing.length) return { level: "grey", healthKnown, reasons: missing };
  return { level: "green", healthKnown, reasons: [...[...conditions, ...foods].map((topic) => ({ kind: "noMatch" as const, topic })), { kind: "notHigh" }] };
}

/** Shown in the user's language. Kept short and never "safe". To be checked by native speakers. */
const TITLES: Record<LanguageCode, Record<Level, string>> = {
  "en-IN": { red: "Not for you", orange: "Only now and then, in small amounts", green: "No big concern found", grey: "Check the packet first", waiting: "Not checked for your health yet" },
  "hi-IN": { red: "यह आपके लिए नहीं है", orange: "कभी-कभी और कम मात्रा में लें", green: "कोई बड़ी चिंता नहीं मिली", grey: "पहले पैकेट खुद जांच लें", waiting: "आपकी सेहत के हिसाब से अभी जांच नहीं हुई" },
  "bn-IN": { red: "এটি আপনার জন্য নয়", orange: "মাঝে মাঝে, অল্প পরিমাণে খান", green: "বড় কোনো চিন্তার বিষয় পাওয়া যায়নি", grey: "আগে প্যাকেটটি নিজে দেখে নিন", waiting: "আপনার স্বাস্থ্য অনুযায়ী এখনও দেখা হয়নি" },
  "gu-IN": { red: "આ તમારા માટે નથી", orange: "ક્યારેક અને ઓછી માત્રામાં લો", green: "કોઈ મોટી ચિંતા મળી નથી", grey: "પહેલા પેકેટ જાતે તપાસો", waiting: "તમારા સ્વાસ્થ્ય મુજબ હજી તપાસ થઈ નથી" },
  "kn-IN": { red: "ಇದು ನಿಮಗೆ ಸೂಕ್ತವಲ್ಲ", orange: "ಆಗಾಗ ಮಾತ್ರ, ಕಡಿಮೆ ಪ್ರಮಾಣದಲ್ಲಿ ಸೇವಿಸಿ", green: "ದೊಡ್ಡ ಚಿಂತೆಯ ವಿಷಯ ಕಂಡುಬಂದಿಲ್ಲ", grey: "ಮೊದಲು ಪ್ಯಾಕೆಟ್ ಅನ್ನು ನೀವೇ ಪರಿಶೀಲಿಸಿ", waiting: "ನಿಮ್ಮ ಆರೋಗ್ಯಕ್ಕೆ ತಕ್ಕಂತೆ ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ" },
  "ml-IN": { red: "ഇത് നിങ്ങൾക്ക് പറ്റിയതല്ല", orange: "വല്ലപ്പോഴും, കുറഞ്ഞ അളവിൽ മാത്രം", green: "വലിയ ആശങ്കയൊന്നും കണ്ടില്ല", grey: "ആദ്യം പാക്കറ്റ് സ്വയം പരിശോധിക്കുക", waiting: "നിങ്ങളുടെ ആരോഗ്യത്തിനനുസരിച്ച് ഇതുവരെ പരിശോധിച്ചിട്ടില്ല" },
  "mr-IN": { red: "हे तुमच्यासाठी नाही", orange: "कधीतरी आणि कमी प्रमाणात घ्या", green: "मोठी काळजीची गोष्ट आढळली नाही", grey: "आधी पॅकेट स्वतः तपासा", waiting: "तुमच्या आरोग्यानुसार अजून तपासले नाही" },
  "od-IN": { red: "ଏହା ଆପଣଙ୍କ ପାଇଁ ନୁହେଁ", orange: "ବେଳେବେଳେ ଓ କମ୍ ପରିମାଣରେ ଖାଆନ୍ତୁ", green: "କୌଣସି ବଡ଼ ଚିନ୍ତାର ବିଷୟ ମିଳିଲା ନାହିଁ", grey: "ପ୍ରଥମେ ପ୍ୟାକେଟ୍ ନିଜେ ଯାଞ୍ଚ କରନ୍ତୁ", waiting: "ଆପଣଙ୍କ ସ୍ୱାସ୍ଥ୍ୟ ଅନୁସାରେ ଏପର୍ଯ୍ୟନ୍ତ ଯାଞ୍ଚ ହୋଇନାହିଁ" },
  "pa-IN": { red: "ਇਹ ਤੁਹਾਡੇ ਲਈ ਨਹੀਂ ਹੈ", orange: "ਕਦੇ-ਕਦੇ ਅਤੇ ਘੱਟ ਮਾਤਰਾ ਵਿੱਚ ਲਓ", green: "ਕੋਈ ਵੱਡੀ ਚਿੰਤਾ ਨਹੀਂ ਮਿਲੀ", grey: "ਪਹਿਲਾਂ ਪੈਕੇਟ ਆਪ ਜਾਂਚ ਲਓ", waiting: "ਤੁਹਾਡੀ ਸਿਹਤ ਦੇ ਹਿਸਾਬ ਨਾਲ ਅਜੇ ਜਾਂਚ ਨਹੀਂ ਹੋਈ" },
  "ta-IN": { red: "இது உங்களுக்கு ஏற்றதல்ல", orange: "எப்போதாவது, குறைந்த அளவில் மட்டும்", green: "பெரிய கவலை எதுவும் காணப்படவில்லை", grey: "முதலில் பாக்கெட்டை நீங்களே சரிபார்க்கவும்", waiting: "உங்கள் உடல்நலத்திற்கேற்ப இன்னும் சரிபார்க்கவில்லை" },
  "te-IN": { red: "ఇది మీకు తగినది కాదు", orange: "అప్పుడప్పుడు, తక్కువ మోతాదులో మాత్రమే", green: "పెద్ద ఆందోళన ఏదీ కనిపించలేదు", grey: "ముందు ప్యాకెట్‌ను మీరే సరిచూసుకోండి", waiting: "మీ ఆరోగ్యానికి తగినట్లు ఇంకా తనిఖీ చేయలేదు" },
};
export const verdictTitle = (level: Level, language: LanguageCode) => TITLES[language][level];

/** What the assistant should say at the end, so that the voice and the colour agree. */
export function verdictToSay({ level, reasons }: Verdict): string {
  const why = reasons.slice(0, 2).map((r) => reasonText(r, "en-IN")).join(" ");
  if (level === "orange") return `End by saying it is better to have this only now and then and in small amounts. Reason: ${why}`;
  if (level === "grey") return `End by saying you could not check this fully, so they should check the packet themselves first. Reason: ${why}`;
  if (level === "green") return "End by saying you found no big concern in what you could read on the packet. Do not turn this into calling it safe, healthy or good.";
  return "";
}
