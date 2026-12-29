import { describe, expect, it } from "vitest";
import { dropInvented, inventedAdditives } from "@/lib/claims";
import { assistantPrompt } from "@/lib/prompts";
import type { ChatRequest } from "@/lib/schemas";

const maggi = ["colour", "thickener", "taste enhancer", "raising agent"];
const bad = (answer: string, added = maggi, source = "Wheat flour, Colour (150d)") => inventedAdditives(answer, added, source);

describe("additives in a spoken answer", () => {
  it("catches the preservative that was invented for Maggi", () =>
    expect(bad("It has colour for its look and preservative to keep it fresh.")).toEqual(["a preservative", "something that keeps it fresh"]));
  it.each([
    ["hi", "इसमें ताज़ा रखने के लिए प्रिज़र्वेटिव है।"], ["mr", "ताजे ठेवण्यासाठी प्रिझर्वेटिव्ह आहे."], ["bn", "তাজা রাখতে প্রিজারভেটিভ আছে।"],
    ["gu", "તાજું રાખવા પ્રિઝર્વેટિવ છે."], ["kn", "ತಾಜಾ ಇಡಲು ಸಂರಕ್ಷಕ ಇದೆ."], ["pa", "ਤਾਜ਼ਾ ਰੱਖਣ ਲਈ ਪ੍ਰੀਜ਼ਰਵੇਟਿਵ ਹੈ।"], ["ta", "கெடாமல் இருக்க பதப்படுத்தி உள்ளது."],
    ["te", "తాజాగా ఉంచడానికి ప్రిజర్వేటివ్ ఉంది."], ["ml", "കേടാകാതിരിക്കാൻ പ്രിസർവേറ്റീവ് ഉണ്ട്."], ["or", "ତାଜା ରଖିବା ପାଇଁ ସଂରକ୍ଷକ ଅଛି।"],
  ])("catches it in %s", (_, answer) => {
    expect(bad(answer)).toEqual(["a preservative", "something that keeps it fresh"]);
    expect(bad(answer, ["preservative"])).toEqual([]);
  });
  it("accepts dotted letters typed either way", () => expect(bad("ता\u095bा")).toEqual(bad("ताज\u093cा")));
  it("accepts what the packet has", () => {
    expect(bad("It has colour, thickener, taste enhancer and raising agent.")).toEqual([]);
    expect(bad("An antioxidant keeps its oil fresh.", ["antioxidant"])).toEqual([]);
    expect(bad("More fresh tomato than this was used.", [], "so more fresh tomato than this was used to make it")).toEqual([]);
  });
  it("does not take orange for colour", () => { expect(bad("इसमें नारंगी का रस है।", [], "Orange juice")).toEqual([]); expect(bad("इसमें रंग है।", [], "Orange juice")).toEqual(["a colour"]); });
  it("drops only the wrong sentence", () =>
    expect(dropInvented("मैदा सबसे ज़्यादा है। इसमें प्रिज़र्वेटिव है। चीनी 1.2 ग्राम है।", maggi, "")).toBe("मैदा सबसे ज़्यादा है। चीनी 1.2 ग्राम है।"));
});

describe("what the model is told about preservatives", () => {
  const prompt = (text: string) => assistantPrompt({ language: "en-IN", conditions: [], other: [], foods: [], noIssue: false, history: [], label: {
    text, isFoodLabel: true, product: { name: null, foods: [] }, ingredients: ["x"], mayContain: [],
    nutrition: { basis: "unknown", totalSugarsG: null, saturatedFatG: null, transFatG: null, sodiumMg: null },
  } } as ChatRequest, false);
  it("names them only when the packet has one", () => {
    expect(prompt("Ingredients: Wheat flour, Colour (150d)")).not.toMatch(/preservative|fresh/i);
    expect(prompt("Ingredients: Oil, Preservative (211)")).toContain("Only a preservative");
  });
});
