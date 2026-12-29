import { findAdditives } from "./additives";
import { makeFood, wordPattern } from "./foods";
import { percentOf, toTable } from "./labelTable";
import type { Label } from "./schemas";
import { hasUnreadIngredients } from "./sections";

/**
 * Works out how much of the food in the product's name is really in it, such as tomato in a tomato sauce.
 * Code does this from the printed shares and the order of the list (most first), so no number can be invented.
 * It states facts only: a low share is common in sauces and drinks, and does not make a product fake.
 */
export interface FoodShare {
  name: string;
  /** percent: printed. order: only its place in the list is known. flavour: only its flavour or colour is listed. */
  found: "percent" | "order" | "flavour" | "missing";
  percent: number | null;
  /** How the packet writes it, such as "tomato paste". */
  as: string;
  /** Paste, powder and the like stand for more of the fresh food than their own weight. */
  concentrated: boolean;
  position: number;
  /** Ingredients listed earlier, so there is more of each. */
  before: string[];
  /** How many other ingredients the list has. */
  others: number;
}
export interface RealContent {
  product: string | null;
  foods: FoodShare[];
  /** The first three ingredients of the product, or of each of its first two parts, such as noodles and tastemaker. */
  main: { part: string; items: string[] }[];
  /** Kinds of things added for look, taste or shelf life. */
  added: string[];
  partial: boolean;
}

const FLAVOUR = /flavou?r|essence|aroma|colou?r|फ्लेवर|सुगंध|रंग/i;
const CONCENTRATED = /paste|puree|purée|concentrat|powder|dried|dry\b|dehydrat|extract|solids|पेस्ट|पाउडर|सूखा|सूखी/i;
const ADDED: [string, RegExp][] = [
  ["colour", /(?<!(?:maintain|retain|preserve) )(?:colou?rs?\b|colou?red\b)|रंग/i], ["flavour", /flavou?r(?:s|ing|ings)?\b(?!\s*enhanc)|essence/i],
  ["sweetener", /sweetener/i], ["preservative", /preservative|परिरक्षक/i], ["antioxidant", /antioxidant|stops oil going stale/i], ["thickener", /thicken|\bgum\b|pectin/i], ["taste enhancer", /(?:flavou?r|taste) enhancer/i],
  ["emulsifier", /emulsif|lecithin/i], ["raising agent", /raising agent|leavening/i], ["acidity regulator", /acidity regulator|acidifying|acidulant|\b(?:citric|lactic|malic|acetic) acid\b/i],
];
/** What each kind is for. Fixed here, because the model said that colour and thickener keep food fresh. */
const PURPOSE: Record<string, string> = {
  colour: "gives it its colour", flavour: "adds smell and taste", sweetener: "makes it sweet", preservative: "stops it spoiling soon",
  antioxidant: "stops its oil going stale", thickener: "makes it thicker", "taste enhancer": "makes its taste stronger",
  emulsifier: "keeps oil and water mixed", "raising agent": "makes it puff up", "acidity regulator": "controls how sour it is",
};
/** At most four, or the spoken answer gets too long. */
export const addedText = ({ added }: RealContent) => added.slice(0, 4).map((kind) => `${kind}, which ${PURPOSE[kind]}`).join("; ");

/** "Vegetable oil (palm, sunflower)" into its own name and the parts in brackets. */
function openItem(value: string) {
  const at = value.search(/[([]/);
  if (at < 0) return { head: value, parts: [] as string[] };
  const inside = value.slice(at + 1).replace(/[)\]]\s*$/, "");
  const parts: string[] = [];
  let depth = 0, part = "";
  for (const c of inside) {
    if ("([".includes(c)) depth++;
    if (")]".includes(c)) depth--;
    if (depth <= 0 && /[,;]/.test(c)) { parts.push(part); part = ""; } else part += c;
  }
  return { head: value.slice(0, at), parts: [...parts, part].map((p) => p.trim()).filter((p) => /\p{L}/u.test(p)) };
}
const plain = (value: string) => value.replace(/[([]?\s*\d+(?:[.,]\d+)?\s*%\s*[)\]]?/g, " ").replace(/[*†²¹³()[\]]/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
  // Said plainly, or maida and atta both become "wheat flour" in translation.
  .replace(/^refined wheat flour$/, "maida (refined wheat flour)").replace(/^whole wheat flour$/, "atta (whole wheat flour)");

export function realContent(label: Label): RealContent {
  const rows = toTable(label.text).ingredients;
  const items = rows.map((i) => i.value);
  // Each part has its own order, so an amount in one says nothing about the other.
  const parts = [...new Set(rows.map((i) => i.group))].slice(0, 2);
  const text = [...items, ...findAdditives(items.join(", ")).map((a) => a.name)].join("\n");
  return {
    product: label.product.name,
    main: parts.map((part) => ({ part: part.replace(/[®™]/g, "").toLowerCase(), items: rows.filter((i) => i.group === part).map((i) => plain(openItem(i.value).head)).filter(Boolean).slice(0, 3) })).filter((m) => m.items.length),
    added: ADDED.filter(([, pattern]) => pattern.test(text)).map(([kind]) => kind),
    partial: hasUnreadIngredients(label.text),
    foods: items.length ? label.product.foods.map((f) => share(makeFood(f.name, f.words), items)) : [],
  };
}

function share({ name, words }: { name: string; words: string[] }, items: string[]): FoodShare {
  const has = (value: string) => words.some((w) => wordPattern(w).test(value));
  const none: FoodShare = { name: plain(name), found: "missing", percent: null, as: "", concentrated: false, position: 0, before: [], others: items.length - 1 };
  let flavour: FoodShare | undefined;
  const real: FoodShare[] = [];
  items.forEach((item, i) => {
    const { head, parts } = openItem(item);
    // A share printed on the whole item belongs to the item, not to one of its parts.
    const own = parts.length ? percentOf(head) : percentOf(item);
    const hits = has(head) ? [{ value: head, percent: own, tag: head }] : parts.filter(has).map((p) => ({ value: p, percent: own ? undefined : percentOf(p), tag: `${head} ${p}` }));
    for (const h of hits) {
      const found: FoodShare = {
        ...none, as: plain(h.value), concentrated: CONCENTRATED.test(h.value), position: i + 1,
        percent: h.percent ? Number(h.percent.replace(",", ".")) : null, found: h.percent ? "percent" : "order",
        before: [...new Set(items.slice(0, i).map((v) => plain(openItem(v).head)).filter(Boolean))],
      };
      if (FLAVOUR.test(h.tag)) flavour ??= { ...found, found: "flavour", percent: null }; else real.push(found);
    }
  });
  // The printed share is the best answer, then the place nearest the front.
  return real.find((r) => r.percent !== null) ?? real[0] ?? flavour ?? none;
}

/** Says the order, not "most of it is flour, oil and salt": that made the third ingredient sound like a large part. */
export const mainText = ({ main }: RealContent) => main.map(({ part, items: [first, ...rest] }) =>
  `${part ? `in the part called ${part}, ` : ""}${rest.length ? `there is more ${first} than any other ingredient, and after it come ${join(rest)}` : `the list has only ${first}`}`).join("; ");

const join = (list: string[]) => list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0] ?? "";

function otherThings({ before, others }: FoodShare) {
  const named = before.slice(0, 2), left = others - named.length;
  return join([...named, ...(left > 0 ? [`${left} ${named.length ? "more" : "other"} ingredient${left > 1 ? "s" : ""}`] : [])]) || "not explained";
}

/** "Tomato paste" rather than "tomato", so that 28% paste is not read as 28% tomato. */
export const shareName = (f: FoodShare) => (f.concentrated && f.as ? f.as : f.name);

/** The facts in plain English, for the screen and for the model to say in the user's language. */
export function shareText(f: FoodShare, partial: boolean, spoken = false): string {
  const unread = partial ? " Part of the list could not be read." : "";
  if (f.found === "missing") return `I did not find ${f.name} in the ingredient list I read.${unread}`;
  if (f.found === "flavour") return `The list has ${f.as}, but I did not find ${f.name} itself.${unread}`;
  const kind = shareName(f);
  const fresh = f.concentrated ? ` This is a dried or thickened form, so more fresh ${f.name} than this was used to make it.` : "";
  if (f.percent !== null) {
    const rest = Math.round((100 - f.percent) * 10) / 10;
    return `The packet says ${f.percent}% ${kind}.${rest > 0 ? ` The other ${rest}% is ${otherThings(f)}.` : ""}${fresh}`;
  }
  if (f.position === 1) return `${kind[0].toUpperCase()}${kind.slice(1)} is first in the list, so there is more of it than of any other ingredient. The packet does not say how much.${unread}`;
  const more = f.before.length > 3 ? `${f.before.slice(0, 3).join(", ")} and ${f.before.length - 3} more ingredients` : join(f.before);
  // Not spoken: in translation "at most 33%" turned into "about 33%". The list runs from most to least, so number three can be at most a third of the whole.
  return `There is more ${more} in it than ${kind}. ${spoken ? "" : `${kind[0].toUpperCase()}${kind.slice(1)} is number ${f.position} in the list, so it is at most about ${Math.floor(100 / f.position)}%. `}The packet does not say how much.${fresh}`;
}
