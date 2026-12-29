/**
 * On a blurry photo both readers invent text instead of saying they are unsure, but they invent
 * different things. So agreement between them is the sign that the text can be trusted.
 */
import { splitSections } from "./sections";

/** Document AI returns tables as HTML. Keeps one table row per line. */
export const tablesToText = (text: string) =>
  text.replace(/\s*<\/t[dh]>\s*/gi, " ").replace(/(?:<\/tr>|<br\s*\/?>)\s*/gi, "\n").replace(/<\/?(?:table|thead|tbody|tfoot|tr|t[dh])\b[^>]*>\s*/gi, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/ +\n/g, "\n");

const words = (text: string) => text.replace(/(\p{L})-\n(\p{L})/gu, "$1$2").toLowerCase().match(/\d+(?:\.\d+)?|[\p{L}\p{M}]{3,}/gu) ?? [];

/** Below this share of matching words the photo is refused. */
export const REFUSE_BELOW = 0.7;

export function compareReadings(main: string, second: string): { agreement: number; doubts: string[] } {
  const a = new Set(words(main));
  const b = new Set(words(second));
  if (!a.size || !b.size) return { agreement: 0, doubts: [] };
  const share = (of: Set<string>, within: Set<string>) => [...of].filter((w) => within.has(w)).length / of.size;
  // Address and recipe differences do not matter, so only ingredients and nutrition numbers are reported.
  const relevant = (text: string) => {
    const { ingredients, nutrition } = splitSections(text);
    return [...new Set([...words(ingredients), ...words(nutrition).filter((w) => /\d/.test(w))])].filter((w) => w !== "unclear");
  };
  return {
    // Both ways: a reader that is honest about blur returns a few sure words, which always match.
    agreement: Math.min(share(a, b), share(b, a)),
    // Words only the second reader saw may be ingredients the first one skipped.
    doubts: [...relevant(main).filter((w) => !b.has(w)), ...relevant(second).filter((w) => !a.has(w))].slice(0, 20),
  };
}
