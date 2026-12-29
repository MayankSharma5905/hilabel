/**
 * Splits packet text into its ingredient list (with allergen statements), nutrition table and the rest.
 * Without this, a recipe on a masala box ("add ghee") or a table row ("Sugars 0 g") looks like an ingredient.
 */
const HEADINGS =
  /(?<list>\bingr[eé]dients?\b|सामग्री|घटक|अवयव|तत्(?:त्)?व\s*[:：])|(?<allergen>\b(?:may\s+)?contains?\b|\ballerg(?:y|ens?)\b)|(?<nutrition>\bnutrition(?:al)?\b|\btypical values\b|\bapprox(?:imate|\.)? values\b|\bcalculated (?:on|in)\b|\bbasis of\b|\bper serv(?:e|ing)\b|पोषण)|(?<rest>\brecipes?\b|\bdirections?\b|\bmethod\b|\bhow to (?:use|cook|prepare)\b|\bcooking\b(?!\s+(?:oil|fat))|\bpreparation\b|\bserving suggestion|\bstor(?:e in|e at|age)\b|\bkeep (?:in|under|refrigerated|the)\b|\bmanufactured (?:by|&)|\bmarketed by\b|\bpacked by\b|\bnet (?:wt|weight|qty|quantity|content)|\bbest before\b|\bm\.?r\.?p\b|\bcustomer care\b|\bconsumer\b|\bfssai\b|विधि|निर्माता|(?<=\n)[^\S\n]*(?:step\s*)?(?:\d{1,2}\s*[.):-]\s*)?(?:(?:boil|cook|stir|simmer|break|tear|heat|empty|serve|add|open|try)\s+(?!in\b)[\p{L}\d]+|pour\s+\p{L}+)\s|\bregd\b|\bregistered office\b|\blic(?:en[cs]e)?\.?\s*no\b|\bbatch no\b|\buse by\b|\bgood to (?:know|talk|remember)\b|\bproprietary food\b|\btoll[- ]free\b|\bwww\.)|(?<gap>\n\s*\n)/giu;

/** Words that never belong to an ingredient name: sentences, cooking steps, addresses and pack details. */
const NOT_ITEM =
  /\b(?:the|is|are|your|you|this|these|that|we|our|us|please|do not|can be|helps?|enjoy|visit|minutes?|mins?|litres?|cups?|pan|limited|ltd|pvt|llp|llc|inc|regd|registered|office|road|marg|nagar|plot|batch|lic|expiry|mfd|mfg|pkd|barcode|toll|proprietary food|trademarks?|vegetarian|seasoning\.|easy to|good to|1800)\b|www\.|https?:|@|₹|\brs\.|!|^\s*(?:step\s*)?(?:\d{1,2}\s*[.):-]\s*)?(?:boil|cook|stir|simmer|pour|break|tear|heat|empty|serve|open|add|try|store|keep|shake)\s+\p{L}/iu;
/** A name plus its brackets may be long, so only the words outside brackets count. */
export function isIngredient(text: string): boolean {
  const name = text.replace(/[([{][^()[\]{}]*(?:[([{][^()[\]{}]*[)\]}][^()[\]{}]*)*[)\]}]/g, " ").trim();
  return !NOT_ITEM.test(name) && name.split(/\s+/).length <= 12;
}
/** True for a paragraph that goes on with a list, such as "Tastemaker: Mixed spices, Sugar, Salt" after "Noodles: …". */
function continuesList(paragraph: string): boolean {
  const items = paragraph.replace(/[([{][^()[\]{}]*[)\]}]/g, " ").split(/[,;]/);
  return items.length >= 3 && items.every((i) => isIngredient(i) && i.trim().split(/\s+/).length <= 7);
}

export interface Sections {
  ingredients: string;
  nutrition: string;
  rest: string;
}

export interface Span { kind: keyof Sections; from: number; to: number }

/** The sections as positions in the text, in order and without gaps. */
export function sectionSpans(text: string): Span[] {
  const out: Span[] = [];
  const hasList = [...text.matchAll(HEADINGS)].some((m) => m.groups!.list);
  // With no "Ingredients" heading, assume plain text is the list: a false alarm beats a missed allergen.
  const fallback: keyof Sections = hasList ? "rest" : "ingredients";
  let current: keyof Sections = fallback;
  let from = 0;
  let sectionStart = 0;
  const moveTo = (next: keyof Sections, at: number) => {
    out.push({ kind: current, from, to: at });
    if (next !== current) sectionStart = at;
    current = next;
    from = at;
  };
  for (const m of text.matchAll(HEADINGS)) {
    const g = m.groups!;
    if (g.list || g.allergen) moveTo("ingredients", m.index);
    else if (g.nutrition) moveTo("nutrition", m.index);
    else if (g.rest) moveTo("rest", m.index);
    // A blank line ends the list, unless it only follows the heading itself.
    else if (current === "ingredients" && m.index - sectionStart > 25 && !continuesList(text.slice(m.index + m[0].length).split(/\n\s*\n/)[0])) moveTo(fallback, m.index);
  }
  out.push({ kind: current, from, to: text.length });
  return out;
}

export function splitSections(text: string): Sections {
  const out: Sections = { ingredients: "", nutrition: "", rest: "" };
  for (const { kind, from, to } of sectionSpans(text)) out[kind] += text.slice(from, to) + "\n";
  return out;
}

/** True when the text has an "Ingredients", "Contains" or allergen heading. */
export const hasListHeading = (text: string) => [...text.matchAll(HEADINGS)].some((m) => m.groups!.list || m.groups!.allergen);

/** True when part of the ingredient list was unreadable. */
export const hasUnreadIngredients = (text: string) => /\[unclear\]/i.test(splitSections(text).ingredients);
