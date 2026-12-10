import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import fa from './locales/fa.json';

export type Language = 'en' | 'fa';
export type Translate = (message: string, values?: Record<string, string | number>) => string;
const messages: Record<string, string> = fa;
// Only PULSE-generated diagnostics have dynamic templates. Arbitrary provider
// content and authored text are never parsed or translated automatically.
const generatedMessages: [RegExp, string, string][] = [
  [/^Request failed \((\d{3})\)$/, 'Request failed ({status})', 'status'],
  [/^Experiment exceeds the (\d+)-run safety limit$/, 'Experiment exceeds the {count}-run safety limit', 'count'],
  [/^Provider returned HTTP (\d{3})$/, 'Provider returned HTTP {status}', 'status'],
  [/^Connection test returned HTTP (\d{3})$/, 'Connection test returned HTTP {status}', 'status'],
  [/^Connection test failed \(([A-Za-z]\w*)\)$/, 'Connection test failed ({type})', 'type'],
  [/^Invalid or unavailable provider response \(([A-Za-z]\w*)\)$/, 'Invalid or unavailable provider response ({type})', 'type'],
  [/^Execution failed \(([A-Za-z]\w*)\); check configuration$/, 'Execution failed ({type}); check configuration', 'type'],
  [/^Experiment execution interrupted \(([A-Za-z]\w*)\)$/, 'Experiment execution interrupted ({type})', 'type'],
  [/^Provider stream failed \(([A-Za-z]\w*)\)$/, 'Provider stream failed ({type})', 'type'],
];

export function translateValue(message: string, language: Language, values: Record<string, string | number> = {}): string {
  let key = message;
  let replacements = values;
  // The backend emits only allowlisted diagnostic tokens inside these brackets.
  // Keep technical values untouched while localizing the product-generated prefix.
  const diagnostic = /^(Provider returned HTTP|Connection test returned HTTP) (\d{3})( \[(?:(?:type|code|param)=[a-z_]+)(?:; (?:type|code|param)=[a-z_]+)*\])$/.exec(message);
  if (diagnostic) {
    return translateValue(`${diagnostic[1]} ${diagnostic[2]}`, language, values) + diagnostic[3];
  }
  for (const [pattern, template, parameter] of generatedMessages) {
    const match = pattern.exec(message);
    if (match) { key = template; replacements = { ...values, [parameter]: match[1] }; break; }
  }
  const translated = language === 'fa' && Object.hasOwn(messages, key) ? messages[key] : key;
  return translated.replace(/\{(\w+)\}/g, (placeholder, name: string) => Object.hasOwn(replacements, name) ? String(replacements[name]) : placeholder);
}

const LanguageContext = createContext({
  language: 'en' as Language,
  setLanguage: (_language: Language) => {},
  toggleLanguage: () => {},
  t: ((message, values) => translateValue(message, 'en', values)) as Translate,
});

// Presentation only: no storage, requests, DOM text rewriting, or translation
// of provider responses. React owns all labels, including accessible names.
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');
  const value = useMemo(() => ({
    language, setLanguage,
    toggleLanguage: () => setLanguage(current => current === 'en' ? 'fa' : 'en'),
    t: ((message, values) => translateValue(message, language, values)) as Translate,
  }), [language]);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
    return () => { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; };
  }, [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
export const useT = () => useLanguage().t;
