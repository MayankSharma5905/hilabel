import { describe, expect, it } from "vitest";
import { dropWrongNumbers, numbersIn, numbersMatch } from "@/lib/numbers";
import { addedText, mainText, realContent, shareName, shareText } from "@/lib/realContent";
import type { Label } from "@/lib/schemas";

const label = (list: string, food?: string, words: string[] = []): Label => ({
  text: `Ingredients: ${list}`, isFoodLabel: true, product: { name: food ?? null, foods: food ? [{ name: food, words }] : [] }, ingredients: [], mayContain: [],
  nutrition: { basis: "unknown", totalSugarsG: null, saturatedFatG: null, transFatG: null, sodiumMg: null },
});
const only = (list: string, food: string, words?: string[]) => { const r = realContent(label(list, food, words)); return { ...r.foods[0], text: shareText(r.foods[0], r.partial) }; };

describe("how much of the real thing", () => {
  it("uses the printed share", () => {
    const t = only("Water, Sugar, Tomato (10%), Salt", "tomato");
    expect(t).toMatchObject({ found: "percent", percent: 10, before: ["water", "sugar"] });
    expect(t.text).toBe("The packet says 10% tomato. The other 90% is water, sugar and 1 more ingredient.");
    expect(only("Peanuts (100%)", "peanut").text).toBe("The packet says 100% peanut.");
    expect(only("Roasted peanuts (62 %), Sugar", "peanut").percent).toBe(62);
  });
  it("does not take 28% paste for 28% tomato", () => {
    const t = only("Water, Tomato paste (28%), Sugar", "tomato");
    expect(t).toMatchObject({ percent: 28, concentrated: true });
    expect(t.text).toContain("28% tomato paste");
    expect(shareName(t)).toBe("tomato paste");
    expect(t.text).toContain("more fresh tomato");
  });
  it("uses the order when no share is printed", () => {
    expect(only("Tomato, Sugar, Salt", "tomato").text).toContain("first in the list");
    const t = only("Water, Sugar, Mango pulp, Salt", "mango");
    expect(t.text).toContain("more water and sugar in it than mango");
    expect(t.text).toContain("at most about 33%");
    expect(shareText(t, false, true)).not.toMatch(/\d/);
    expect(only("Rice, Oil, Salt, Sugar, Corn, Garlic", "garlic").text).toContain("more rice, oil, salt and 2 more ingredients in it than garlic");
  });
  it("tells flavour and colour from the food", () => {
    expect(only("Water, Sugar, Mango flavour", "mango")).toMatchObject({ found: "flavour", text: "The list has mango flavour, but I did not find mango itself." });
    expect(only("Sugar, Nature identical flavouring substances (strawberry, vanilla)", "strawberry").found).toBe("flavour");
    expect(only("Water, Orange juice (5%), Orange flavour", "orange").percent).toBe(5);
  });
  it("looks inside brackets without borrowing another share", () => {
    expect(only("Water, Fruit mix (mango pulp 12%, apple), Sugar", "mango").percent).toBe(12);
    expect(only("Filling 40% (sugar, strawberry), Flour", "strawberry")).toMatchObject({ found: "order", percent: null, position: 1 });
    expect(only("Peanut chikki (jaggery (40%), peanuts), Salt", "peanut").percent).toBeNull();
  });
  it("finds other names and says when it is missing", () => {
    expect(only("आटा, टमाटर (12%)", "tomato", ["टमाटर"]).percent).toBe(12);
    expect(only("Refined wheat flour (maida), Salt", "whole wheat flour", ["atta", "whole wheat"]).found).toBe("missing");
    expect(only("Water, [unclear], Sugar", "tomato").text).toContain("could not be read");
  });
  it("checks the numbers in a spoken answer", () => {
    expect(numbersIn("३८% और 7.8 ग्राम, 1,200 mg, ௧௨")).toEqual([38, 7.8, 1200, 12]);
    expect(numbersMatch("62% मूंगफली, बाकी 38%", [62], "62% peanut. The other 38%")).toBe(true);
    expect(numbersMatch("62% मूंगफली, बाकी 32%", [62], "62% peanut. The other 38%")).toBe(false);
    expect(numbersMatch("साठ प्रतिशत मूंगफली", [62], "62% peanut")).toBe(false);
  });
  it("drops only the sentence with an invented number", () =>
    expect(dropWrongNumbers("मैदा 62% है। आटा 33% से ज़्यादा नहीं। इसमें नमक है।", "at most about 33%")).toBe("आटा 33% से ज़्यादा नहीं। इसमें नमक है।"));
  it("lists the biggest ingredients and what is added", () => {
    const r = realContent(label("Water, Sugar, Edible oil (palm), Preservative (INS 211), Thickener (INS 415), Ascorbic acid (to maintain color)"));
    expect([r.main, r.added, r.foods]).toEqual([[{ part: "", items: ["water", "sugar", "edible oil"] }], ["preservative", "thickener"], []]);
  });
});

describe("the main ingredients", () => {
  const say = (list: string) => mainText(realContent({ ...label("x"), text: list }));
  it("says only the first is the most", () => expect(say("Ingredients: Wheat flour, Oil, Salt, Sugar")).toBe("there is more wheat flour than any other ingredient, and after it come oil and salt"));
  it("keeps the parts of a product apart", () => {
    const text = say("Ingredients:\nNoodles: Wheat flour, Oil.\nTastemaker: Spices, Salt.");
    expect(text).toBe("in the part called noodles, there is more wheat flour than any other ingredient, and after it come oil; in the part called tastemaker, there is more spices than any other ingredient, and after it come salt");
  });
  it("handles a single ingredient", () => expect(say("Ingredients: Olive oil")).toBe("the list has only olive oil"));
});

describe("what the additives are for", () => {
  const say = (list: string) => addedText(realContent({ ...label("x"), text: list }));
  it("gives each kind its own purpose", () => {
    const text = say("Ingredients: Wheat flour, Guar gum, Flavour enhancer (635), Colour (150d)");
    expect(text).toBe("colour, which gives it its colour; thickener, which makes it thicker; taste enhancer, which makes its taste stronger");
    expect(text).not.toMatch(/fresh|spoil|stale/);
  });
  it("says fresh only for what keeps food", () => expect(say("Ingredients: Oil, Preservative (211), Antioxidant (320)")).toBe("preservative, which stops it spoiling soon; antioxidant, which stops its oil going stale"));
  it("knows acids and has nothing to say without additives", () => { expect(say("Ingredients: Water, Citric acid")).toContain("sour"); expect(say("Ingredients: Rice, Salt")).toBe(""); });
  it("names at most four", () => expect(say("Ingredients: Colour, Flavour, Sweetener, Preservative, Antioxidant, Emulsifier").split(";")).toHaveLength(4));
});
