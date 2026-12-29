import { z } from "zod";

/** A food or ingredient the user says troubles them, with every name to look for on a packet. */
export const Food = z.object({ name: z.string().trim().min(1).max(60), words: z.array(z.string().trim().min(1).max(60)).max(30) });
export type Food = z.infer<typeof Food>;
export const MAX_FOODS = 15;

/** Names known in advance, so common foods do not depend on what the model remembers. */
const KNOWN: string[][] = [
  ["sesame", "til", "gingelly", "tahini", "sesamum", "तिल", "எள்", "నువ్వులు", "তিল", "તલ", "ਤਿਲ", "ಎಳ್ಳು", "എള്ള്", "ରାଶି", "तीळ"],
  ["mustard", "sarson", "rai", "सरसों", "राई", "கடுகு", "ఆవాలు", "সরিষা", "સરસવ", "રાઈ", "ਸਰ੍ਹੋਂ", "ಸಾಸಿವೆ", "കടുക്", "ସୋରିଷ", "मोहरी"],
  ["garlic", "lahsun", "lasun", "लहसुन", "लसूण"],
  ["onion", "pyaz", "pyaaz", "kanda", "shallot", "प्याज", "प्याज़", "कांदा"],
  ["coconut", "nariyal", "copra", "नारियल", "खोपरा"],
  ["corn", "maize", "makka", "cornstarch", "cornflour", "मक्का"],
  ["palm oil", "palm", "palmolein", "palm olein", "palm kernel", "पाम", "ताड़"],
  ["msg", "monosodium glutamate", "ajinomoto", "INS 621", "अजीनोमोटो"],
  ["gelatin", "gelatine", "जिलेटिन"],
  ["mushroom", "khumb", "मशरूम"],
  ["chickpea", "chana", "besan", "gram flour", "bengal gram", "चना", "बेसन"],
  ["brinjal", "eggplant", "aubergine", "baingan", "बैंगन"],
  ["chilli", "chili", "chillies", "chilies", "mirch", "मिर्च"],
  ["sulphite", "sulfite", "sulphur dioxide", "sulfur dioxide", "metabisulphite", "metabisulfite", "INS 220", "INS 221", "INS 222", "INS 223", "INS 224"],
  ["artificial colour", "artificial color", "synthetic colour", "synthetic color", "synthetic food colour", "synthetic food colours", "INS 102", "INS 110", "INS 122", "INS 124", "INS 129", "INS 133", "tartrazine", "sunset yellow", "carmoisine", "ponceau", "allura red", "brilliant blue"],
];
/** Too broad to look for by themselves: they would match almost every packet. */
const TOO_BROAD = new Set(["oil", "seed", "seeds", "powder", "spice", "spices", "food", "foods", "flour", "extract", "additive", "colour", "color", "allergy", "paste", "sauce", "ingredient"]);
const NOT_FOOD = /^(?:dust|pollen|skin|food|drugs?|medicines?|penicillin|pets?|cats?|dogs?|latex|smoke|sun|cold|nose|nasal|season(?:al)?|some\w*|any\w*|severe|mild)\b/i;

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" }) === 0;

/** Matches the whole word only, in any script, with an optional English plural. Short words only take "s", so "til" does not match "tiles". */
export function wordPattern(word: string): RegExp {
  const body = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]*");
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${body}${!/[a-z]$/i.test(word) ? "" : body.length > 3 ? "(?:e?s)?" : "s?"}(?![\\p{L}\\p{M}\\p{N}])`, "giu");
}

/** Cleans the names and adds the known ones. */
export function makeFood(name: string, words: readonly string[] = []): Food {
  const clean = name.trim().slice(0, 60);
  const given = [clean, ...words.map((w) => w.trim().slice(0, 60))].filter((w) => w.length >= (/^[\x00-\x7F]*$/.test(w) ? 3 : 2));
  // Only the name itself pulls in a known list: one stray word from the model must not add another food.
  const known = KNOWN.filter((list) => list.some((k) => wordPattern(k).test(clean))).flat();
  const all: string[] = [];
  for (const w of [...given, ...known]) {
    if ((w === clean || !TOO_BROAD.has(w.toLowerCase())) && !all.some((x) => same(x, w))) all.push(w);
  }
  return { name: clean, words: (all.length ? all : [clean]).slice(0, 30) };
}

/** Adds new foods. One already in the list keeps the names the user edited. */
export function mergeFoods(current: readonly Food[], added: readonly Food[]): Food[] {
  const out = [...current];
  for (const food of added) {
    const at = out.findIndex((f) => [f.name, ...f.words].some((w) => same(w, food.name)) || food.words.some((w) => same(w, f.name)));
    if (at < 0) out.push(food);
    else if (!current.includes(out[at])) out[at] = makeFood(out[at].name, [...out[at].words, ...food.words]);
  }
  return out.slice(0, MAX_FOODS);
}

/** Finds the food in phrases such as "sesame allergy" or "allergic to garlic", in case the model did not list it as a food. */
export function foodInIssue(phrase: string): string | null {
  const m = /^(.+?)\s+(?:allergy|intolerance|sensitivity)$/i.exec(phrase.trim()) ?? /^(?:allerg(?:y|ic)|intoleran(?:t|ce)|sensitiv(?:e|ity)) to\s+(.+)$/i.exec(phrase.trim());
  return m && !NOT_FOOD.test(m[1]) ? m[1] : null;
}
