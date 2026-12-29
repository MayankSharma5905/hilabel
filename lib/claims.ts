/**
 * Checks what a spoken explanation says was added. The model once said that noodles without any preservative
 * have one "to keep it fresh". Only kinds that change what a person decides are checked, in all 11 languages.
 */
interface Claim {
  name: string;
  /** Kinds from the ingredient list that make the claim true. */
  kinds: string[];
  /** The packet's own words that also make it true, such as "fresh cream". */
  printed: RegExp;
  /** Beginnings of words, so that endings do not matter. */
  words: string;
}

const CLAIMS: Claim[] = [
  {
    name: "a preservative", kinds: ["preservative"], printed: /preserv|परिरक्षक/i,
    words: `preservative परिरक्षक संरक्षक प्रिजर्व प्रिजरव प्रेजर्व प्रिझर्व প্রিজারভ প্রিজার্ভ সংরক্ষক પ્રિઝર્વ પ્રિઝરવ સંરક્ષક પરિરક્ષક ಸಂರಕ್ಷಕ ಪ್ರಿಸರ್ವ ಪ್ರಿಸರ್ವೇ
      ਪ੍ਰੀਜ਼ਰਵ ਪ੍ਰਿਜ਼ਰਵ ਪ੍ਰੈਜ਼ਰਵ பதப்படுத்தி பதப்படுத்தும் ப்ரிசர்வ பிரிசர்வ ప్రిజర్వ సంరక్షక പ്രിസർവ പ്രിസര്വ സംരക്ഷക ସଂରକ୍ଷକ ପ୍ରିଜର୍ଭ`,
  },
  {
    name: "something that keeps it fresh", kinds: ["preservative", "antioxidant"], printed: /fresh|ताज़|ताज/i,
    words: `fresh spoil stale shelf_life last_longer ताजा ताजी ताजे ताजगी फ्रेश खराब_हो खराब_न सड़ने टिकव তাজা টাটকা নষ্ট તાજ બગડ ತಾಜಾ ಕೆಡ ਤਾਜ਼ ਖਰਾਬ_ਹੋ ਖਰਾਬ_ਨਾ
      புத்துணர் புதிதாக கெட்டுப் கெடாம తాజా పాడవ పాడైప പുതുമ ഫ്രഷ് കേടാക കേടുവ ତାଜା ସତେଜ ନଷ୍ଟ`,
  },
  {
    name: "an antioxidant", kinds: ["antioxidant"], printed: /antioxid/i,
    words: `antioxidant एंटीऑक्स एंटीआक्स एंटी-ऑक्स अँटीऑक्स अँटिऑक्स অ্যান্টিঅক্স এন্টিঅক্স એન્ટીઑક્સ એન્ટીઓક્સ એન્ટિઑક્સ એન્ટિઓક્સ ಆಂಟಿಆಕ್ಸ ಆ್ಯಂಟಿಆಕ್ಸ ਐਂਟੀਆਕਸ ਐਂਟੀਔਕਸ
      ஆன்டிஆக்ஸ ஆக்ஸிஜனேற்ற యాంటీఆక్స యాంటీ_ఆక్స ആന്റിഓക്സ ଆଣ୍ଟିଅକ୍ସ`,
  },
  {
    name: "a colour", kinds: ["colour"], printed: /colou?r|रंग/i,
    words: "color colour रंग রং রঙ રંગ ಬಣ್ಣ ਰੰਗ நிறம் நிறத் நிறமி రంగు നിറം നിറത്ത ରଙ୍ଗ",
  },
  {
    name: "a sweetener", kinds: ["sweetener"], printed: /sweeten/i,
    words: "sweetener स्वीटनर সুইটনার সুইটেনার સ્વીટનર ಸ್ವೀಟ್ನರ್ ਸਵੀਟਨਰ ஸ்வீட்னர் స్వీటెనర్ സ്വീറ്റ്നർ ସ୍ୱିଟନର",
  },
];

/** Same letters in one form: dots below letters (ज़) and joiners are often left out or typed in another way. */
const same = (text: string) => text.normalize("NFD").replace(/[\u093c\u09bc\u0a3c\u0b3c\u200b-\u200d]/g, "").toLowerCase();
// Only at the start of a word: "नारंगी" (orange) contains "रंग" (colour).
const PATTERNS = CLAIMS.map((c) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${same(c.words).trim().split(/\s+/).map((w) => w.replace(/_/g, "\\s+")).join("|")})`, "u"));

/** Things the answer says were added, but that neither the ingredient list nor the facts given to the model have. */
export function inventedAdditives(answer: string, added: readonly string[], source: string): string[] {
  const said = same(answer);
  return CLAIMS.filter((c, i) => PATTERNS[i].test(said) && !c.kinds.some((k) => added.includes(k)) && !c.printed.test(source)).map((c) => c.name);
}

/** Leaves out the sentences that name something the packet does not have. */
export const dropInvented = (answer: string, added: readonly string[], source: string) =>
  answer.split(/(?<=[.!?।])\s+/).filter((sentence) => !inventedAdditives(sentence, added, source).length).join(" ");
