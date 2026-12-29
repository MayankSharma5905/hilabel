export const LANGUAGES = [
  { code: "hi-IN", name: "Hindi", native: "हिन्दी", speaker: "sanchita_hi_assistant" },
  { code: "en-IN", name: "English", native: "English", speaker: "sanchita_en_companion" },
  { code: "bn-IN", name: "Bengali", native: "বাংলা", speaker: "roopa_bn_conversational" },
  { code: "gu-IN", name: "Gujarati", native: "ગુજરાતી", speaker: "pooja_gu_conversational" },
  { code: "kn-IN", name: "Kannada", native: "ಕನ್ನಡ", speaker: "chaitra_kn_conversation" },
  { code: "ml-IN", name: "Malayalam", native: "മലയാളം", speaker: "nimisha_ml_companion" },
  { code: "mr-IN", name: "Marathi", native: "मराठी", speaker: "ishita_mr_conversational" },
  { code: "od-IN", name: "Odia", native: "ଓଡ଼ିଆ", speaker: "rashmita_or_companion" },
  { code: "pa-IN", name: "Punjabi", native: "ਪੰਜਾਬੀ", speaker: "anand_pa_conversation" },
  { code: "ta-IN", name: "Tamil", native: "தமிழ்", speaker: "thenmozhi_ta_customer" },
  { code: "te-IN", name: "Telugu", native: "తెలుగు", speaker: "kavitha_te_conversation" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];
export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];

export function getLanguage(code: LanguageCode) {
  return LANGUAGES.find((l) => l.code === code)!;
}

/**
 * Asked only after the ingredients and nutrition are explained. Fixed text, so the model cannot ask too early or word it badly.
 * "more" is for someone whose health issues are already saved. To be checked by native speakers.
 */
const HEALTH_QUESTION: Record<LanguageCode, { first: string; more: string }> = {
  "hi-IN": { first: "क्या आपको कोई स्वास्थ्य समस्या है, या कोई चीज़ खाने से दिक्कत होती है?", more: "क्या आपको कोई और स्वास्थ्य समस्या है, या किसी और चीज़ से दिक्कत होती है?" },
  "en-IN": { first: "Do you have any health problem, or does any food trouble you?", more: "Do you have any other health problem, or does any other food trouble you?" },
  "bn-IN": { first: "আপনার কি কোনো স্বাস্থ্য সমস্যা আছে, বা কোনো খাবার খেলে অসুবিধা হয়?", more: "আপনার কি আর কোনো স্বাস্থ্য সমস্যা আছে, বা অন্য কোনো খাবারে অসুবিধা হয়?" },
  "gu-IN": { first: "શું તમને કોઈ સ્વાસ્થ્ય સમસ્યા છે, અથવા કોઈ વસ્તુ ખાવાથી તકલીફ થાય છે?", more: "શું તમને બીજી કોઈ સ્વાસ્થ્ય સમસ્યા છે, અથવા બીજી કોઈ વસ્તુ ખાવાથી તકલીફ થાય છે?" },
  "kn-IN": { first: "ನಿಮಗೆ ಯಾವುದಾದರೂ ಆರೋಗ್ಯ ಸಮಸ್ಯೆ ಇದೆಯೇ, ಅಥವಾ ಯಾವುದಾದರೂ ಆಹಾರದಿಂದ ತೊಂದರೆ ಆಗುತ್ತದೆಯೇ?", more: "ನಿಮಗೆ ಬೇರೆ ಯಾವುದಾದರೂ ಆರೋಗ್ಯ ಸಮಸ್ಯೆ ಇದೆಯೇ, ಅಥವಾ ಬೇರೆ ಆಹಾರದಿಂದ ತೊಂದರೆ ಆಗುತ್ತದೆಯೇ?" },
  "ml-IN": { first: "നിങ്ങൾക്ക് എന്തെങ്കിലും ആരോഗ്യ പ്രശ്നമുണ്ടോ, അല്ലെങ്കിൽ ഏതെങ്കിലും ഭക്ഷണം കഴിച്ചാൽ ബുദ്ധിമുട്ടുണ്ടോ?", more: "നിങ്ങൾക്ക് മറ്റെന്തെങ്കിലും ആരോഗ്യ പ്രശ്നമുണ്ടോ, അല്ലെങ്കിൽ മറ്റേതെങ്കിലും ഭക്ഷണം കഴിച്ചാൽ ബുദ്ധിമുട്ടുണ്ടോ?" },
  "mr-IN": { first: "तुम्हाला काही आरोग्याची समस्या आहे का, किंवा काही खाल्ल्याने त्रास होतो का?", more: "तुम्हाला आणखी काही आरोग्याची समस्या आहे का, किंवा दुसरे काही खाल्ल्याने त्रास होतो का?" },
  "od-IN": { first: "ଆପଣଙ୍କର କୌଣସି ସ୍ୱାସ୍ଥ୍ୟ ସମସ୍ୟା ଅଛି କି, କିମ୍ବା କୌଣସି ଖାଦ୍ୟ ଖାଇଲେ ଅସୁବିଧା ହୁଏ କି?", more: "ଆପଣଙ୍କର ଆଉ କୌଣସି ସ୍ୱାସ୍ଥ୍ୟ ସମସ୍ୟା ଅଛି କି, କିମ୍ବା ଅନ୍ୟ କୌଣସି ଖାଦ୍ୟ ଖାଇଲେ ଅସୁବିଧା ହୁଏ କି?" },
  "pa-IN": { first: "ਕੀ ਤੁਹਾਨੂੰ ਕੋਈ ਸਿਹਤ ਸਮੱਸਿਆ ਹੈ, ਜਾਂ ਕੋਈ ਚੀਜ਼ ਖਾਣ ਨਾਲ ਤਕਲੀਫ਼ ਹੁੰਦੀ ਹੈ?", more: "ਕੀ ਤੁਹਾਨੂੰ ਕੋਈ ਹੋਰ ਸਿਹਤ ਸਮੱਸਿਆ ਹੈ, ਜਾਂ ਕੋਈ ਹੋਰ ਚੀਜ਼ ਖਾਣ ਨਾਲ ਤਕਲੀਫ਼ ਹੁੰਦੀ ਹੈ?" },
  "ta-IN": { first: "உங்களுக்கு ஏதாவது உடல்நலப் பிரச்சினை உள்ளதா, அல்லது ஏதாவது உணவு சாப்பிட்டால் தொந்தரவு ஏற்படுமா?", more: "உங்களுக்கு வேறு ஏதாவது உடல்நலப் பிரச்சினை உள்ளதா, அல்லது வேறு உணவு சாப்பிட்டால் தொந்தரவு ஏற்படுமா?" },
  "te-IN": { first: "మీకు ఏదైనా ఆరోగ్య సమస్య ఉందా, లేదా ఏదైనా ఆహారం తింటే ఇబ్బంది కలుగుతుందా?", more: "మీకు ఇంకేదైనా ఆరోగ్య సమస్య ఉందా, లేదా వేరే ఏదైనా ఆహారం తింటే ఇబ్బంది కలుగుతుందా?" },
};
export const healthQuestion = (code: LanguageCode, hasSaved: boolean) => HEALTH_QUESTION[code][hasSaved ? "more" : "first"];
