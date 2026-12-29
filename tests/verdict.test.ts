import { describe, expect, it } from "vitest";
import { makeFood } from "@/lib/foods";
import { LANGUAGE_CODES } from "@/lib/languages";
import { readOnlyNote, reasonText, type Reason } from "@/lib/reasons";
import type { Label } from "@/lib/schemas";
import { verdict, verdictTitle, type Health } from "@/lib/verdict";

const LOW = { basis: "per_100g", totalSugarsG: 2, saturatedFatG: 1, transFatG: 0, sodiumMg: 100 } as const;
const label = (text: string, extra: Partial<Label> = {}): Label => ({ text, isFoodLabel: true, product: { name: null, foods: [] }, ingredients: ["x"], mayContain: [], nutrition: LOW, ...extra });
const health = (h: Partial<Health> = {}): Health => ({ conditions: [], foods: [], other: [], noIssue: false, ...h });
const level = (l: Label, h?: Partial<Health>) => verdict(l, health(h)).level;
const OATS = label("Ingredients: Oats, Lentils, Rice, Salt");

describe("result colour", () => {
  it("is red for an allergy or a food the user avoids, even as traces", () => {
    expect(level(label("Ingredients: Rice, Peanuts"), { conditions: ["peanut_allergy"] })).toBe("red");
    expect(level(label("Ingredients: Rice. May contain nuts."), { conditions: ["tree_nut_allergy"] })).toBe("red");
    expect(level(label("Ingredients: Rice, Til"), { foods: [makeFood("sesame")] })).toBe("red");
  });
  it("is orange for high amounts, heavy ingredients and health limits", () => {
    expect(level(label("Ingredients: Rice", { nutrition: { ...LOW, totalSugarsG: 30 } }))).toBe("orange");
    expect(level(label("Ingredients: Rice", { nutrition: { ...LOW, transFatG: 1 } }))).toBe("orange");
    expect(level(label("Ingredients: Maida, Edible oil (palm), Milk"))).toBe("orange");
    expect(level(label("Ingredients: Rice, Lentils, Oats, Sugar"), { conditions: ["diabetes"] })).toBe("orange");
  });
  it("is green only when all was read and the user has answered", () => {
    expect(level(OATS, { noIssue: true })).toBe("green");
    expect(level(OATS, { conditions: ["peanut_allergy"] })).toBe("green");
    expect(level(OATS)).toBe("waiting");
  });
  it("is never green when something is missing", () => {
    const nothing = { basis: "unknown", totalSugarsG: null, saturatedFatG: null, transFatG: null, sodiumMg: null } as const;
    expect(level({ ...OATS, nutrition: nothing }, { noIssue: true })).toBe("grey");
    expect(level({ ...OATS, nutrition: { ...LOW, sodiumMg: null } }, { noIssue: true })).toBe("grey");
    expect(level({ ...OATS, nutrition: { ...LOW, basis: "per_serving" } }, { noIssue: true })).toBe("grey");
    expect(level(label("Ingredients: Rice, [unclear], Oats"), { noIssue: true })).toBe("grey");
    expect(level(label("Nutrition\nSugar 2 g", { ingredients: [] }), { noIssue: true })).toBe("grey");
    expect(level(OATS, { other: ["thyroid"] })).toBe("grey");
  });
  it("does not say 'small amounts' to someone whose allergy could not be checked", () => {
    const high = { ...LOW, totalSugarsG: 30 };
    expect(level(label("Nutrition\nSugar 30 g", { ingredients: [], nutrition: high }), { conditions: ["milk_allergy"] })).toBe("grey");
    expect(level(label("Ingredients: Sugar, [unclear]", { nutrition: high }), { conditions: ["milk_allergy"] })).toBe("grey");
    expect(level(label("Fry in ghee.\n\nIngredients: Salt, Cumin"), { conditions: ["milk_allergy"] })).toBe("grey");
    expect(level(label("Ingredients: Sugar, Rice", { nutrition: high }), { conditions: ["milk_allergy"] })).toBe("orange");
  });
  it("does not mistake harmless names or parts of another ingredient", () => {
    expect(level(label("Ingredients: Palm fruit, No added sugar oats, Rice"))).toBe("waiting");
    expect(level(label("Ingredients: Rice, Relish (cucumber, salt), Oats"))).toBe("waiting");
  });
  it("gives one reason for each issue", () =>
    expect(verdict(label("Ingredients: Peanuts. May contain nuts."), health({ conditions: ["peanut_allergy"] })).reasons.map((r) => reasonText(r, "en-IN"))).toEqual(["Peanut allergy: the ingredients include peanuts."]));
  it("never says safe, in any language", () => {
    for (const code of LANGUAGE_CODES) expect(new Set((["red", "orange", "green", "grey", "waiting"] as const).map((l) => verdictTitle(l, code))).size).toBe(5);
    expect(verdictTitle("green", "en-IN")).not.toMatch(/safe|good|healthy/i);
    expect(verdictTitle("green", "hi-IN")).not.toMatch(/सुरक्षित|अच्छा/);
  });
});

describe("reasons in the user's language", () => {
  const ALL: Reason[] = [
    ...(["has", "may", "outside", "limit"] as const).map((kind) => ({ kind, topic: "milk_allergy" as const, found: ["sugar", "salt"] })),
    { kind: "ask", topic: "kidney" }, { kind: "noMatch", topic: "coeliac" }, { kind: "high", what: "sodium", amount: "7204.97 mg", per: "ml" },
    { kind: "trans", amount: "1.5 g" }, { kind: "main", what: "palmOil" }, { kind: "noList" }, { kind: "partial" }, { kind: "amounts" }, { kind: "notHigh" },
  ];
  it.each(LANGUAGE_CODES.filter((c) => c !== "en-IN"))("%s has no English left and keeps the numbers", (code) => {
    const texts = [...ALL.map((r) => reasonText(r, code)), readOnlyNote(code)];
    expect(new Set(texts).size).toBe(texts.length);
    for (const t of texts) expect(t.replace(/\b(?:g|mg|ml)\b/g, "")).not.toMatch(/[a-z{}]/i);
    expect(reasonText(ALL[6], code)).toMatch(/100 ml.*7204\.97 mg/);
    expect(reasonText(ALL[7], code)).toContain("1.5 g");
  });
  it("keeps the printed word, so it can be found on the packet", () => {
    const say = (text: string, h: Partial<Health>) => reasonText(verdict(label(text), health(h)).reasons[0], "hi-IN");
    expect(say("Ingredients: Rice, Peanuts", { conditions: ["peanut_allergy"] })).toBe("मूंगफली से एलर्जी: सामग्री में “peanuts” है।");
    expect(say("Ingredients: Rice, Til", { foods: [makeFood("sesame")] })).toBe("तिल (sesame): सामग्री में “til” है।");
  });
});

describe("the card names every saved issue", () => {
  const said = (l: Label, h: Partial<Health>) => verdict(l, health(h)).reasons.map((r) => reasonText(r, "en-IN")).join(" ");
  it("also when it is red for another one", () => {
    const text = said(label("Ingredients: Peanuts, Maltodextrin, Rice. May contain milk."), { conditions: ["peanut_allergy", "milk_allergy", "diabetes"], other: ["thyroid"], foods: [makeFood("sesame")] });
    for (const word of ["Peanut allergy: the ingredients include", "Milk allergy: it may contain", "Diabetes: has maltodextrin", "Thyroid: not in my checked list"]) expect(text).toContain(word);
  });
  it("says when part of the list was unread", () => expect(said(label("Ingredients: Peanuts, [unclear], Rice"), { conditions: ["peanut_allergy"] })).toContain("could not be read"));
});
