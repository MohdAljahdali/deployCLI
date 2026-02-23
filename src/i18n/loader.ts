import { loadAllLocales } from './i18n-util.sync.js';
import { i18nObject } from './i18n-util.js';
import type { Locales, TranslationFunctions } from './i18n-types.js';

loadAllLocales();

let _L: TranslationFunctions = i18nObject('en');

export function initLocale(locale: Locales): void {
  _L = i18nObject(locale);
}

export function getL(): TranslationFunctions {
  return _L;
}
