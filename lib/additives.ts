/** Plain names for INS / E numbers often seen on Indian packets. */
export const ADDITIVES: Record<string, string> = {
  "100": "turmeric colour (curcumin)", "102": "tartrazine, a yellow colour", "110": "sunset yellow colour",
  "122": "carmoisine, a red colour", "124": "ponceau 4R, a red colour", "129": "allura red colour",
  "133": "brilliant blue colour", "150a": "plain caramel colour", "150c": "ammonia caramel colour",
  "150d": "sulphite ammonia caramel colour", "160b": "annatto colour", "160c": "paprika colour",
  "170": "calcium carbonate", "200": "sorbic acid, a preservative", "202": "potassium sorbate, a preservative",
  "211": "sodium benzoate, a preservative", "220": "sulphur dioxide, a preservative",
  "223": "sodium metabisulphite, a preservative", "224": "potassium metabisulphite, a preservative",
  "250": "sodium nitrite, a preservative", "251": "sodium nitrate, a preservative",
  "260": "acetic acid", "270": "lactic acid", "282": "calcium propionate, a preservative",
  "296": "malic acid", "300": "vitamin C", "307": "vitamin E", "319": "TBHQ, stops oil going stale",
  "320": "BHA, stops oil going stale", "321": "BHT, stops oil going stale", "322": "lecithin, often from soy",
  "330": "citric acid", "331": "sodium citrate", "338": "phosphoric acid", "339": "sodium phosphate",
  "340": "potassium phosphate", "341": "calcium phosphate", "407": "carrageenan, a thickener",
  "412": "guar gum", "414": "gum arabic", "415": "xanthan gum", "420": "sorbitol, a sweetener",
  "440": "pectin", "450": "diphosphate", "451": "triphosphate", "452": "polyphosphate",
  "466": "cellulose gum", "471": "mono- and diglycerides, an emulsifier", "472e": "DATEM, an emulsifier",
  "476": "PGPR, an emulsifier", "481": "sodium stearoyl lactylate, an emulsifier",
  "500": "baking soda", "501": "potassium carbonate", "503": "ammonium carbonate, a raising agent",
  "508": "potassium chloride", "551": "silica, stops clumping", "621": "MSG, a taste enhancer",
  "627": "disodium guanylate, a taste enhancer", "631": "disodium inosinate, a taste enhancer",
  "635": "disodium ribonucleotides, a taste enhancer", "950": "acesulfame K, a sweetener",
  "951": "aspartame, a sweetener", "954": "saccharin, a sweetener", "955": "sucralose, a sweetener",
  "960": "stevia, a sweetener", "965": "maltitol, a sweetener",
};

/** Finds additive numbers in label text. Numbers only count after INS/E or a class name, as in "Emulsifier (322)". */
export function findAdditives(text: string): { code: string; name: string }[] {
  const found = new Map<string, string>();
  const lists = text.matchAll(
    /(?:\b(?:INS|E)[\s.\-:]*(?:nos?\.?\s*)?|\b(?:emulsifier|stabili[sz]er|regulator|agent|enhancer|preservative|colou?r|antioxidant|sweetener|thickener|humectant)s?\s*[-:]?\s*[[(]\s*)(\d{3}[a-f]?(?:\s*\(?[ivx]+\)?)?(?:\s*(?:,|&|and)\s*\d{3}[a-f]?(?:\s*\(?[ivx]+\)?)?(?![\d.]|\s*(?:k?cal|m?g|kj|ml)\b))*)/gi,
  );
  for (const list of lists) {
    for (const [code] of list[1].matchAll(/\d{3}[a-f]?/gi)) {
      const key = code.toLowerCase();
      const name = ADDITIVES[key] ?? ADDITIVES[key.slice(0, 3)];
      if (name) found.set(key, name);
    }
  }
  return [...found].map(([code, name]) => ({ code, name }));
}
