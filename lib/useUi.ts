import { createContext, useContext } from "react";
import type { LanguageCode } from "./languages";
import { UI } from "./ui";

/** The language chosen in the header. Set once in app/page.tsx. */
export const LanguageContext = createContext<LanguageCode>("en-IN");
export const useLanguage = () => useContext(LanguageContext);
export const useUi = () => UI[useLanguage()];
