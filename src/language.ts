// SPDX-License-Identifier: MPL-2.0
import type { Language } from './types.ts';
export type LanguageMode = Language | 'auto';
export function hostLanguage(value: unknown): Language | undefined {
  if (typeof value !== 'string') return;
  const base = value.toLowerCase().split('-')[0];
  return base === 'he' || base === 'en' ? base : undefined;
}
export function resolveLanguage(
  mode: LanguageMode,
  fallback: Language,
  htmlLang: string,
  manual?: Language,
): Language {
  return manual ?? (mode === 'auto' ? (hostLanguage(htmlLang) ?? fallback) : mode);
}
export function languageStore(enabled = true) {
  const key = 'aw:language:v1';
  return {
    read(): Language | undefined {
      if (!enabled) return;
      try {
        const value = localStorage.getItem(key);
        return value === 'he' || value === 'en' ? value : undefined;
      } catch {
        return;
      }
    },
    write(value: Language) {
      if (enabled)
        try {
          localStorage.setItem(key, value);
        } catch {
          /* Session preference still works. */
        }
    },
    clear() {
      if (enabled)
        try {
          localStorage.removeItem(key);
        } catch {
          /* Storage may be unavailable. */
        }
    },
  };
}
