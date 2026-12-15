import { isLocale, type Locale } from "../i18n";

/**
 * Remembered locale preference (MASTER-BRIEF section 5: VI/EN switch with a
 * remembered preference). Explicit locale URLs always win while present;
 * this store is only consulted for the bare root (and unknown-path) redirect.
 * All access is fail-safe: storage may be unavailable (private mode, policy)
 * and a failure must never break navigation — it falls back to English.
 */

export const LOCALE_STORAGE_KEY = "phaseb-locale";

export interface LocaleStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** `window.localStorage` access itself can throw in locked-down contexts. */
export function safeLocalStorage(): LocaleStorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readStoredLocale(
  storage: LocaleStorageLike | null | undefined,
): Locale | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(LOCALE_STORAGE_KEY);
    if (value !== null && isLocale(value)) return value;
    return null;
  } catch {
    return null;
  }
}

export function rememberLocale(
  storage: LocaleStorageLike | null | undefined,
  locale: Locale,
): void {
  if (!storage) return;
  try {
    storage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Preference persistence is best-effort; explicit URLs still work.
  }
}

/** Locale for a bare-root visit: remembered preference, else English. */
export function rootLocale(
  storage: LocaleStorageLike | null | undefined,
): Locale {
  return readStoredLocale(storage) ?? "en";
}

/** First path segment as a locale, or null when it is not a locale path. */
export function localeFromPathname(pathname: string): Locale | null {
  const segment = pathname.split("/").filter(Boolean)[0];
  return isLocale(segment) ? segment : null;
}
