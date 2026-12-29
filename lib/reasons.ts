import type { Food } from "./foods";
import { CONDITIONS, type Condition } from "./healthRules";
import type { LanguageCode } from "./languages";

/** What a reason is about: a checked health issue, a food the user added, or an issue in the user's own words. */
export type Topic = Condition | Food | { text: string };
export type Substance = "sugar" | "saturatedFat" | "sodium" | "palmOil" | "hydrogenatedFat" | "salt";
/** Facts found by code. They become a sentence only when shown, so the numbers are the same in every language. */
export type Reason =
  | { kind: "has" | "may" | "outside" | "limit"; topic: Topic; found: string[] }
  | { kind: "ask" | "noMatch"; topic: Topic }
  | { kind: "high"; what: Substance; amount: string; per: "g" | "ml" }
  | { kind: "trans"; amount: string }
  | { kind: "main"; what: Substance }
  | { kind: "noList" | "partial" | "amounts" | "notHigh" };

/** {t} health issue or food, {x} what was found, {v} amount, {u} g or ml. "footer" stands under a green result. */
type Words = Record<Reason["kind"] | "footer", string> & { names: Record<Condition | Substance, string> };

/** Fixed text, to be checked by native speakers. Written as "topic: fact", so that no name has to change its form. */
const WORDS: Record<LanguageCode, Words> = {
  "en-IN": {
    has: "{t}: the ingredients include {x}.", may: "{t}: it may contain {x}.", outside: "{t}: {x} is written outside the ingredient list.", limit: "{t}: has {x}.",
    ask: "{t}: not in my checked list. Ask a doctor.", noMatch: "{t}: no match found.",
    high: "High: {x} {v} per 100 {u}.", trans: "It has trans fat: {v}.", main: "{x} is one of the first three ingredients.",
    noList: "I have not seen the ingredient list.", partial: "Part of the ingredient list could not be read.",
    amounts: "I could not check sugar, fat and sodium, because the amounts for 100 g were not all shown.",
    notHigh: "Sugar, saturated fat and sodium are not above the high limit.",
    footer: "This covers only what I could read. Please check the packet too.",
    names: { ...CONDITIONS, sugar: "sugar", saturatedFat: "saturated fat", sodium: "sodium", palmOil: "palm oil", hydrogenatedFat: "hydrogenated fat", salt: "salt" },
  },
  "hi-IN": {
    has: "{t}: सामग्री में {x} है।", may: "{t}: इसमें {x} हो सकता है।", outside: "{t}: {x} सामग्री की सूची के बाहर लिखा है।", limit: "{t}: इसमें {x} है।",
    ask: "{t}: यह मेरी जांची हुई सूची में नहीं है। डॉक्टर से पूछें।", noMatch: "{t}: इससे जुड़ी कोई चीज़ नहीं मिली।",
    high: "मात्रा ज़्यादा है: {x}, 100 {u} में {v}।", trans: "इसमें ट्रांस फैट है: {v}।", main: "पहली तीन चीज़ों में से एक: {x}।",
    noList: "मैंने सामग्री की सूची नहीं देखी है।", partial: "सामग्री की सूची का कुछ हिस्सा पढ़ा नहीं जा सका।",
    amounts: "चीनी, फैट और सोडियम की जांच नहीं हो सकी, क्योंकि 100 g की पूरी मात्रा नहीं दिखी।",
    notHigh: "चीनी, सैचुरेटेड फैट और सोडियम ज़्यादा वाली सीमा से ऊपर नहीं हैं।",
    footer: "यह सिर्फ उतना है जितना मैं पढ़ पाया। कृपया पैकेट भी देखें।",
    names: { diabetes: "डायबिटीज़ (शुगर)", hypertension: "हाई ब्लड प्रेशर", cholesterol: "हाई कोलेस्ट्रॉल", kidney: "किडनी की बीमारी", coeliac: "सीलिएक / ग्लूटेन", lactose: "लैक्टोज़ न पचना", milk_allergy: "दूध से एलर्जी", peanut_allergy: "मूंगफली से एलर्जी", tree_nut_allergy: "बादाम, काजू जैसे मेवों से एलर्जी", soy_allergy: "सोया से एलर्जी", egg_allergy: "अंडे से एलर्जी", fish_allergy: "मछली से एलर्जी", shellfish_allergy: "झींगा, केकड़े से एलर्जी",
      sugar: "चीनी", saturatedFat: "सैचुरेटेड फैट", sodium: "सोडियम", palmOil: "पाम तेल", hydrogenatedFat: "हाइड्रोजेनेटेड फैट (वनस्पति)", salt: "नमक" },
  },
  "bn-IN": {
    has: "{t}: উপাদানে {x} আছে।", may: "{t}: এতে {x} থাকতে পারে।", outside: "{t}: {x} উপাদানের তালিকার বাইরে লেখা আছে।", limit: "{t}: এতে {x} আছে।",
    ask: "{t}: এটি আমার যাচাই করা তালিকায় নেই। ডাক্তারকে জিজ্ঞাসা করুন।", noMatch: "{t}: এর সঙ্গে মেলে এমন কিছু পাওয়া যায়নি।",
    high: "পরিমাণ বেশি: {x}, 100 {u}-এ {v}।", trans: "এতে ট্রান্স ফ্যাট আছে: {v}।", main: "প্রথম তিনটি উপাদানের একটি: {x}।",
    noList: "আমি উপাদানের তালিকা দেখিনি।", partial: "উপাদানের তালিকার কিছু অংশ পড়া যায়নি।",
    amounts: "চিনি, ফ্যাট ও সোডিয়াম যাচাই করা যায়নি, কারণ 100 g-এর সব পরিমাণ দেখা যায়নি।",
    notHigh: "চিনি, স্যাচুরেটেড ফ্যাট ও সোডিয়াম বেশি-র সীমার উপরে নয়।",
    footer: "আমি যতটুকু পড়তে পেরেছি, এটি শুধু ততটুকুর জন্য। প্যাকেটটিও দেখে নিন।",
    names: { diabetes: "ডায়াবেটিস", hypertension: "উচ্চ রক্তচাপ", cholesterol: "উচ্চ কোলেস্টেরল", kidney: "কিডনির রোগ", coeliac: "সিলিয়াক / গ্লুটেন", lactose: "ল্যাকটোজ হজম না হওয়া", milk_allergy: "দুধে অ্যালার্জি", peanut_allergy: "চিনাবাদামে অ্যালার্জি", tree_nut_allergy: "কাঠবাদাম, কাজু জাতীয় বাদামে অ্যালার্জি", soy_allergy: "সয়াতে অ্যালার্জি", egg_allergy: "ডিমে অ্যালার্জি", fish_allergy: "মাছে অ্যালার্জি", shellfish_allergy: "চিংড়ি, কাঁকড়ায় অ্যালার্জি",
      sugar: "চিনি", saturatedFat: "স্যাচুরেটেড ফ্যাট", sodium: "সোডিয়াম", palmOil: "পাম তেল", hydrogenatedFat: "হাইড্রোজেনেটেড ফ্যাট (বনস্পতি)", salt: "লবণ" },
  },
  "gu-IN": {
    has: "{t}: સામગ્રીમાં {x} છે.", may: "{t}: આમાં {x} હોઈ શકે છે.", outside: "{t}: {x} સામગ્રીની યાદીની બહાર લખેલું છે.", limit: "{t}: આમાં {x} છે.",
    ask: "{t}: આ મારી તપાસેલી યાદીમાં નથી. ડૉક્ટરને પૂછો.", noMatch: "{t}: આને લગતી કોઈ વસ્તુ મળી નથી.",
    high: "પ્રમાણ વધારે છે: {x}, 100 {u} માં {v}.", trans: "આમાં ટ્રાન્સ ફેટ છે: {v}.", main: "પહેલી ત્રણ વસ્તુઓમાંની એક: {x}.",
    noList: "મેં સામગ્રીની યાદી જોઈ નથી.", partial: "સામગ્રીની યાદીનો અમુક ભાગ વાંચી શકાયો નથી.",
    amounts: "ખાંડ, ફેટ અને સોડિયમની તપાસ થઈ શકી નથી, કારણ કે 100 g ના બધા પ્રમાણ દેખાયા નથી.",
    notHigh: "ખાંડ, સેચ્યુરેટેડ ફેટ અને સોડિયમ વધારે ગણાતી મર્યાદાથી ઉપર નથી.",
    footer: "આ ફક્ત એટલું જ છે જેટલું હું વાંચી શક્યો. કૃપા કરીને પેકેટ પણ તપાસો.",
    names: { diabetes: "ડાયાબિટીસ", hypertension: "હાઈ બ્લડ પ્રેશર", cholesterol: "હાઈ કોલેસ્ટ્રોલ", kidney: "કિડનીની બીમારી", coeliac: "સીલિયાક / ગ્લુટેન", lactose: "લેક્ટોઝ ન પચવું", milk_allergy: "દૂધની એલર્જી", peanut_allergy: "મગફળીની એલર્જી", tree_nut_allergy: "બદામ, કાજુ જેવા મેવાની એલર્જી", soy_allergy: "સોયાની એલર્જી", egg_allergy: "ઈંડાની એલર્જી", fish_allergy: "માછલીની એલર્જી", shellfish_allergy: "ઝીંગા, કરચલાની એલર્જી",
      sugar: "ખાંડ", saturatedFat: "સેચ્યુરેટેડ ફેટ", sodium: "સોડિયમ", palmOil: "પામ તેલ", hydrogenatedFat: "હાઇડ્રોજનેટેડ ફેટ (વનસ્પતિ)", salt: "મીઠું" },
  },
  "kn-IN": {
    has: "{t}: ಪದಾರ್ಥಗಳಲ್ಲಿ {x} ಇದೆ.", may: "{t}: ಇದರಲ್ಲಿ {x} ಇರಬಹುದು.", outside: "{t}: {x} ಪದಾರ್ಥಗಳ ಪಟ್ಟಿಯ ಹೊರಗೆ ಬರೆದಿದೆ.", limit: "{t}: ಇದರಲ್ಲಿ {x} ಇದೆ.",
    ask: "{t}: ಇದು ನಾನು ಪರಿಶೀಲಿಸುವ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ. ವೈದ್ಯರನ್ನು ಕೇಳಿ.", noMatch: "{t}: ಇದಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಯಾವುದೂ ಕಂಡುಬಂದಿಲ್ಲ.",
    high: "ಪ್ರಮಾಣ ಹೆಚ್ಚಾಗಿದೆ: {x}, 100 {u} ನಲ್ಲಿ {v}.", trans: "ಇದರಲ್ಲಿ ಟ್ರಾನ್ಸ್ ಫ್ಯಾಟ್ ಇದೆ: {v}.", main: "ಮೊದಲ ಮೂರು ಪದಾರ್ಥಗಳಲ್ಲಿ ಒಂದು: {x}.",
    noList: "ನಾನು ಪದಾರ್ಥಗಳ ಪಟ್ಟಿಯನ್ನು ನೋಡಿಲ್ಲ.", partial: "ಪದಾರ್ಥಗಳ ಪಟ್ಟಿಯ ಸ್ವಲ್ಪ ಭಾಗವನ್ನು ಓದಲು ಆಗಲಿಲ್ಲ.",
    amounts: "ಸಕ್ಕರೆ, ಕೊಬ್ಬು ಮತ್ತು ಸೋಡಿಯಂ ಪರಿಶೀಲಿಸಲು ಆಗಲಿಲ್ಲ, ಏಕೆಂದರೆ 100 g ಗೆ ಎಲ್ಲಾ ಪ್ರಮಾಣಗಳು ಕಾಣಲಿಲ್ಲ.",
    notHigh: "ಸಕ್ಕರೆ, ಸ್ಯಾಚುರೇಟೆಡ್ ಕೊಬ್ಬು ಮತ್ತು ಸೋಡಿಯಂ ಹೆಚ್ಚು ಎನ್ನುವ ಮಿತಿಯನ್ನು ಮೀರಿಲ್ಲ.",
    footer: "ಇದು ನಾನು ಓದಲು ಸಾಧ್ಯವಾದಷ್ಟಕ್ಕೆ ಮಾತ್ರ. ದಯವಿಟ್ಟು ಪ್ಯಾಕೆಟ್ ಅನ್ನೂ ನೋಡಿ.",
    names: { diabetes: "ಮಧುಮೇಹ (ಶುಗರ್)", hypertension: "ಅಧಿಕ ರಕ್ತದೊತ್ತಡ", cholesterol: "ಅಧಿಕ ಕೊಲೆಸ್ಟ್ರಾಲ್", kidney: "ಕಿಡ್ನಿ ಕಾಯಿಲೆ", coeliac: "ಸೀಲಿಯಾಕ್ / ಗ್ಲುಟೆನ್", lactose: "ಲ್ಯಾಕ್ಟೋಸ್ ಜೀರ್ಣವಾಗದಿರುವುದು", milk_allergy: "ಹಾಲಿನ ಅಲರ್ಜಿ", peanut_allergy: "ಕಡಲೆಕಾಯಿ ಅಲರ್ಜಿ", tree_nut_allergy: "ಬಾದಾಮಿ, ಗೋಡಂಬಿಯಂತಹ ಬೀಜಗಳ ಅಲರ್ಜಿ", soy_allergy: "ಸೋಯಾ ಅಲರ್ಜಿ", egg_allergy: "ಮೊಟ್ಟೆ ಅಲರ್ಜಿ", fish_allergy: "ಮೀನಿನ ಅಲರ್ಜಿ", shellfish_allergy: "ಸಿಗಡಿ, ಏಡಿ ಅಲರ್ಜಿ",
      sugar: "ಸಕ್ಕರೆ", saturatedFat: "ಸ್ಯಾಚುರೇಟೆಡ್ ಕೊಬ್ಬು", sodium: "ಸೋಡಿಯಂ", palmOil: "ತಾಳೆ ಎಣ್ಣೆ (ಪಾಮ್)", hydrogenatedFat: "ಹೈಡ್ರೋಜನೀಕರಿಸಿದ ಕೊಬ್ಬು (ವನಸ್ಪತಿ)", salt: "ಉಪ್ಪು" },
  },
  "ml-IN": {
    has: "{t}: ചേരുവകളിൽ {x} ഉണ്ട്.", may: "{t}: ഇതിൽ {x} ഉണ്ടാകാം.", outside: "{t}: {x} ചേരുവകളുടെ പട്ടികയ്ക്ക് പുറത്താണ് എഴുതിയിരിക്കുന്നത്.", limit: "{t}: ഇതിൽ {x} ഉണ്ട്.",
    ask: "{t}: ഇത് ഞാൻ പരിശോധിക്കുന്ന പട്ടികയിൽ ഇല്ല. ഡോക്ടറോട് ചോദിക്കുക.", noMatch: "{t}: ഇതുമായി ബന്ധപ്പെട്ട ഒന്നും കണ്ടില്ല.",
    high: "അളവ് കൂടുതലാണ്: {x}, 100 {u}-ൽ {v}.", trans: "ഇതിൽ ട്രാൻസ് ഫാറ്റ് ഉണ്ട്: {v}.", main: "ആദ്യത്തെ മൂന്ന് ചേരുവകളിൽ ഒന്ന്: {x}.",
    noList: "ചേരുവകളുടെ പട്ടിക ഞാൻ കണ്ടിട്ടില്ല.", partial: "ചേരുവകളുടെ പട്ടികയുടെ ഒരു ഭാഗം വായിക്കാനായില്ല.",
    amounts: "പഞ്ചസാര, കൊഴുപ്പ്, സോഡിയം എന്നിവ പരിശോധിക്കാനായില്ല, കാരണം 100 g-ലെ എല്ലാ അളവുകളും കണ്ടില്ല.",
    notHigh: "പഞ്ചസാര, പൂരിത കൊഴുപ്പ്, സോഡിയം എന്നിവ ഉയർന്ന അളവിന്റെ പരിധിക്ക് മുകളിലല്ല.",
    footer: "എനിക്ക് വായിക്കാനായതിന് മാത്രമാണ് ഇത് ബാധകം. ദയവായി പാക്കറ്റും നോക്കുക.",
    names: { diabetes: "പ്രമേഹം (ഷുഗർ)", hypertension: "ഉയർന്ന രക്തസമ്മർദ്ദം", cholesterol: "ഉയർന്ന കൊളസ്ട്രോൾ", kidney: "വൃക്കരോഗം", coeliac: "സീലിയാക് / ഗ്ലൂട്ടൻ", lactose: "ലാക്ടോസ് ദഹിക്കാത്ത പ്രശ്നം", milk_allergy: "പാൽ അലർജി", peanut_allergy: "നിലക്കടല അലർജി", tree_nut_allergy: "ബദാം, കശുവണ്ടി പോലുള്ളവയോട് അലർജി", soy_allergy: "സോയ അലർജി", egg_allergy: "മുട്ട അലർജി", fish_allergy: "മീൻ അലർജി", shellfish_allergy: "ചെമ്മീൻ, ഞണ്ട് അലർജി",
      sugar: "പഞ്ചസാര", saturatedFat: "പൂരിത കൊഴുപ്പ്", sodium: "സോഡിയം", palmOil: "പാം ഓയിൽ", hydrogenatedFat: "ഹൈഡ്രജനേറ്റഡ് കൊഴുപ്പ് (വനസ്പതി)", salt: "ഉപ്പ്" },
  },
  "mr-IN": {
    has: "{t}: घटकांमध्ये {x} आहे.", may: "{t}: यात {x} असू शकते.", outside: "{t}: {x} घटकांच्या यादीबाहेर लिहिले आहे.", limit: "{t}: यात {x} आहे.",
    ask: "{t}: हे माझ्या तपासलेल्या यादीत नाही. डॉक्टरांना विचारा.", noMatch: "{t}: याच्याशी संबंधित काही आढळले नाही.",
    high: "प्रमाण जास्त आहे: {x}, 100 {u} मध्ये {v}.", trans: "यात ट्रान्स फॅट आहे: {v}.", main: "पहिल्या तीन घटकांपैकी एक: {x}.",
    noList: "मी घटकांची यादी पाहिलेली नाही.", partial: "घटकांच्या यादीचा काही भाग वाचता आला नाही.",
    amounts: "साखर, फॅट आणि सोडियम तपासता आले नाही, कारण 100 g साठी सर्व प्रमाण दिसले नाही.",
    notHigh: "साखर, सॅच्युरेटेड फॅट आणि सोडियम जास्त मानल्या जाणाऱ्या मर्यादेच्या वर नाहीत.",
    footer: "हे फक्त मला वाचता आले तेवढ्यापुरते आहे. कृपया पॅकेटही तपासा.",
    names: { diabetes: "मधुमेह (शुगर)", hypertension: "उच्च रक्तदाब", cholesterol: "उच्च कोलेस्ट्रॉल", kidney: "किडनीचा आजार", coeliac: "सिलिएक / ग्लूटेन", lactose: "लॅक्टोज न पचणे", milk_allergy: "दुधाची अ‍ॅलर्जी", peanut_allergy: "शेंगदाण्याची अ‍ॅलर्जी", tree_nut_allergy: "बदाम, काजू अशा सुक्या मेव्याची अ‍ॅलर्जी", soy_allergy: "सोयाची अ‍ॅलर्जी", egg_allergy: "अंड्याची अ‍ॅलर्जी", fish_allergy: "माशांची अ‍ॅलर्जी", shellfish_allergy: "कोळंबी, खेकड्याची अ‍ॅलर्जी",
      sugar: "साखर", saturatedFat: "सॅच्युरेटेड फॅट", sodium: "सोडियम", palmOil: "पाम तेल", hydrogenatedFat: "हायड्रोजनेटेड फॅट (वनस्पती तूप)", salt: "मीठ" },
  },
  "od-IN": {
    has: "{t}: ଉପାଦାନରେ {x} ଅଛି।", may: "{t}: ଏଥିରେ {x} ଥାଇପାରେ।", outside: "{t}: {x} ଉପାଦାନ ତାଲିକା ବାହାରେ ଲେଖାଯାଇଛି।", limit: "{t}: ଏଥିରେ {x} ଅଛି।",
    ask: "{t}: ଏହା ମୋର ଯାଞ୍ଚ ହୋଇଥିବା ତାଲିକାରେ ନାହିଁ। ଡାକ୍ତରଙ୍କୁ ପଚାରନ୍ତୁ।", noMatch: "{t}: ଏହା ସହ ଜଡ଼ିତ କିଛି ମିଳିଲା ନାହିଁ।",
    high: "ପରିମାଣ ଅଧିକ: {x}, 100 {u} ରେ {v}।", trans: "ଏଥିରେ ଟ୍ରାନ୍ସ ଫ୍ୟାଟ୍ ଅଛି: {v}।", main: "ପ୍ରଥମ ତିନୋଟି ଉପାଦାନ ମଧ୍ୟରୁ ଗୋଟିଏ: {x}।",
    noList: "ମୁଁ ଉପାଦାନ ତାଲିକା ଦେଖିନାହିଁ।", partial: "ଉପାଦାନ ତାଲିକାର କିଛି ଅଂଶ ପଢ଼ି ହେଲା ନାହିଁ।",
    amounts: "ଚିନି, ଫ୍ୟାଟ୍ ଓ ସୋଡିୟମ୍ ଯାଞ୍ଚ ହୋଇପାରିଲା ନାହିଁ, କାରଣ 100 g ପାଇଁ ସବୁ ପରିମାଣ ଦେଖାଗଲା ନାହିଁ।",
    notHigh: "ଚିନି, ସାଚୁରେଟେଡ୍ ଫ୍ୟାଟ୍ ଓ ସୋଡିୟମ୍ ଅଧିକ ବୋଲି ଧରାଯାଉଥିବା ସୀମାଠାରୁ ଉପରେ ନାହିଁ।",
    footer: "ମୁଁ ଯେତିକି ପଢ଼ିପାରିଲି, ଏହା କେବଳ ସେତିକି ପାଇଁ। ଦୟାକରି ପ୍ୟାକେଟ୍ ମଧ୍ୟ ଦେଖନ୍ତୁ।",
    names: { diabetes: "ମଧୁମେହ (ସୁଗାର)", hypertension: "ଉଚ୍ଚ ରକ୍ତଚାପ", cholesterol: "ଅଧିକ କୋଲେଷ୍ଟ୍ରଲ୍", kidney: "କିଡନୀ ରୋଗ", coeliac: "ସିଲିଆକ୍ / ଗ୍ଲୁଟେନ୍", lactose: "ଲାକ୍ଟୋଜ୍ ହଜମ ନହେବା", milk_allergy: "କ୍ଷୀର ଆଲର୍ଜି", peanut_allergy: "ଚିନାବାଦାମ ଆଲର୍ଜି", tree_nut_allergy: "ବାଦାମ, କାଜୁ ଭଳି ଶୁଖିଲା ଫଳରେ ଆଲର୍ଜି", soy_allergy: "ସୋୟା ଆଲର୍ଜି", egg_allergy: "ଅଣ୍ଡା ଆଲର୍ଜି", fish_allergy: "ମାଛ ଆଲର୍ଜି", shellfish_allergy: "ଚିଙ୍ଗୁଡ଼ି, କଙ୍କଡ଼ା ଆଲର୍ଜି",
      sugar: "ଚିନି", saturatedFat: "ସାଚୁରେଟେଡ୍ ଫ୍ୟାଟ୍", sodium: "ସୋଡିୟମ୍", palmOil: "ପାମ୍ ତେଲ", hydrogenatedFat: "ହାଇଡ୍ରୋଜେନେଟେଡ୍ ଫ୍ୟାଟ୍ (ବନସ୍ପତି)", salt: "ଲୁଣ" },
  },
  "pa-IN": {
    has: "{t}: ਸਮੱਗਰੀ ਵਿੱਚ {x} ਹੈ।", may: "{t}: ਇਸ ਵਿੱਚ {x} ਹੋ ਸਕਦਾ ਹੈ।", outside: "{t}: {x} ਸਮੱਗਰੀ ਦੀ ਸੂਚੀ ਤੋਂ ਬਾਹਰ ਲਿਖਿਆ ਹੈ।", limit: "{t}: ਇਸ ਵਿੱਚ {x} ਹੈ।",
    ask: "{t}: ਇਹ ਮੇਰੀ ਜਾਂਚੀ ਹੋਈ ਸੂਚੀ ਵਿੱਚ ਨਹੀਂ ਹੈ। ਡਾਕਟਰ ਨੂੰ ਪੁੱਛੋ।", noMatch: "{t}: ਇਸ ਨਾਲ ਜੁੜੀ ਕੋਈ ਚੀਜ਼ ਨਹੀਂ ਮਿਲੀ।",
    high: "ਮਾਤਰਾ ਜ਼ਿਆਦਾ ਹੈ: {x}, 100 {u} ਵਿੱਚ {v}।", trans: "ਇਸ ਵਿੱਚ ਟ੍ਰਾਂਸ ਫੈਟ ਹੈ: {v}।", main: "ਪਹਿਲੀਆਂ ਤਿੰਨ ਚੀਜ਼ਾਂ ਵਿੱਚੋਂ ਇੱਕ: {x}।",
    noList: "ਮੈਂ ਸਮੱਗਰੀ ਦੀ ਸੂਚੀ ਨਹੀਂ ਦੇਖੀ।", partial: "ਸਮੱਗਰੀ ਦੀ ਸੂਚੀ ਦਾ ਕੁਝ ਹਿੱਸਾ ਪੜ੍ਹਿਆ ਨਹੀਂ ਜਾ ਸਕਿਆ।",
    amounts: "ਖੰਡ, ਫੈਟ ਅਤੇ ਸੋਡੀਅਮ ਦੀ ਜਾਂਚ ਨਹੀਂ ਹੋ ਸਕੀ, ਕਿਉਂਕਿ 100 g ਦੀ ਪੂਰੀ ਮਾਤਰਾ ਨਹੀਂ ਦਿਖੀ।",
    notHigh: "ਖੰਡ, ਸੈਚੁਰੇਟਿਡ ਫੈਟ ਅਤੇ ਸੋਡੀਅਮ ਜ਼ਿਆਦਾ ਵਾਲੀ ਹੱਦ ਤੋਂ ਉੱਪਰ ਨਹੀਂ ਹਨ।",
    footer: "ਇਹ ਸਿਰਫ਼ ਓਨਾ ਹੈ ਜਿੰਨਾ ਮੈਂ ਪੜ੍ਹ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਪੈਕੇਟ ਵੀ ਦੇਖੋ।",
    names: { diabetes: "ਸ਼ੂਗਰ (ਡਾਇਬਟੀਜ਼)", hypertension: "ਹਾਈ ਬਲੱਡ ਪ੍ਰੈਸ਼ਰ", cholesterol: "ਹਾਈ ਕੋਲੈਸਟ੍ਰੋਲ", kidney: "ਗੁਰਦੇ ਦੀ ਬਿਮਾਰੀ", coeliac: "ਸੀਲੀਐਕ / ਗਲੂਟਨ", lactose: "ਲੈਕਟੋਜ਼ ਨਾ ਪਚਣਾ", milk_allergy: "ਦੁੱਧ ਤੋਂ ਐਲਰਜੀ", peanut_allergy: "ਮੂੰਗਫਲੀ ਤੋਂ ਐਲਰਜੀ", tree_nut_allergy: "ਬਦਾਮ, ਕਾਜੂ ਵਰਗੇ ਮੇਵਿਆਂ ਤੋਂ ਐਲਰਜੀ", soy_allergy: "ਸੋਇਆ ਤੋਂ ਐਲਰਜੀ", egg_allergy: "ਅੰਡੇ ਤੋਂ ਐਲਰਜੀ", fish_allergy: "ਮੱਛੀ ਤੋਂ ਐਲਰਜੀ", shellfish_allergy: "ਝੀਂਗਾ, ਕੇਕੜੇ ਤੋਂ ਐਲਰਜੀ",
      sugar: "ਖੰਡ", saturatedFat: "ਸੈਚੁਰੇਟਿਡ ਫੈਟ", sodium: "ਸੋਡੀਅਮ", palmOil: "ਪਾਮ ਤੇਲ", hydrogenatedFat: "ਹਾਈਡ੍ਰੋਜਨੇਟਿਡ ਫੈਟ (ਬਨਸਪਤੀ)", salt: "ਲੂਣ" },
  },
  "ta-IN": {
    has: "{t}: பொருட்களில் {x} உள்ளது.", may: "{t}: இதில் {x} இருக்கலாம்.", outside: "{t}: {x} பொருட்கள் பட்டியலுக்கு வெளியே எழுதப்பட்டுள்ளது.", limit: "{t}: இதில் {x} உள்ளது.",
    ask: "{t}: இது நான் சரிபார்க்கும் பட்டியலில் இல்லை. மருத்துவரிடம் கேளுங்கள்.", noMatch: "{t}: இது தொடர்பான எதுவும் காணப்படவில்லை.",
    high: "அளவு அதிகம்: {x}, 100 {u}-ல் {v}.", trans: "இதில் டிரான்ஸ் கொழுப்பு உள்ளது: {v}.", main: "முதல் மூன்று பொருட்களில் ஒன்று: {x}.",
    noList: "பொருட்கள் பட்டியலை நான் பார்க்கவில்லை.", partial: "பொருட்கள் பட்டியலின் ஒரு பகுதியைப் படிக்க முடியவில்லை.",
    amounts: "சர்க்கரை, கொழுப்பு, சோடியம் ஆகியவற்றைச் சரிபார்க்க முடியவில்லை, ஏனெனில் 100 g-க்கான எல்லா அளவுகளும் தெரியவில்லை.",
    notHigh: "சர்க்கரை, நிறைவுற்ற கொழுப்பு, சோடியம் ஆகியவை அதிகம் எனக் கருதப்படும் வரம்பைத் தாண்டவில்லை.",
    footer: "என்னால் படிக்க முடிந்ததற்கு மட்டுமே இது பொருந்தும். பாக்கெட்டையும் பாருங்கள்.",
    names: { diabetes: "சர்க்கரை நோய்", hypertension: "உயர் இரத்த அழுத்தம்", cholesterol: "அதிக கொலஸ்ட்ரால்", kidney: "சிறுநீரக நோய்", coeliac: "சீலியாக் / குளூட்டன்", lactose: "லாக்டோஸ் செரிக்காமை", milk_allergy: "பால் ஒவ்வாமை", peanut_allergy: "வேர்க்கடலை ஒவ்வாமை", tree_nut_allergy: "பாதாம், முந்திரி போன்ற கொட்டைகள் ஒவ்வாமை", soy_allergy: "சோயா ஒவ்வாமை", egg_allergy: "முட்டை ஒவ்வாமை", fish_allergy: "மீன் ஒவ்வாமை", shellfish_allergy: "இறால், நண்டு ஒவ்வாமை",
      sugar: "சர்க்கரை", saturatedFat: "நிறைவுற்ற கொழுப்பு", sodium: "சோடியம்", palmOil: "பாமாயில்", hydrogenatedFat: "ஹைட்ரஜனேற்றப்பட்ட கொழுப்பு (வனஸ்பதி)", salt: "உப்பு" },
  },
  "te-IN": {
    has: "{t}: పదార్థాలలో {x} ఉంది.", may: "{t}: ఇందులో {x} ఉండవచ్చు.", outside: "{t}: {x} పదార్థాల జాబితా బయట రాసి ఉంది.", limit: "{t}: ఇందులో {x} ఉంది.",
    ask: "{t}: ఇది నేను తనిఖీ చేసే జాబితాలో లేదు. డాక్టర్‌ను అడగండి.", noMatch: "{t}: దీనికి సంబంధించినది ఏదీ కనిపించలేదు.",
    high: "మోతాదు ఎక్కువ: {x}, 100 {u} లో {v}.", trans: "ఇందులో ట్రాన్స్ ఫ్యాట్ ఉంది: {v}.", main: "మొదటి మూడు పదార్థాలలో ఒకటి: {x}.",
    noList: "నేను పదార్థాల జాబితాను చూడలేదు.", partial: "పదార్థాల జాబితాలో కొంత భాగం చదవలేకపోయాను.",
    amounts: "చక్కెర, కొవ్వు, సోడియం తనిఖీ చేయలేకపోయాను, ఎందుకంటే 100 g కి అన్ని మోతాదులు కనిపించలేదు.",
    notHigh: "చక్కెర, సంతృప్త కొవ్వు, సోడియం ఎక్కువ అనే పరిమితిని దాటలేదు.",
    footer: "ఇది నేను చదవగలిగిన దానికి మాత్రమే. దయచేసి ప్యాకెట్‌ను కూడా చూడండి.",
    names: { diabetes: "మధుమేహం (షుగర్)", hypertension: "అధిక రక్తపోటు", cholesterol: "అధిక కొలెస్ట్రాల్", kidney: "కిడ్నీ వ్యాధి", coeliac: "సీలియాక్ / గ్లూటెన్", lactose: "లాక్టోస్ జీర్ణం కాకపోవడం", milk_allergy: "పాల అలెర్జీ", peanut_allergy: "వేరుశెనగ అలెర్జీ", tree_nut_allergy: "బాదం, జీడిపప్పు వంటి గింజల అలెర్జీ", soy_allergy: "సోయా అలెర్జీ", egg_allergy: "గుడ్డు అలెర్జీ", fish_allergy: "చేపల అలెర్జీ", shellfish_allergy: "రొయ్యలు, పీతల అలెర్జీ",
      sugar: "చక్కెర", saturatedFat: "సంతృప్త కొవ్వు", sodium: "సోడియం", palmOil: "పామాయిల్", hydrogenatedFat: "హైడ్రోజనేటెడ్ కొవ్వు (వనస్పతి)", salt: "ఉప్పు" },
  },
};

const SCRIPT: Partial<Record<LanguageCode, RegExp>> = {
  "hi-IN": /\p{Script=Devanagari}/u, "mr-IN": /\p{Script=Devanagari}/u, "bn-IN": /\p{Script=Bengali}/u, "gu-IN": /\p{Script=Gujarati}/u,
  "kn-IN": /\p{Script=Kannada}/u, "ml-IN": /\p{Script=Malayalam}/u, "od-IN": /\p{Script=Oriya}/u, "pa-IN": /\p{Script=Gurmukhi}/u,
  "ta-IN": /\p{Script=Tamil}/u, "te-IN": /\p{Script=Telugu}/u,
};
const FOUND: Record<string, Substance> = { sugar: "sugar", sugars: "sugar", salt: "salt", palm: "palmOil", "palm oil": "palmOil", hydrogenated: "hydrogenatedFat", vanaspati: "hydrogenatedFat" };

export function topicName(topic: Topic, language: LanguageCode): string {
  if (typeof topic === "string") return WORDS[language].names[topic];
  if ("text" in topic) return topic.text;
  // Both names, because the user may know one and the packet prints the other.
  const own = topic.words.find((w) => SCRIPT[language]?.test(w));
  return own && !SCRIPT[language]!.test(topic.name) ? `${own} (${topic.name})` : topic.name;
}

/** Common words are translated. Others stay as printed, in quotes, so the user can find them on the packet. */
const foundName = (word: string, language: LanguageCode) =>
  language === "en-IN" ? word : FOUND[word] ? WORDS[language].names[FOUND[word]] : SCRIPT[language]?.test(word) ? word : `“${word}”`;

export function reasonText(reason: Reason, language: LanguageCode): string {
  const words = WORDS[language];
  const found = "found" in reason ? [...new Set(reason.found.map((w) => foundName(w, language)))].join(language === "en-IN" ? " and " : ", ") : "";
  const values: Record<string, string> = {
    t: "topic" in reason ? topicName(reason.topic, language) : "",
    x: "what" in reason ? words.names[reason.what] : found,
    v: "amount" in reason ? reason.amount : "",
    u: "per" in reason ? reason.per : "",
  };
  const text = words[reason.kind].replace(/\{([txvu])\}/g, (_, key: string) => values[key]);
  return text[0].toUpperCase() + text.slice(1);
}
export const readOnlyNote = (language: LanguageCode) => WORDS[language].footer;
