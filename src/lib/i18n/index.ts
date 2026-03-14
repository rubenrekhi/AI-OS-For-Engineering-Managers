import eng from "./eng";
import type { Translations } from "./eng";

const locales: Record<string, Translations> = {
  eng,
};

let current: Translations = eng;

export function setLocale(locale: string) {
  if (locales[locale]) {
    current = locales[locale];
  }
}

export function t(): Translations {
  return current;
}
