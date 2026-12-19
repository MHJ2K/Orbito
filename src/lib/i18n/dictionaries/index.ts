import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";
import type { TranslationDictionary } from "@/lib/i18n/types";
import type { Locale } from "@/types/domain";

export const DICTIONARIES: Record<Locale, TranslationDictionary> = {
  en: enDictionary,
  fa: faDictionary,
};

export function getDictionary(locale: Locale): TranslationDictionary {
  return DICTIONARIES[locale];
}
