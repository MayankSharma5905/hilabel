import { isIngredient, sectionSpans } from "./sections";

/**
 * Shows the packet text as tables. Every cell remembers where it sits in the text, and editing a cell edits the text.
 * So the text stays the only copy, and the allergy check always sees the user's corrections.
 */
export interface Cell { value: string; from: number; to: number }
export interface LabelTable {
  /** False when the text has no "Ingredients" heading, so no list can be shown. */
  hasList: boolean;
  /** group: the part of the product, such as "Noodles" or "Tastemaker", when the list has parts. */
  ingredients: (Cell & { percent: string; group: string })[];
  allergens: Cell[];
  nutrition: { head: string[]; rows: Cell[][] };
}

const LIST = /(?:(?:^|\n)[^\S\n]*[*•-]?[^\S\n]*ingr[eé]dients?\b(?![^\S\n]+\p{Ll})|\bingr[eé]dients?(?=\s*[:：])|(?:सामग्री|घटक|अवयव|तत्(?:त्)?व)(?=\s*[:：\n]))\s*[:：-]?\s*(?:\([^()]*descending[^()]*\)\s*)?/giu;
const ALLERGEN = /(?:may\s+(?:also\s+)?contain|contain(?:s|t)?\b(?!\s*(?:\d|approx))|allerg(?:y|ens?)\b|contient)/iuy;
const NUTRIENT = /energy|calori|protein|carbohydrate|glucide|sugar|sucre|\bfats?\b|lipide|satura|trans\b|cholesterol|sodium|\bsalt\b|fib(?:re|er)|vitamin|calcium|\biron\b|potassium|omega|fatty|ऊर्जा|प्रोटीन|कार्बोहाइड्रेट|वसा|शर्करा|चीनी|सोडियम|नमक/i;
const AMOUNT = /[<>~]?\s*\d[\d.,]*\s*(?:k?cal(?:ories)?|kj|mcg|µg|mg|gm?|ml|iu|%)?(?:\s*\/\s*\d[\d.,]*\s*(?:kcal|kj))?(?![\p{L}\d])|\b(?:nil|nd|traces?)\b|\[unclear\]/giu;

/** "Noodles: Wheat flour" names a part of the product. "Preservative: 211" names a kind of additive and stays as it is. */
const PART = /^(\p{L}[\p{L}\d\s®™&'’-]{1,40}?)\s*[:：]\s*(?=\p{L})/u;
const CLASS = /colou?r|preserv|antioxid|thicken|emulsif|regulat|stabili|enhanc|sweeten|humectant|raising|agent|mineral|vitamin|acid|contain|content|\boils?\b|\bfats?\b/i;

/** Trims spaces and end marks, keeping the position right. */
function cell(text: string, from: number, to: number): Cell {
  while (from < to && /[\s,;|]/.test(text[from])) from++;
  while (to > from && /[\s,;|]/.test(text[to - 1])) to--;
  if (/[.।]/.test(text[to - 1]) && to - from > 1) to--;
  return { value: text.slice(from, to).replace(/\s+/g, " "), from, to };
}

/**
 * Where a run of print stops being a list or an allergy statement, line by line. Packets print slogans, steps and addresses
 * right under it, often with no heading. This only trims the tables: the allergy check still reads the whole section.
 */
function runEnd(text: string, from: number, to: number, isList: boolean): number {
  let depth = 0, at = from, ended = false;
  for (const line of text.slice(from, to).split("\n")) {
    const open = depth > 0;
    // A misread bracket that never closes must not let everything in.
    const next = [...line].reduce((d, c) => ("([{".includes(c) ? d + 1 : ")]}".includes(c) ? Math.max(0, d - 1) : d), depth);
    if (at > from && line.trim() && text.slice(from, at).trim()) {
      const pieces = line.split(/[,;]|[.।]\s+/).filter((p) => p.trim());
      const isNew = ended && !/[,;:([]/.test(line);
      if (!pieces.every(isIngredient) && !(open && !/[.!]\s*$/.test(line))) return at;
      if (isList && isNew) return at;
    }
    if (line.trim()) ended = next === 0 && /[.।]\s*$/.test(line);
    depth = next;
    at += line.length + 1;
  }
  return to;
}

/** Splits at commas and full stops, but not inside brackets: "Oil (palm, sunflower)" is one ingredient. */
function splitList(text: string, from: number, to: number): (Cell & { group: string })[] {
  // A claim printed beside the heading, such as "INGREDIENTS: NO ADDED MSG", is not in the food.
  from += /^\s*(?:no|zero|without|free from)\s[^,;:.\n]*\n/i.exec(text.slice(from, to))?.[0].length ?? 0;
  const walk = (brackets: boolean) => {
    const cells: Cell[] = [];
    let depth = 0, start = from;
    for (let i = from; i < to; i++) {
      const c = text[i];
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth = Math.max(0, depth - 1);
      else if (depth && brackets) continue;
      else if (/[,;،•]/.test(c) && !(/\d/.test(text[i - 1] ?? "") && /\d/.test(text[i + 1] ?? "")) || (/[.।]/.test(c) && /^\s+\p{Lu}/u.test(text.slice(i + 1, i + 8)) && !/\b(?:no|dr|st)$/i.test(text.slice(Math.max(0, i - 3), i)))) {
        cells.push(cell(text, start, i));
        start = i + 1;
      }
    }
    cells.push(cell(text, start, to));
    return { cells, closed: depth === 0 };
  };
  const careful = walk(true);
  // A misread bracket that never closes would swallow the rest of the list.
  let { cells } = careful.closed ? careful : walk(false);
  // A list printed one per line has no commas.
  if (cells.length === 1 && text.slice(from, to).trim().split("\n").length > 2) {
    cells = [];
    let at = from;
    for (const line of text.slice(from, to).split("\n")) { cells.push(cell(text, at, at + line.length)); at += line.length + 1; }
  }
  let group = "";
  return cells.flatMap((c) => {
    // "Colour (150d) and Raising agent (500)" is two. "Natural and artificial flavours" stays one.
    const and = /[)\]](\s+(?:and|&)\s+)(?=\p{L}[^()[\]]*(?:[([][^()]*(?:\([^()]*\)[^()]*)*[)\]])?$)/iu.exec(c.value ? text.slice(c.from, c.to) : "");
    return and ? [cell(text, c.from, c.from + and.index + 1), cell(text, c.from + and.index + 1 + and[1].length, c.to)] : [c];
  }).flatMap((c, i) => {
    const part = PART.exec(text.slice(c.from, c.to));
    if (part && !CLASS.test(part[1]) && (i === 0 || /[.।\n]\s*$/.test(text.slice(from, c.from)))) {
      group = part[1].replace(/\s+/g, " ").trim();
      c = cell(text, c.from + part[0].length, c.to);
    }
    // "Contains 2% or less of: salt" is the ingredient salt, and the 2% is not its own amount.
    const lead = /^contains\s+\d[^:]*?\bof\b\s*:?\s*/i.exec(text.slice(c.from, c.to))?.[0].length;
    if (lead) c = cell(text, c.from + lead, c.to);
    return /[\p{L}\d]/u.test(c.value) ? [{ ...c, group }] : [];
  });
}

/** The share printed for the ingredient itself: "Tomato (10%)", "Tomato 10%" or "10% tomato", not a share inside a longer note. */
export const percentOf = (value: string) =>
  (/[([]\s*(\d+(?:[.,]\d+)?)\s*%\s*[)\]]/.exec(value) ?? /^(\d+(?:[.,]\d+)?)\s*%\s+\p{L}/u.exec(value) ?? /^[^()[\]]*?(\d+(?:[.,]\d+)?)\s*%$/.exec(value))?.[1];

/** Where the ingredient list stops and an allergy statement begins. "(contains antioxidant)" inside brackets is not one. */
function allergenStart(text: string, from: number, to: number): number {
  let depth = 0;
  for (let i = from; i < to; i++) {
    if ("([{".includes(text[i])) depth++;
    else if (")]}".includes(text[i])) depth = Math.max(0, depth - 1);
    else if (/\p{L}/u.test(text[i])) {
      ALLERGEN.lastIndex = i;
      const before = text.slice(from, i).replace(/[^\S\n]+$/, "").replace(/\*$/, "");
      const lineStart = before === "" || before.endsWith("\n");
      if ((lineStart || (depth === 0 && /[.।)]$/.test(before))) && !(depth > 0 && /\)/.test(text.slice(i, to))) && ALLERGEN.test(text)) return i;
    }
  }
  return to;
}

function statements(text: string, from: number, to: number): Cell[] {
  const cells: Cell[] = [];
  let start = from;
  for (const m of text.slice(from, to).matchAll(/[.।](?=\s)|\n\s*\n/g)) { cells.push(cell(text, start, from + m.index)); start = from + m.index + m[0].length; }
  cells.push(cell(text, start, to));
  return cells.filter((c) => /\p{L}{3}/u.test(c.value) && !/\b(?:portions|servings)\b/i.test(c.value));
}

function nutritionLine(line: string, at: number, text: string): Cell[][] {
  // "Vitamin D 0% • Calcium 4%" is two rows.
  const dot = line.includes("|") ? -1 : line.indexOf("•", 1);
  if (dot > 0) return [...nutritionLine(line.slice(0, dot), at, text), ...nutritionLine(line.slice(dot + 1), at + dot + 1, text)];
  const pieces = (parts: { index: number; length: number }[]) => parts.map((p) => cell(text, at + p.index, at + p.index + p.length));
  const splitBy = (re: RegExp) => {
    const out: { index: number; length: number }[] = [];
    let start = 0;
    for (const m of line.matchAll(re)) { out.push({ index: start, length: m.index - start }); start = m.index + m[0].length; }
    out.push({ index: start, length: line.length - start });
    return out;
  };
  if (line.includes("|")) {
    const cells = pieces(splitBy(/\|/g));
    if (/^\s*\|/.test(line)) cells.shift();
    if (/\|\s*$/.test(line)) cells.pop();
    return [cells];
  }
  const wide = /\t| {2,}|\s+[—–]\s+/g;
  if (line.trim().search(wide) >= 0) {
    const cells = pieces(splitBy(wide)).filter((c) => c.value);
    // "Fat 4.0 g — 6 %": the first amount is still joined to the name.
    const joined = cells[0] && /^(.*\p{L}\)?)\s+[<>~]?\d[\d.,]*\s*(?:k?cal|kj|m?g|mcg|µg|%)$/iu.exec(text.slice(cells[0].from, cells[0].to));
    if (joined) cells.splice(0, 1, cell(text, cells[0].from, cells[0].from + joined[1].length), cell(text, cells[0].from + joined[1].length, cells[0].to));
    return [cells];
  }
  const rows: Cell[][] = [];
  const lead = /^[^:]*per[^:]*:\s*/i.exec(line)?.[0].length ?? 0;
  const parts = splitBy(/,\s+(?=\p{L})/gu);
  const list = parts.length > 1 && parts.every((p) => /\d/.test(line.slice(p.index, p.index + p.length))) ? parts : [{ index: 0, length: line.length }];
  for (const p of list) {
    const begin = Math.max(p.index, lead), piece = line.slice(begin, p.index + p.length);
    const first = /(?<=[\s:)])(?:[<>~]?\s*\d|nil\b|nd\b|\[unclear\])/i.exec(piece);
    if (!first) continue;
    const rest = piece.slice(first.index), amounts = [...rest.matchAll(AMOUNT)];
    const whole = rest.replace(AMOUNT, "").trim() !== "";
    const start = at + begin, name = cell(text, start, start + first.index);
    if (name.value.endsWith(":")) { name.to--; name.value = name.value.slice(0, -1); }
    rows.push([name, ...(whole ? [cell(text, start + first.index, start + piece.length)] : amounts.map((m) => cell(text, start + first.index + m.index, start + first.index + m.index + m[0].length)))]);
  }
  return rows;
}

export function toTable(text: string): LabelTable {
  const spans = sectionSpans(text);
  const out: LabelTable = { hasList: false, ingredients: [], allergens: [], nutrition: { head: [], rows: [] } };

  const blocks: { from: number; to: number }[] = [];
  for (const s of spans) {
    if (s.kind !== "ingredients") continue;
    const last = blocks.at(-1);
    if (last && last.to === s.from) last.to = s.to; else blocks.push({ from: s.from, to: s.to });
  }
  for (const block of blocks) {
    // One character earlier, so that a heading at the start still sees the line break before it.
    const heads = [...text.matchAll(LIST)].filter((m) => m.index + m[0].length > block.from && m.index + m[0].length <= block.to);
    const parts = heads.map((m, i) => ({ list: true, from: m.index + m[0].length, to: heads[i + 1]?.index ?? block.to }));
    const before = heads.length ? Math.max(block.from, heads[0].index) : block.to;
    for (const p of [{ list: false, from: block.from, to: before }, ...parts]) {
      const allergy = allergenStart(text, p.from, p.to);
      const stop = p.list ? runEnd(text, p.from, allergy, true) : allergy;
      if (p.list) {
        out.hasList = true;
        out.ingredients.push(...splitList(text, p.from, stop).map((c) => { const p = percentOf(c.value); return { ...c, percent: p ? `${p}%` : "" }; }));
      }
      out.allergens.push(...statements(text, allergy, runEnd(text, allergy, p.to, false)));
    }
  }

  let at = 0;
  for (const line of text.split("\n")) {
    const from = at;
    at += line.length + 1;
    const pipe = line.includes("|");
    if (!line.trim() || /calories per gram/i.test(line) || /^[\s|:-]+$/.test(line)) continue;
    if (!pipe && spans.find((s) => from + line.length - 1 >= s.from && from + line.length - 1 < s.to)?.kind !== "nutrition") continue;
    for (const row of nutritionLine(line, from, text)) {
      const [name, ...values] = row;
      if (!name || !values.length) continue;
      const isHead = values.some((v) => /\bper\b|rda|daily|serv/i.test(v.value)) && !NUTRIENT.test(name.value) && !/servings? (?:per|size)/i.test(line);
      if (isHead) { if (!out.nutrition.head.length) out.nutrition.head = row.map((c) => c.value); continue; }
      const valued = values.some((v) => /\d|\bnil\b|\bnd\b|trace|\[unclear\]/i.test(v.value));
      if (/\p{L}/u.test(name.value) && (valued || (pipe && NUTRIENT.test(name.value))) && (pipe || (NUTRIENT.test(name.value) && name.value.length < 60 && !/less than$/i.test(name.value)))) out.nutrition.rows.push(row);
    }
  }
  return out;
}

/** Puts a corrected value into the text. An empty value removes the entry. */
export function editCell(text: string, { from, to }: Cell, value: string): string {
  const clean = value.replace(/[\n|]+/g, " ").trim();
  // Taking the comma after a removed ingredient keeps the list tidy.
  const end = clean ? to : to + (/^\s*[,;]/.exec(text.slice(to))?.[0].length ?? 0);
  // An empty table cell sits between two "|", so put the spaces back.
  const pad = from === to && clean ? " " : "";
  return text.slice(0, from) + pad + clean + pad + text.slice(end);
}

export function addIngredient(text: string, value: string): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean) return text;
  const last = toTable(text).ingredients.at(-1);
  return last ? `${text.slice(0, last.to)}, ${clean}${text.slice(last.to)}` : `${text}\n\nIngredients: ${clean}`;
}
