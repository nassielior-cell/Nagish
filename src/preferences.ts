// SPDX-License-Identifier: MPL-2.0
import { flags, type Flag, type Preferences } from './types.ts';
import { record } from './config.ts';
export function defaults(): Preferences {
  return {
    textSize: 0,
    readable: false,
    contrast: false,
    grayscale: false,
    links: false,
    headings: false,
    focus: false,
    motion: false,
    spacing: false,
    cursor: false,
    sepia: false,
    invert: false,
    blackYellow: false,
    blackCursor: false,
  };
}
export function validatePreferences(value: unknown): Preferences {
  const r = record(value),
    p = defaults();
  if (
    typeof r.textSize === 'number' &&
    Number.isInteger(r.textSize) &&
    r.textSize >= -1 &&
    r.textSize <= 4
  )
    p.textSize = r.textSize;
  for (const flag of flags) p[flag] = r[flag] === true;
  // Old v1 records remain valid. Resolve contradictory/corrupt records deterministically.
  if (p.blackYellow) p.contrast = p.invert = false;
  else if (p.invert) p.contrast = false;
  if (p.blackCursor) p.cursor = false;
  return p;
}
export function togglePreference(p: Preferences, flag: Flag) {
  p[flag] = !p[flag];
  if (!p[flag]) return;
  for (const group of [
    ['contrast', 'invert', 'blackYellow'],
    ['cursor', 'blackCursor'],
  ] as const)
    if (group.some((item) => item === flag))
      for (const item of group) if (item !== flag) p[item] = false;
}
export function preferenceStore(siteId: string, persistent = true) {
  const key = `aw:prefs:v1:${siteId}`;
  let session = defaults();
  let warned = false;
  let available = true;
  function report(error: unknown) {
    available = false;
    if (!warned) {
      console.warn(
        '[Accessibility preferences] Browser storage unavailable or invalid.',
        error instanceof Error ? error.name : 'Invalid data',
      );
      warned = true;
    }
  }
  return {
    get available() {
      return available;
    },
    read(): Preferences {
      if (!persistent) return session;
      try {
        const raw = localStorage.getItem(key);
        return raw && raw.length <= 4096 ? validatePreferences(JSON.parse(raw)) : defaults();
      } catch (error) {
        report(error);
        return defaults();
      }
    },
    write(p: Preferences) {
      if (!persistent) {
        session = validatePreferences(p);
        return;
      }
      try {
        localStorage.setItem(key, JSON.stringify(validatePreferences(p)));
        available = true;
      } catch (error) {
        report(error);
      }
    },
    clear() {
      if (!persistent) {
        session = defaults();
        return;
      }
      try {
        localStorage.removeItem(key);
        available = true;
      } catch (error) {
        report(error);
      }
    },
  };
}
