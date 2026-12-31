
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { translations, type Language } from "./translations";

type LanguageContextType = {
  language: Language;
  direction: "rtl" | "ltr";
  setLanguage: (language: Language) => void;
  t: (key: keyof typeof translations.fa) => string;
};

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem("karino-language");

    if (saved === "fa" || saved === "ar" || saved === "en") {
      return saved;
    }

    return "fa";
  });

  const direction = language === "en" ? "ltr" : "rtl";

  function setLanguage(newLanguage: Language) {
    setLanguageState(newLanguage);
    localStorage.setItem("karino-language", newLanguage);
  }

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [language, direction]);

  function t(key: keyof typeof translations.fa): string {
    return translations[language][key];
  }

  return (
    <LanguageContext.Provider
      value={{ language, direction, setLanguage, t }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

// این هوک عمداً در کنار Provider صادر شده است.
// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
